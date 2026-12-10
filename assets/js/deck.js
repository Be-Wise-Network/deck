(() => {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const slides = $$(".slide");
  const total = slides.length;
  const pad = (n) => String(n).padStart(2, "0");
  let current = -1;

  /* ---------- i18n ---------- */
  const params = new URLSearchParams(location.search);
  let lang = params.get("lang") || localStorage.getItem("bw-lang") ||
    ((navigator.language || "id").toLowerCase().startsWith("id") ? "id" : "en");

  function t(key) {
    return (I18N[lang] && I18N[lang][key]) ?? (I18N.id[key] ?? key);
  }

  function applyLang(next) {
    lang = I18N[next] ? next : "id";
    document.documentElement.lang = lang;
    try { localStorage.setItem("bw-lang", lang); } catch (_) { /* private mode */ }

    $$("[data-i18n]").forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
    $$("[data-i18n-aria]").forEach((el) => {
      const v = t(el.dataset.i18nAria);
      el.setAttribute("aria-label", v);
      el.title = v;
    });
    $$(".lang button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));

    buildDots();
    buildOverview();
    // Angka counter di slide aktif tetap tampil final setelah ganti bahasa
    if (current >= 0) $$("[data-count]", slides[current]).forEach((el) => { el.textContent = format(+el.dataset.count); });
  }

  $$(".lang button").forEach((b) => b.addEventListener("click", () => applyLang(b.dataset.lang)));

  /* ---------- Navigasi ---------- */
  function go(n) {
    n = Math.max(0, Math.min(total - 1, n));
    if (n === current) return;
    const prev = current;
    current = n;

    slides.forEach((s, i) => {
      s.classList.toggle("active", i === n);
      s.classList.toggle("before", i < n);
      s.setAttribute("aria-hidden", String(i !== n));
      s.inert = i !== n;
    });

    $("#curNum").textContent = pad(n + 1);
    $("#progressBar").style.width = ((n + 1) / total) * 100 + "%";
    $("#prev").disabled = n === 0;
    $("#next").disabled = n === total - 1;
    $$("#dots button").forEach((d, i) => d.setAttribute("aria-current", String(i === n)));

    history.replaceState(null, "", "#slide-" + (n + 1));
    slides[n].scrollTop = 0;
    onEnter(slides[n], prev);
  }
  const next = () => go(current + 1);
  const prev = () => go(current - 1);

  function resolveGoto(v) {
    if (v === "last") return total - 1;
    if (v === "first") return 0;
    return parseInt(v, 10) || 0;
  }

  document.addEventListener("click", (e) => {
    const g = e.target.closest("[data-goto]");
    if (!g) return;
    e.preventDefault();
    closeOverview();
    go(resolveGoto(g.dataset.goto));
  });

  $("#prev").addEventListener("click", prev);
  $("#next").addEventListener("click", next);

  /* Keyboard */
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const overviewOpen = !$("#overview").hidden;
    const k = e.key;

    if (overviewOpen) {
      if (k === "Escape" || k === "o" || k === "O") { e.preventDefault(); closeOverview(); }
      return;
    }

    const onControl = e.target.closest("button, a, input, textarea, select");
    switch (k) {
      case "ArrowRight": case "PageDown": next(); e.preventDefault(); break;
      case "ArrowLeft": case "PageUp": prev(); e.preventDefault(); break;
      case " ":
        if (onControl) return; // spasi pada tombol = klik
        e.shiftKey ? prev() : next(); e.preventDefault(); break;
      case "ArrowDown": case "ArrowUp": {
        // Biarkan scroll jika slide punya konten yang lebih panjang dari layar
        const s = slides[current];
        if (s.scrollHeight > s.clientHeight + 4) return;
        k === "ArrowDown" ? next() : prev(); e.preventDefault(); break;
      }
      case "Home": go(0); e.preventDefault(); break;
      case "End": go(total - 1); e.preventDefault(); break;
      case "f": case "F": toggleFullscreen(); break;
      case "o": case "O": openOverview(); break;
      case "l": case "L": applyLang(lang === "id" ? "en" : "id"); break;
    }
  });

  /* Swipe */
  let tx = 0, ty = 0, tTime = 0;
  document.addEventListener("touchstart", (e) => {
    const p = e.changedTouches[0];
    tx = p.clientX; ty = p.clientY; tTime = Date.now();
  }, { passive: true });
  document.addEventListener("touchend", (e) => {
    if (!$("#overview").hidden) return;
    const p = e.changedTouches[0];
    const dx = p.clientX - tx, dy = p.clientY - ty;
    if (Date.now() - tTime > 800) return;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) dx < 0 ? next() : prev();
  }, { passive: true });

  /* Scroll mouse / trackpad */
  const WHEEL_THRESHOLD = 40;   // akumulasi delta minimal sebelum pindah slide
  const WHEEL_MIN_LOCK = 700;   // jeda minimal antar perpindahan (ms)
  const WHEEL_IDLE = 220;       // gesture dianggap selesai jika tidak ada event selama ini (ms)
  const wheel = { acc: 0, last: 0, lockedAt: 0, locked: false, scrolledContent: false };

  document.addEventListener("wheel", (e) => {
    if (e.ctrlKey || !$("#overview").hidden) return; // ctrl+scroll = zoom browser
    const now = performance.now();
    const vertical = Math.abs(e.deltaY) >= Math.abs(e.deltaX);
    let delta = vertical ? e.deltaY : e.deltaX;
    if (e.deltaMode === 1) delta *= 16;          // satuan baris (Firefox)
    else if (e.deltaMode === 2) delta *= 400;    // satuan halaman

    // Satu "gesture" = rangkaian event tanpa jeda > WHEEL_IDLE (termasuk inersia trackpad)
    const newGesture = now - wheel.last > WHEEL_IDLE;
    wheel.last = now;
    if (newGesture) { wheel.acc = 0; wheel.scrolledContent = false; }

    // Setelah pindah slide, abaikan sisa gesture yang sama
    if (wheel.locked) {
      if (!newGesture || now - wheel.lockedAt < WHEEL_MIN_LOCK) { e.preventDefault(); return; }
      wheel.locked = false;
    }

    // Slide dengan konten panjang: scroll isinya dulu.
    // Pindah slide hanya dengan gesture baru setelah sampai di ujung atas/bawah.
    const s = slides[current];
    if (vertical && s.scrollHeight > s.clientHeight + 4) {
      const atTop = s.scrollTop <= 1;
      const atBottom = s.scrollTop + s.clientHeight >= s.scrollHeight - 2;
      if ((delta > 0 && !atBottom) || (delta < 0 && !atTop)) { wheel.scrolledContent = true; return; }
      if (wheel.scrolledContent) { e.preventDefault(); return; }
    }

    e.preventDefault();
    wheel.acc += delta;
    if (Math.abs(wheel.acc) < WHEEL_THRESHOLD) return;

    const before = current;
    wheel.acc > 0 ? next() : prev();
    wheel.acc = 0;
    if (current !== before) { wheel.locked = true; wheel.lockedAt = now; }
  }, { passive: false });

  /* Hash / deep link */
  function slideFromHash() {
    const m = location.hash.match(/slide-(\d+)/);
    return m ? parseInt(m[1], 10) - 1 : 0;
  }
  window.addEventListener("hashchange", () => go(slideFromHash()));

  /* ---------- Dots & Overview ---------- */
  function buildDots() {
    const nav = $("#dots");
    nav.innerHTML = "";
    slides.forEach((s, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.goto = i;
      b.dataset.label = t(s.dataset.title);
      b.setAttribute("aria-label", pad(i + 1) + " " + t(s.dataset.title));
      b.setAttribute("aria-current", String(i === current));
      nav.appendChild(b);
    });
  }

  function buildOverview() {
    const grid = $("#ovGrid");
    grid.innerHTML = "";
    slides.forEach((s, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ov-item";
      b.dataset.goto = i;
      b.style.animationDelay = i * 0.03 + "s";
      b.innerHTML = `<span>${pad(i + 1)}</span><b>${t(s.dataset.title)}</b>`;
      grid.appendChild(b);
    });
  }

  function openOverview() {
    const ov = $("#overview");
    $$(".ov-item", ov).forEach((b, i) => b.setAttribute("aria-current", String(i === current)));
    ov.hidden = false;
    ($(".ov-item[aria-current='true']", ov) || $("#ovClose")).focus();
  }
  function closeOverview() { $("#overview").hidden = true; }
  $("#btnOverview").addEventListener("click", openOverview);
  $("#ovClose").addEventListener("click", closeOverview);
  $("#overview").addEventListener("click", (e) => { if (e.target.id === "overview") closeOverview(); });

  /* ---------- Fullscreen ---------- */
  function toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.();
  }
  $("#btnFull").addEventListener("click", toggleFullscreen);

  /* ---------- Saat slide masuk ---------- */
  const fmt = new Intl.NumberFormat("id-ID");
  const format = (n) => (n >= 1000 ? fmt.format(n) : String(n));

  function runCounters(scope) {
    $$("[data-count]", scope).forEach((el) => {
      const target = +el.dataset.count;
      if (reduceMotion) { el.textContent = format(target); return; }
      const dur = 1400, start = performance.now() + 300;
      el.textContent = "0";
      const tick = (now) => {
        const p = Math.min(1, Math.max(0, (now - start) / dur));
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = format(Math.round(target * eased));
        if (p < 1 && slides[current] === scope) requestAnimationFrame(tick);
        else el.textContent = format(target);
      };
      requestAnimationFrame(tick);
    });
  }

  function onEnter(slide) {
    runCounters(slide);
    net.toggle(slide.classList.contains("slide-cover"));
  }

  /* ---------- Tabs (slide layanan) ---------- */
  $$(".tabs").forEach((tabs) => {
    const btns = $$("[role=tab]", tabs);
    const panels = $$("[role=tabpanel]", tabs);
    const select = (i) => {
      btns.forEach((b, j) => b.setAttribute("aria-selected", String(j === i)));
      panels.forEach((p, j) => { p.hidden = j !== i; });
    };
    btns.forEach((b, i) => b.addEventListener("click", () => select(i)));
    select(0);
  });

  /* ---------- Proses kerja ---------- */
  $$(".process").forEach((proc) => {
    const steps = $$(".step", proc);
    const panels = $$(".step-panel", proc);
    const line = $(".steps-line", proc);
    const select = (i) => {
      steps.forEach((s, j) => {
        s.setAttribute("aria-selected", String(j === i));
        s.classList.toggle("done", j < i);
      });
      panels.forEach((p, j) => { p.hidden = j !== i; });
      line.style.setProperty("--progress", (i / (steps.length - 1)) * 100 + "%");
    };
    steps.forEach((s, i) => {
      s.addEventListener("click", () => select(i));
      s.addEventListener("mouseenter", () => { if (matchMedia("(hover: hover)").matches) select(i); });
    });
    select(0);
  });

  /* ---------- Filter portofolio ---------- */
  $$(".filters").forEach((group) => {
    const grid = group.closest(".wrap").querySelector(".pf-grid");
    group.addEventListener("click", (e) => {
      const chip = e.target.closest(".chip");
      if (!chip) return;
      $$(".chip", group).forEach((c) => c.classList.toggle("active", c === chip));
      const f = chip.dataset.filter;
      $$(".pf", grid).forEach((card, i) => {
        const show = f === "all" || card.dataset.cat.split(" ").includes(f);
        card.classList.toggle("is-hidden", !show);
        card.classList.remove("is-in");
        if (show) { void card.offsetWidth; card.style.animationDelay = i * 0.04 + "s"; card.classList.add("is-in"); }
      });
    });
  });

  /* ---------- Efek hover: spotlight & tilt ---------- */
  $$(".svc-card").forEach((c) => c.addEventListener("pointermove", (e) => {
    const r = c.getBoundingClientRect();
    c.style.setProperty("--mx", e.clientX - r.left + "px");
    c.style.setProperty("--my", e.clientY - r.top + "px");
  }));
  if (!reduceMotion) {
    $$(".tilt").forEach((c) => {
      c.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        const r = c.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        c.style.setProperty("--ry", x * 10 + "deg");
        c.style.setProperty("--rx", -y * 10 + "deg");
      });
      c.addEventListener("pointerleave", () => { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); });
    });
  }

  /* ---------- Jaringan partikel di cover ---------- */
  const net = (() => {
    const canvas = $("#net");
    if (!canvas || reduceMotion) return { toggle() {} };
    const ctx = canvas.getContext("2d");
    const colors = ["111,104,249", "181,116,248", "252,120,250"];
    let w = 0, h = 0, dpr = 1, nodes = [], running = false, raf = 0;
    const mouse = { x: -9999, y: -9999 };

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(90, Math.round((w * h) / 16000));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35,
        r: Math.random() * 1.8 + 0.8, c: colors[(Math.random() * colors.length) | 0],
      }));
    }

    function frame() {
      ctx.clearRect(0, 0, w, h);
      const max = 140;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        a.x += a.vx; a.y += a.vy;
        if (a.x < 0 || a.x > w) a.vx *= -1;
        if (a.y < 0 || a.y > h) a.vy *= -1;

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < max) {
            ctx.strokeStyle = `rgba(${a.c},${(1 - d / max) * 0.35})`;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        const dm = Math.hypot(a.x - mouse.x, a.y - mouse.y);
        if (dm < 180) {
          ctx.strokeStyle = `rgba(252,120,250,${(1 - dm / 180) * 0.6})`;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
        }
        ctx.fillStyle = `rgba(${a.c},.9)`;
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    }

    function toggle(on) {
      if (on && !running && !document.hidden) { running = true; resize(); frame(); }
      else if (!on && running) { running = false; cancelAnimationFrame(raf); }
    }

    window.addEventListener("resize", () => { if (running) resize(); });
    canvas.parentElement.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    });
    canvas.parentElement.addEventListener("pointerleave", () => { mouse.x = mouse.y = -9999; });
    document.addEventListener("visibilitychange", () => toggle(!document.hidden && slides[current]?.classList.contains("slide-cover")));
    return { toggle };
  })();

  /* ---------- Init ---------- */
  $("#totNum").textContent = pad(total);
  const y = $("#year"); if (y) y.textContent = new Date().getFullYear();
  applyLang(lang);
  go(slideFromHash());
})();
