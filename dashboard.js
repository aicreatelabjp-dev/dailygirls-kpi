"use strict";

const data = window.dailyGirlsKpi;
const hour = document.getElementById("window");
const metric = document.getElementById("metric");
const retentionPost = document.getElementById("retention-post");
const platforms = ["tiktok", "instagram"];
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
    day.append(plot, create("time", "", date.slice(5).replace("-", "/")));
    chart.append(day);
    for (const row of posts) {
      const sample = row.samples[checkpoint];
      const measuredAt = sample?.as_of ?? sample?.collected_at;
      const type = sample?.status === "reference" ? "参考値" :
        sample?.status === "captured" ? "実測" : sample?.status === "missed" ? "未計測" : "計測前";
      const tr = create("tr");
      const columns = [row.date, row.name, row.country, platformLabels[row.platform],
        format(sample?.views, "views"), format(sample?.likes, "likes"),
        format(sample?.retention_percent, "retention_percent"),
        type + (measuredAt ? " · " + timeFormat.format(new Date(measuredAt)) : "")];
      columns.forEach((value, index) => tr.append(create("td", index === 7 && type === "参考値" ? "reference-label" : "", value)));
      details.append(tr);
    }
  }
  renderRetention();
}

function renderRetention() {
  const list = document.getElementById("retention-chart");
  const status = document.getElementById("retention-status");
  list.replaceChildren();
  const row = data?.rows?.[retentionPost.value];
  const sample = row?.samples[hour.value];
  if (!sample?.retention_curve?.length) {
    status.textContent = row?.platform === "instagram"
      ? "Instagramの秒別データは、現在の連携では取得できません。"
      : "この集計時点の秒別データは未取得です。";
    return;
  }
  const measuredAt = sample.as_of ?? sample.collected_at;
  const date = measuredAt ? " · " + timeFormat.format(new Date(measuredAt)) + " JST" : "";
  status.textContent = hour.selectedOptions[0].textContent + " · " +
    (sample.status === "reference" ? "参考値" : "実測") + date;
  for (const point of sample.retention_curve) {
    const position = point.second + "秒";
    const percent = format(point.percent, "retention_percent");
    const item = create("li", "retention-point");
    const track = create("div", "retention-track");
    const bar = create("span");
    bar.style.height = point.percent + "%";
    track.append(bar);
    item.append(create("b", "", percent), track, create("span", "", position));
    list.append(item);
  }
}

const posts = data?.rows ?? [];
posts.forEach((row, index) => {
  const option = create("option", "", [row.date, row.name, platformLabels[row.platform]].join(" · "));
  option.value = index;
  retentionPost.append(option);
});
const latestWithCurve = posts.findLastIndex(row => row.samples["72"]?.retention_curve?.length);
if (latestWithCurve >= 0) retentionPost.value = latestWithCurve;
retentionPost.addEventListener("change", renderRetention);

document.getElementById("updated").textContent = data
  ? "データ更新 " + timeFormat.format(new Date(data.generatedAt)) + " JST"
  : "KPIデータを読み込めませんでした。";
hour.addEventListener("change", render);
metric.addEventListener("change", render);
render();
