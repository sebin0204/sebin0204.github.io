// 티스토리 RSS를 읽어서
//   1) data/tistory.json  (글 목록)
//   2) posts/<번호>.html   (블로그 안에서 읽는 다크모드 글 페이지)
// 를 만들어요. GitHub Actions가 30분마다 실행하고, 직접 실행해도 돼요:
//   node scripts/sync-tistory.mjs
//
// Node 18 이상, 설치할 패키지 없음.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const profile = JSON.parse(await readFile(path.join(ROOT, "data/profile.json"), "utf8"));
const BLOG = (profile.tistory || "").replace(/\/+$/, "");
if (!BLOG) {
  console.log("profile.json 에 tistory 주소가 없어서 건너뛰어요.");
  process.exit(0);
}

// ---------- 유틸 ----------
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
    if (e[0] === "#") {
      const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENT[e.toLowerCase()] ?? m;
  });
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function tag(xml, name) {
  const m = xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  if (!m) return "";
  const v = m[1].trim();
  const cdata = v.match(/^<!\[CDATA\[([\s\S]*)\]\]>$/);
  return cdata ? cdata[1] : decode(v);
}

// 한국 시간 기준 날짜
function kstDate(pub) {
  const d = new Date(pub);
  if (isNaN(d)) return "";
  return new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
}

// 본문 정리: 스크립트 제거, 다크모드에서 안 보이는 글자색/배경색 제거
function clean(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"')
    .replace(/\sstyle\s*=\s*"([^"]*)"/gi, (m, css) => {
      const kept = css.split(";").map((s) => s.trim())
        .filter((d) => d && !/^(color|background(-color)?|font-family)\s*:/i.test(d));
      return kept.length ? ` style="${kept.join("; ")}"` : "";
    })
    .replace(/<img\b(?![^>]*\bloading=)/gi, '<img loading="lazy"');
}

function excerpt(html, n = 160) {
  const text = decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  return text.length > n ? text.slice(0, n).trim() + "…" : text;
}

// posts.json 에 직접 적은 주제가 있으면 그게 우선
const manual = JSON.parse(await readFile(path.join(ROOT, "data/posts.json"), "utf8"));
const manualCat = new Map(manual.filter((p) => p.url && p.category).map((p) => [p.url.replace(/\/+$/, ""), p.category]));

// 티스토리 카테고리 → 블로그 주제
function mapCategory(raw) {
  const map = profile.categoryMap || {};
  if (map[raw]) return map[raw];
  const first = raw.split("/")[0].trim();
  if (map[first]) return map[first];
  if ((profile.categories || []).includes(first)) return first;
  return first || "기타";
}

// ---------- 글 페이지 HTML ----------
function page(p, body, version) {
  const site = profile.siteTitle || "블로그";
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <title>${esc(p.title)} · ${esc(site)}</title>
  <meta name="description" content="${esc(p.summary)}">
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><path fill='%23ffe9a8' d='M16 2l3.6 10.4L30 16l-10.4 3.6L16 30l-3.6-10.4L2 16l10.4-3.6z'/></svg>">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">
  <link rel="stylesheet" href="../assets/style.css?v=${version}">
  <link rel="stylesheet" href="../assets/post.css?v=${version}">
</head>
<body>
  <header class="header">
    <div class="header-inner">
      <a class="brand" href="../#home" aria-label="홈으로">${esc(profile.brand || "Sebin")}<span>.</span></a>
      <nav class="nav" aria-label="주 메뉴">
        <a href="../#home">홈</a>
        <a href="../#posts" aria-current="page">글</a>
      </nav>
    </div>
  </header>

  <main class="article-page">
    <a class="back" href="../#posts">← 글 목록</a>
    <header class="article-head">
      <div class="meta">${esc(p.category)} · ${esc(p.date.replace(/-/g, ". "))}.</div>
      <h1>${esc(p.title)}</h1>
    </header>
    <article class="article">
${body}
    </article>
    <footer class="article-foot">
      <a class="btn" href="${esc(p.url)}" target="_blank" rel="noopener">티스토리에서 보기 ↗</a>
      <a class="btn" href="../#posts">목록으로</a>
    </footer>
  </main>
</body>
</html>
`;
}

// ---------- 실행 ----------
// GitHub Actions 서버에서 티스토리로 직접 연결이 안 돼서,
// RSS_URL(Cloudflare Worker 중계 주소)이 있으면 그걸 먼저 써요.
const RSS_URL = (process.env.RSS_URL || "").trim() || BLOG + "/rss";
let res;
try {
  res = await fetch(RSS_URL, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; blog-rss-sync)" },
    signal: AbortSignal.timeout(30000),
  });
} catch (e) {
  console.log(`RSS 요청 실패(${RSS_URL}), 이번엔 건너뛰어요: ${e.cause?.code || e.message}`);
  process.exit(0);
}
if (!res.ok) {
  console.log(`RSS 응답 ${res.status}(${RSS_URL}), 이번엔 건너뛰어요.`);
  process.exit(0);
}
const xml = await res.text();

const jsonPath = path.join(ROOT, "data/tistory.json");
const old = existsSync(jsonPath) ? JSON.parse(await readFile(jsonPath, "utf8")) : [];
const byUrl = new Map(old.map((p) => [p.url, p]));

const indexHtml = await readFile(path.join(ROOT, "index.html"), "utf8");
const version = (indexHtml.match(/style\.css\?v=([\w.-]+)/) || [])[1] || "1";

await mkdir(path.join(ROOT, "posts"), { recursive: true });

const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
for (const it of items) {
  const url = tag(it, "link").trim();
  const id = (url.match(/\/(\d+)\/?$/) || [])[1] || url.replace(/\W+/g, "-").slice(-40);
  const html = tag(it, "description");
  const p = {
    title: tag(it, "title"),
    category: manualCat.get(url.replace(/\/+$/, "")) || mapCategory(tag(it, "category")),
    tistoryCategory: tag(it, "category"),
    date: kstDate(tag(it, "pubDate")),
    url,
    summary: excerpt(html),
    page: `posts/${id}.html`,
    source: "Tistory",
  };
  byUrl.set(url, p);
  await writeFile(path.join(ROOT, p.page), page(p, clean(html), version));
}

const all = [...byUrl.values()].sort((a, b) => b.date.localeCompare(a.date));
await writeFile(jsonPath, JSON.stringify(all, null, 2) + "\n");
console.log(`티스토리 글 ${items.length}개 동기화 (전체 ${all.length}개)`);
