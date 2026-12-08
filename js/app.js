// 鍼灸ニュースの奥行き（旧 3分ニュース） ─ e-life PWA
// data/index.json（号の一覧）→ data/editions/<date>.json（各号）を読み込む。
// 最新号をデフォルト表示し、バックナンバーから過去号も読める。

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const getJSON = async (path) => {
  const res = await fetch(path + "?v=" + Date.now());
  if (!res.ok) throw new Error(path + " " + res.status);
  return res.json();
};

let EDITIONS = []; // [{date, label}] newest first
let LATEST = null;
let ITEM_VIDEOS = {}; // {itemのid: {long:{id,title}, short:{id,title}}}（scripts/shinkyu_okuyuki_videos.py が書く）

async function init() {
  try {
    const idx = await getJSON("data/index.json");
    EDITIONS = idx.editions || [];
    if (!EDITIONS.length) throw new Error("配信された号がまだありません");
    LATEST = EDITIONS[0].date;
    try { ITEM_VIDEOS = await getJSON("data/item_videos.json"); } catch (e) { ITEM_VIDEOS = {}; }
    await showEdition(LATEST);
    renderBackNumbers();
    renderDeep();
  } catch (e) {
    document.getElementById("newsList").innerHTML =
      `<p style="padding:24px;color:#54605b">ニュースを読み込めませんでした。<br>${esc(e.message)}</p>`;
  }
}

async function showEdition(date) {
  const data = await getJSON("data/editions/" + date + ".json");
  renderEdition(data, date);
}

function renderEdition(data, date) {
  const tagEl = document.getElementById("tagline");
  // 2026-12-08 改名：号の tagline（「毎日3本だけ…」）は使わず、index.html の合い言葉のまま
  document.getElementById("edition").textContent = data.edition_label || data.edition || "";

  // 最新でなければ「バックナンバー表示中」バナー
  const banner = document.getElementById("backBanner");
  if (date && date !== LATEST) {
    banner.style.display = "block";
  } else {
    banner.style.display = "none";
  }

  // 今日の3本
  const list = document.getElementById("newsList");
  list.innerHTML = (data.items || []).map((item, i) => `
    <article class="card">
      <div class="card-head">
        <div class="card-no"><b>${i + 1}</b><span class="card-cat">${esc(item.category)}</span></div>
      </div>
      <h2 class="card-title">${esc(item.title)}</h2>
      <p class="card-summary">${esc(item.summary)}</p>
      ${item.source_url ? `<p class="card-source"><a href="${esc(item.source_url)}" target="_blank" rel="noopener">${esc(item.source || "出典")}</a></p>` : ""}
      ${itemVideos(item)}
      ${item.harry_take ? `
      <div class="harry">
        <div class="harry-label">🦔 ハリーの視点</div>
        <div class="harry-text">${esc(item.harry_take)}</div>
      </div>` : ""}
    </article>
  `).join("");

  // 今週の特集
  const w = data.weekly;
  const wEl = document.getElementById("weekly");
  if (w) {
    wEl.innerHTML = `
      <div class="weekly-tag">WEEKLY 特集</div>
      <h2 class="weekly-title">${esc(w.title)}</h2>
      <p class="weekly-lead">${esc(w.lead)}</p>
      <ul class="weekly-points">${(w.points || []).map((p) => `<li>${esc(p)}</li>`).join("")}</ul>`;
  } else {
    wEl.innerHTML = `<p style="color:#54605b">この号の特集はありません。</p>`;
  }
}

// そのニュースを話した動画（2026-12-08 社長「それぞれのニュースの動画あればリンク付けて」）
function itemVideos(item) {
  const v = ITEM_VIDEOS[item.id];
  if (!v) return "";
  const ok = (x) => x && /^[A-Za-z0-9_-]{11}$/.test(x.id || "");
  const deep = String(item.id || "") >= "20261209";
  const links = [];
  if (ok(v.long)) links.push(`<a class="vlink" href="https://youtu.be/${v.long.id}" target="_blank" rel="noopener">▶ ${deep ? "深掘りの動画" : "この号の動画（3本まとめて）"}</a>`);
  if (ok(v.short)) links.push(`<a class="vlink short" href="https://youtube.com/shorts/${v.short.id}" target="_blank" rel="noopener">▶ ショート（1分）</a>`);
  return links.length ? `<p class="card-videos">${links.join("")}</p>` : "";
}

// 深掘り＝YouTubeの長尺の回（data/videos.json・毎朝の収集が scripts/shinkyu_okuyuki_videos.py で足す）
async function renderDeep() {
  const el = document.getElementById("deepList");
  let vids = [];
  try { vids = (await getJSON("data/videos.json")).videos || []; } catch (e) { vids = []; }
  if (!vids.length) {
    el.innerHTML = `<p class="deep-empty">深掘りの回は、公開されるとここに並びます。</p>`;
    return;
  }
  el.innerHTML = vids.map((v) => {
    const id = /^[A-Za-z0-9_-]{11}$/.test(v.id || "") ? v.id : "";
    if (!id) return "";
    return `
    <article class="deep-card">
      <div class="deep-frame"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="${esc(v.title)}" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>
      <div class="deep-body">
        <p class="deep-date">${esc(v.date)}</p>
        <h2 class="deep-title">${esc(v.title)}</h2>
      </div>
    </article>`;
  }).join("");
}

function renderBackNumbers() {
  const el = document.getElementById("backList");
  el.innerHTML = EDITIONS.map((ed, i) => `
    <button class="back-item" data-date="${esc(ed.date)}">
      <span class="back-date">${esc(ed.label || ed.date)}</span>
      ${i === 0 ? '<span class="back-latest">最新</span>' : ""}
    </button>
  `).join("");
  el.querySelectorAll(".back-item").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await showEdition(btn.dataset.date);
      switchView("today");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
}

function switchView(view) {
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.view === view));
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.getElementById("view-" + view).classList.add("active");
}

// Tabs
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    switchView(tab.dataset.view);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

// 最新へ戻る
document.getElementById("backToLatest").addEventListener("click", async (e) => {
  e.preventDefault();
  await showEdition(LATEST);
  window.scrollTo({ top: 0, behavior: "smooth" });
});

// Service worker
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

init();
