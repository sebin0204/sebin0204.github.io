(function () {
  "use strict";

  const PAGE_SIZE = 5;
  const $ = (id) => document.getElementById(id);

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null) continue;
      if (k === "class") node.className = v;
      else node.setAttribute(k, v);
    }
    for (const c of children.flat(Infinity)) {
      if (c == null) continue;
      node.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return node;
  }

  // "2026-11-30" → "2026. 11. 30."
  function fmtDate(d) {
    const [y, m, day] = String(d).split("-");
    return day ? `${y}. ${m}. ${day}.` : d;
  }

  async function load(path) {
    const res = await fetch(path, { cache: "no-cache" });
    if (!res.ok) throw new Error(path + " 를 불러오지 못했어요 (" + res.status + ")");
    return res.json();
  }

  function renderProfile(p) {
    $("profile").append(
      el("h1", { class: "name" }, p.name),
      el("div", { class: "handle" }, p.handle),
      p.tagline ? el("p", { class: "tagline" }, p.tagline) : null,
      el("dl", null, (p.info || []).map((i) => [el("dt", null, i.label), el("dd", null, i.value)])),
      el("div", { class: "links" },
        (p.links || []).map((l) => el("a", { href: l.url, target: "_blank", rel: "noopener" }, l.label)))
    );
    const site = p.siteTitle || "이모저모 밤하늘";
    document.title = site + " · " + p.name;
    $("sky-title").textContent = site;
  }

  function renderTimeline(blocks) {
    const sec = $("timeline");
    if (!blocks || !blocks.length) { sec.remove(); return; }
    let last = sec;
    blocks.forEach((b, i) => {
      const side = el("aside", { class: "side" }, el("h2", { class: "label" }, b.title || ""));
      const body = el("div", { class: "main" },
        b.years.map((y) =>
          el("div", { class: "tl-year" },
            el("div", { class: "year" }, y.year),
            el("ul", null, y.items.map((it) =>
              typeof it === "string"
                ? el("li", null, it)
                : el("li", null, it.text, it.note ? el("span", { class: "note" }, it.note) : null))))));
      const id = b.id || "timeline-" + i;
      if (i === 0) { sec.id = id; sec.append(side, body); }
      else {
        const next = el("section", { class: "row", id }, side, body);
        last.after(next);
        last = next;
      }
      // "nav" 값이 있는 묶음은 상단 메뉴에 추가
      if (b.nav) $("nav").append(el("a", { href: "#" + id, "data-nav": id }, b.nav));
    });
  }

  // 지금 보고 있는 섹션의 메뉴에 밑줄 표시
  function setupNav() {
    const links = [...document.querySelectorAll("#nav a")];
    const sections = links.map((a) => document.getElementById(a.dataset.nav)).filter(Boolean);
    const mark = (id) => links.forEach((a) =>
      a.dataset.nav === id ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
    // 메뉴를 누르면 그 메뉴를 표시 (페이지 끝 섹션이 짧아도 누른 메뉴가 유지되도록)
    let lockUntil = 0;
    links.forEach((a) => a.addEventListener("click", () => {
      mark(a.dataset.nav);
      lockUntil = Date.now() + 1000;
    }));
    function update() {
      if (Date.now() < lockUntil) return;
      const y = window.scrollY + 120;
      let cur = sections[0];
      for (const s of sections) if (s.offsetTop <= y) cur = s;
      // 페이지 끝까지 내렸으면 마지막 메뉴
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        cur = sections[sections.length - 1];
      }
      if (cur) mark(cur.id);
    }
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  function main(profile, posts) {
    renderProfile(profile);
    renderTimeline(profile.timeline);
    setupNav();

    posts.sort((a, b) => String(b.date).localeCompare(String(a.date)));

    // 카테고리: profile.categories 순서 우선, 거기 없는 건 뒤에 추가
    const cats = [...(profile.categories || [])];
    posts.forEach((p) => { if (!cats.includes(p.category)) cats.push(p.category); });

    $("star-count").textContent = posts.length + "개의 별";

    // 블로그 안 글 페이지가 있으면 그쪽으로, 없으면 원본 링크를 새 탭으로
    const open = (p) => (p.page ? (location.href = p.page) : window.open(p.url, "_blank", "noopener"));
    const sky = window.Sky($("sky"), posts, cats, open);
    $("shoot").addEventListener("click", () => sky.meteor());

    let active = null;
    let expanded = false;

    function renderCats() {
      const list = $("cats");
      list.innerHTML = "";
      const item = (label, value, count) => {
        const btn = el("button", { type: "button", "aria-pressed": String(active === value) },
          label, el("span", { class: "count" }, count));
        btn.addEventListener("click", () => select(value === null || active === value ? null : value));
        return el("li", null, btn);
      };
      list.append(item("전체", null, posts.length));
      cats.forEach((c) => list.append(item(c, c, posts.filter((p) => p.category === c).length)));
    }

    function renderPosts() {
      const shown = active ? posts.filter((p) => p.category === active) : posts;
      const visible = expanded ? shown : shown.slice(0, PAGE_SIZE);
      $("posts-title").textContent = active ? active : "최근 글";
      const list = $("post-list");
      list.innerHTML = "";
      if (!visible.length) {
        list.append(el("li", { class: "empty" },
          posts.length ? "아직 이 주제의 글이 없어요." : "아직 쓴 글이 없어요. 첫 글을 쓰면 밤하늘에 첫 번째 별이 떠요."));
      }
      visible.forEach((p) => {
        list.append(el("li", null,
          el("a", p.page
            ? { class: "post", href: p.page }
            : { class: "post", href: p.url, target: "_blank", rel: "noopener" },
            el("div", { class: "meta" }, [p.category, fmtDate(p.date), p.source].filter(Boolean).join(" · ")),
            el("h3", { class: "title" }, p.title),
            p.summary ? el("p", { class: "summary" }, p.summary) : null)));
      });
      const more = $("more");
      more.hidden = shown.length <= PAGE_SIZE;
      more.textContent = expanded ? "접기" : `글 더 보기 (${shown.length - PAGE_SIZE})`;
    }

    function select(c) {
      active = c;
      expanded = false;
      sky.setActive(c);
      renderCats();
      renderPosts();
    }

    $("more").addEventListener("click", () => { expanded = !expanded; renderPosts(); });

    renderCats();
    renderPosts();
  }

  // tistory.json(자동) + posts.json(직접 쓴 것)을 합쳐요.
  // 같은 링크의 글이 둘 다 있으면 posts.json 에 적은 값(주제, 조회수 등)이 우선이에요.
  function merge(auto, manual) {
    const byUrl = new Map(auto.map((p) => [p.url, p]));
    manual.forEach((p) => byUrl.set(p.url, { ...(byUrl.get(p.url) || {}), ...p }));
    return [...byUrl.values()];
  }

  Promise.all([
    load("data/profile.json"),
    load("data/posts.json"),
    load("data/tistory.json").catch(() => []),
  ])
    .then(([profile, posts, auto]) => main(profile, merge(auto, posts)))
    .catch((err) => {
      console.error(err);
      $("post-list").append(el("li", { class: "empty" },
        "데이터를 불러오지 못했어요. index.html 을 파일로 바로 열었다면 로컬 서버로 열어 주세요. (" + err.message + ")"));
    });
})();
