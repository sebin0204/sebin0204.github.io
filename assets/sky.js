/*
 * 기록의 밤하늘 — 글 한 편 = 별 하나.
 * 같은 카테고리의 글은 날짜 순서대로 선으로 이어져 별자리가 됩니다.
 * 별의 위치는 글 제목으로 정해지기 때문에 새로고침해도 같은 자리에 떠요.
 */
(function () {
  "use strict";

  // 문자열 → 32비트 해시 → 시드 난수 (같은 글은 항상 같은 위치)
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function Sky(canvas, posts, categories, onOpen) {
    const ctx = canvas.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, dpr = 1;
    let active = null;      // 선택된 카테고리
    let hover = null;       // 마우스가 올라간 별
    let mouse = { x: 0.5, y: 0.5 };
    const meteors = [];
    let lastAutoMeteor = 0;

    // ---------- 배경 별 ----------
    const bgRand = rng(20261130);
    const dust = Array.from({ length: 220 }, () => ({
      x: bgRand(), y: bgRand(),
      r: bgRand() * 0.9 + 0.2,
      a: bgRand() * 0.5 + 0.15,
      speed: bgRand() * 1.5 + 0.5,
      phase: bgRand() * Math.PI * 2,
      depth: bgRand() * 0.8 + 0.2,
    }));

    // ---------- 카테고리마다 하늘의 한 구역 ----------
    const cats = categories.filter((c) => posts.some((p) => p.category === c));
    const n = Math.max(cats.length, 1);
    const centers = {};
    cats.forEach((c, i) => {
      const r = rng(hash("center:" + c));
      centers[c] = {
        x: (i + 0.5) / n + (r() - 0.5) * (0.4 / n),
        y: i % 2 === 0 ? 0.32 + r() * 0.08 : 0.58 + r() * 0.08,
      };
    });

    // ---------- 글 → 별 ----------
    const stars = posts.map((p) => {
      const r = rng(hash(p.title + "|" + p.date));
      const c = centers[p.category] || { x: 0.5, y: 0.5 };
      const spreadX = Math.min(0.42 / n + 0.04, 0.2);
      return {
        post: p,
        x: clamp(c.x + (r() - 0.5) * 2 * spreadX, 0.05, 0.95),
        y: clamp(c.y + (r() - 0.5) * 0.45, 0.08, 0.86),
        r: clamp(1.8 + Math.log10((p.views || 0) + 1) * 0.9, 1.8, 5.2),
        phase: r() * Math.PI * 2,
        tint: r() < 0.3 ? [200, 220, 255] : [255, 240, 205],
      };
    });

    // 카테고리별 별자리 선 (날짜순)
    const lines = {};
    cats.forEach((c) => {
      lines[c] = stars
        .filter((s) => s.post.category === c)
        .sort((a, b) => String(a.post.date).localeCompare(String(b.post.date)));
    });

    // ---------- 크기 ----------
    function resize() {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = rect.width; H = rect.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduce) draw(0);
    }
    new ResizeObserver(resize).observe(canvas);

    const px = (s) => s.x * W;
    const py = (s) => s.y * H;

    // ---------- 그리기 ----------
    function drawStar(x, y, r, alpha, tint, glow) {
      const [cr, cg, cb] = tint;
      const R = r * (glow ? 7 : 4.5);
      const g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, `rgba(${cr},${cg},${cb},${0.55 * alpha})`);
      g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, R, 0, Math.PI * 2);
      ctx.fill();

      // 십자 반짝임
      ctx.strokeStyle = `rgba(${cr},${cg},${cb},${0.35 * alpha})`;
      ctx.lineWidth = 0.8;
      const L = r * (glow ? 4.5 : 3);
      ctx.beginPath();
      ctx.moveTo(x - L, y); ctx.lineTo(x + L, y);
      ctx.moveTo(x, y - L); ctx.lineTo(x, y + L);
      ctx.stroke();

      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    function draw(t) {
      const time = t / 1000;
      ctx.clearRect(0, 0, W, H);

      // 하늘 그라데이션
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#04060b");
      sky.addColorStop(0.7, "#0a1020");
      sky.addColorStop(1, "#121a30");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // 은하수 띠
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(-0.35);
      const band = ctx.createLinearGradient(0, -H * 0.25, 0, H * 0.25);
      band.addColorStop(0, "rgba(120,140,200,0)");
      band.addColorStop(0.5, "rgba(120,140,200,0.06)");
      band.addColorStop(1, "rgba(120,140,200,0)");
      ctx.fillStyle = band;
      ctx.fillRect(-W, -H * 0.25, W * 2, H * 0.5);
      ctx.restore();

      // 배경 별 (마우스에 따라 살짝 시차)
      const ox = (mouse.x - 0.5) * 14, oy = (mouse.y - 0.5) * 10;
      for (const d of dust) {
        const tw = reduce ? 1 : 0.6 + 0.4 * Math.sin(time * d.speed + d.phase);
        ctx.fillStyle = `rgba(220,228,255,${d.a * tw})`;
        ctx.beginPath();
        ctx.arc(d.x * W - ox * d.depth, d.y * H - oy * d.depth, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 별자리 선
      const hoverCat = hover ? hover.post.category : null;
      for (const c of cats) {
        const list = lines[c];
        if (list.length < 2) continue;
        const on = c === active || c === hoverCat;
        const dim = active && c !== active;
        ctx.strokeStyle = on ? "rgba(255,233,168,0.55)" : `rgba(180,195,235,${dim ? 0.06 : 0.16})`;
        ctx.lineWidth = on ? 1.2 : 0.8;
        ctx.setLineDash(on ? [] : [3, 4]);
        ctx.beginPath();
        list.forEach((s, i) => (i ? ctx.lineTo(px(s), py(s)) : ctx.moveTo(px(s), py(s))));
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // 별자리 이름
      ctx.font = "500 12px Pretendard, sans-serif";
      ctx.textAlign = "center";
      for (const c of cats) {
        const list = lines[c];
        if (!list.length) continue;
        const on = c === active || c === hoverCat;
        const cx = list.reduce((a, s) => a + px(s), 0) / list.length;
        const maxY = Math.max(...list.map(py));
        ctx.fillStyle = on ? "rgba(255,233,168,0.9)" : `rgba(160,170,200,${active ? 0.15 : 0.35})`;
        ctx.fillText(c, clamp(cx, 40, W - 40), Math.min(maxY + 26, H - 10));
      }

      // 글 별
      for (const s of stars) {
        const dim = active && s.post.category !== active;
        const tw = reduce ? 1 : 0.8 + 0.2 * Math.sin(time * 1.6 + s.phase);
        const isHover = s === hover;
        const alpha = (dim ? 0.25 : 1) * tw;
        drawStar(px(s), py(s), s.r * (isHover ? 1.35 : 1), alpha, s.tint, isHover || s.post.category === active);
      }

      // 글이 아직 없을 때
      if (!stars.length) {
        ctx.fillStyle = "rgba(200,210,235,0.55)";
        ctx.font = "500 14px Pretendard, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("아직 뜬 별이 없어요", W / 2, H / 2 - 4);
        ctx.fillStyle = "rgba(160,170,200,0.4)";
        ctx.font = "12px Pretendard, sans-serif";
        ctx.fillText("글을 하나 쓸 때마다 별이 하나씩 떠요", W / 2, H / 2 + 18);
      }

      // 별똥별
      if (!reduce && time - lastAutoMeteor > 9 + Math.random() * 6) {
        lastAutoMeteor = time;
        spawnMeteor();
      }
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.x += m.vx; m.y += m.vy; m.life -= 1;
        const a = Math.max(m.life / m.max, 0);
        const g = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 14, m.y - m.vy * 14);
        g.addColorStop(0, `rgba(255,245,220,${a})`);
        g.addColorStop(1, "rgba(255,245,220,0)");
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(m.x - m.vx * 14, m.y - m.vy * 14);
        ctx.stroke();
        if (m.life <= 0) meteors.splice(i, 1);
      }
    }

    function spawnMeteor() {
      const speed = 7 + Math.random() * 5;
      const ang = Math.PI * (0.15 + Math.random() * 0.15);
      meteors.push({
        x: W * (0.1 + Math.random() * 0.6),
        y: H * (Math.random() * 0.3),
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        life: 60, max: 60,
      });
    }

    function loop(t) {
      draw(t);
      requestAnimationFrame(loop);
    }

    // ---------- 상호작용 ----------
    const tip = document.getElementById("sky-tip");

    function pick(e) {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left, y = e.clientY - rect.top;
      mouse = { x: x / W, y: y / H };
      let best = null, bestD = 18;
      for (const s of stars) {
        const d = Math.hypot(px(s) - x, py(s) - y);
        if (d < bestD) { best = s; bestD = d; }
      }
      return best;
    }

    function showTip(s) {
      if (!s) { tip.hidden = true; return; }
      tip.innerHTML = "";
      const cat = document.createElement("span");
      cat.className = "cat";
      cat.textContent = s.post.category + " · " + s.post.date;
      tip.append(cat, document.createTextNode(s.post.title));
      tip.style.left = clamp(px(s), 125, Math.max(W - 125, 125)) + "px";
      tip.style.top = py(s) + "px";
      tip.classList.toggle("below", py(s) < 90);
      tip.hidden = false;
    }

    canvas.addEventListener("mousemove", (e) => {
      const s = pick(e);
      if (s !== hover) {
        hover = s;
        canvas.classList.toggle("hovering", !!s);
        showTip(s);
        if (reduce) draw(0);
      }
    });
    canvas.addEventListener("mouseleave", () => {
      hover = null;
      canvas.classList.remove("hovering");
      showTip(null);
      if (reduce) draw(0);
    });
    canvas.addEventListener("click", (e) => {
      const s = pick(e);
      if (s) onOpen(s.post);
    });
    canvas.addEventListener("keydown", (e) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        spawnMeteor();
      }
    });

    resize();
    if (!reduce) requestAnimationFrame(loop);

    return {
      setActive(c) { active = c; if (reduce) draw(0); },
      meteor() { for (let i = 0; i < 3; i++) setTimeout(spawnMeteor, i * 180); },
    };
  }

  window.Sky = Sky;
})();
