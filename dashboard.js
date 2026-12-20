"use strict";

const data = window.dailyGirlsKpi;
const hour = document.getElementById("window");
const metric = document.getElementById("metric");
const platforms = ["tiktok", "instagram"];
const retentionSeconds = [3, 5, 7];
const platformLabels = { tiktok: "TikTok", instagram: "Instagram" };
const countFormat = new Intl.NumberFormat("ja-JP");
const timeFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
});

function format(value, field) {
  if (value == null) return "—";
  return field === "retention_percent" ? value.toFixed(1) + "%" : countFormat.format(value);
}

function create(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content != null) element.textContent = content;
  return element;
}

function render() {
  const rows = data?.rows ?? [];
  const field = metric.value;
  const checkpoint = hour.value;
  const chart = document.getElementById("chart");
  const details = document.getElementById("details");
  chart.replaceChildren();
  details.replaceChildren();
  document.getElementById("chart-title").textContent =
    hour.selectedOptions[0].textContent + " · " + metric.selectedOptions[0].textContent;
  const dates = new Map();
  for (const row of rows) {
    if (!dates.has(row.date)) dates.set(row.date, []);
    dates.get(row.date).push(row);
  }
  const values = rows.map(row => row.samples[checkpoint]?.[field]).filter(Number.isFinite);
  const max = Math.max(1, ...values);
  document.getElementById("empty").hidden = values.length > 0;
  for (const [date, posts] of dates) {
    const day = create("div", "day");
    const plot = create("div", "plot");
    for (const platform of platforms) {
      const row = posts.find(post => post.platform === platform);
      const sample = row?.samples[checkpoint];
      const slot = create("div", "bar-slot");
      if (Number.isFinite(sample?.[field])) {
        const bar = create("div", "bar " + platform + (sample.status === "reference" ? " reference" : ""));
        bar.style.height = (100 * sample[field] / max) + "%";
        bar.append(create("span", "", format(sample[field], field)));
        bar.title = [date, row.name, platformLabels[platform], format(sample[field], field)].join(" · ");
        slot.append(bar);
      }
      plot.append(slot);
    }
    const labels = create("div", "day-labels");
    const dateLabel = create("time", "", date.slice(5).replace("-", "/"));
    dateLabel.dateTime = date;
    labels.append(dateLabel);
    const identities = new Map(posts.map(post => [JSON.stringify([post.name, post.country]), post]));
    for (const post of identities.values()) {
      const identity = create("div", "day-identity");
      identity.append(create("strong", "", post.name), create("span", "", post.country));
      labels.append(identity);
    }
    day.append(plot, labels);
    chart.append(day);
    for (const row of posts) {
      const sample = row.samples[checkpoint];
      const measuredAt = sample?.as_of ?? sample?.collected_at;
      const type = sample?.status === "reference" ? "参考値" :
        sample?.status === "captured" ? "実測" : sample?.status === "missed" ? "未計測" : "計測前";
      const tr = create("tr");
      const columns = [row.date, row.name, row.country, platformLabels[row.platform],
        format(sample?.views, "views"), format(sample?.likes, "likes"),
        type + (measuredAt ? " · " + timeFormat.format(new Date(measuredAt)) : "")];
      columns.forEach((value, index) => tr.append(create("td", index === columns.length - 1 && type === "参考値" ? "reference-label" : "", value)));
      details.append(tr);
    }
  }
  renderRetention();
}

function renderRetention() {
  const list = document.getElementById("retention-chart");
  const status = document.getElementById("retention-status");
  list.replaceChildren();
  status.textContent = hour.selectedOptions[0].textContent + " · " +
    "各動画の3秒・5秒・7秒まで見続けた割合。棒の全幅は100%です。";
  for (const row of (data?.rows ?? []).filter(post => post.platform === "tiktok")) {
    const sample = row.samples[hour.value];
    const points = new Map((sample?.retention_curve ?? []).map(point => [point.second, point.percent]));
    const measuredAt = sample?.as_of ?? sample?.collected_at;
    const type = sample?.status === "reference" ? "参考値" :
      sample?.status === "captured" ? "実測" : sample?.status === "missed" ? "未計測" : "計測前";
    const card = create("article", "retention-card");
    const title = create("h3", "", [row.date, row.name, row.country].join(" · "));
    const hint = create("small", "", type + (measuredAt ? " · " + timeFormat.format(new Date(measuredAt)) : ""));
    const series = create("ol", "retention-points");
    for (const second of retentionSeconds) {
      const value = points.get(second);
      const item = create("li", "retention-point");
      const track = create("div", "retention-track");
      if (Number.isFinite(value)) {
        const bar = create("span", "at-" + second);
        bar.style.width = value + "%";
        track.append(bar);
      }
      item.append(create("span", "", second + "秒"), track, create("b", "", format(value, "retention_percent")));
      series.append(item);
    }
    card.append(title, hint, series);
    list.append(card);
  }
}

document.getElementById("updated").textContent = data
  ? "データ更新 " + timeFormat.format(new Date(data.generatedAt)) + " JST"
  : "KPIデータを読み込めませんでした。";
hour.addEventListener("change", render);
metric.addEventListener("change", render);
render();
