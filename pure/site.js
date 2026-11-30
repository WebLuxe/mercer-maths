/* ==================================================================
   Kavish Maths — "Pure" edition. One script for all five pages, no
   libraries (the notes page fetches a PDF reader, but only when a PDF
   is opened). In order: set-up, the tabs, the veil (the change from
   page to page, and the title card that opens a first visit), the load
   animation, the stack of sections with its smooth scrolling (and, on
   phones, the depth that follows the scroll), what arrives on scroll,
   the pointer, a phone's tilt, and each page's own parts: the
   timetable, the notes with their reader, the booking form.
   Everything that moves is eased by time (not by frame), so it runs
   at the same pace at 60, 120 or 144 frames a second.
================================================================== */
(() => {
  window.__pure = true;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const deckMQ = matchMedia("(min-width: 1224px) and (min-height: 646px) and (min-aspect-ratio: 1/1)");   // (the same test as the stylesheet's deck)
  const WHATSAPP = "23059238436";
  const wa = (text) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
  const EASE = "cubic-bezier(0.22, 1, 0.36, 1)", INOUT = "cubic-bezier(0.66, 0, 0.18, 1)";
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  root.classList.add("js");
  document.addEventListener("touchstart", () => {}, { passive: true });   // (lets an iPhone show a control as pressed under the finger)

  /* ---- how much depth this machine can carry. Leaning something as large as the screen in true perspective is nothing
     to a graphics card, but a browser that draws without one (some virtual machines, remote desktops, old drivers)
     takes several frames over each. Such a machine keeps the large movements flat: sections and pages still sink back
     and come forward, they just do not lean. It is found in two ways. By asking, once, what draws 3D here (the answer
     is remembered). And by watching: if a change of section, or the sheet rising over a page, loses a third of its
     frames, the large movements are flat from then on (a page's first moments are not watched: it is busy arriving).
     Small things (cards, letters) always turn: they cost next to nothing.
     Either answer can be forced, to compare: localStorage "pure-depth" = "full" or "flat". ---- */
  let depth = "auto", flat = false;
  try { depth = localStorage.getItem("pure-depth") || "auto"; } catch {}
  const goFlat = () => { if (flat || depth === "full") return; flat = true; root.classList.add("flat"); try { sessionStorage.setItem("pure-flat", "1"); } catch {} };
  if (depth === "flat") { flat = true; root.classList.add("flat"); }
  if (depth === "auto" && !reduce) {
    try {
      if (sessionStorage.getItem("pure-flat")) goFlat();
      let by = localStorage.getItem("pure-gpu");
      if (by === null) {
        const gl = document.createElement("canvas").getContext("webgl"), info = gl?.getExtension("WEBGL_debug_renderer_info");
        by = gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : "";
        gl?.getExtension("WEBGL_lose_context")?.loseContext();
        localStorage.setItem("pure-gpu", by);
      }
      if (/swiftshader|llvmpipe|software|basic render/i.test(by)) goFlat();
    } catch {}
  }
  let watching = false;
  const watch = (ms) => {                                             // times the frames while something large moves
    if (flat || watching || depth !== "auto") return;
    watching = true;
    let t0 = 0, prev = 0, frames = 0, slow = 0;
    const tick = (now) => {
      t0 ||= now;
      if (prev) { frames++; if (now - prev > 26) slow++; }
      prev = now;
      if (now - t0 < ms) return requestAnimationFrame(tick);
      watching = false;
      if (frames >= 6 && slow / frames > 0.3) goFlat();
    };
    requestAnimationFrame(tick);
  };

  // A page the browser got ready in advance (when the pointer rests on a link to it) waits until it is actually opened.
  const shown = document.prerendering ? new Promise((r) => document.addEventListener("prerenderingchange", r, { once: true })) : Promise.resolve();
  shown.then(() => { try { sessionStorage.removeItem("pure-go"); } catch {} });

  /* ---- pictures are decoded ahead, so none of them stalls a frame the first time it slides into view ---- */
  $$("img").forEach((im) => im.decode?.().catch(() => {}));
  ["img/chalk.webp", "img/board.webp", "img/feed.webp", "img/student.webp"].forEach((src) => { const im = new Image(); im.src = src; im.decode?.().catch(() => {}); });

  /* ---- tabs: the dark pill sits under the current page and springs to whichever link the pointer is on ---- */
  const nav = $(".nav");
  let tabTo = () => {};                                              // (sends the pill to a tab and leaves it there: the page is changing)
  if (nav) {
    const pill = $(".nav__pill", nav), links = $$("a", nav), home = links.find((a) => a.hasAttribute("aria-current"));
    let here = home;
    tabTo = (a) => { here = a === undefined ? home : links.includes(a) ? a : null; put(here); };
    const put = (a) => {
      pill.style.setProperty("--x", (a ? a.offsetLeft : 0) + "px");
      pill.style.setProperty("--w", (a ? a.offsetWidth : 0) + "px");
      links.forEach((l) => l.classList.toggle("is-on", l === a));
    };
    pill.style.transition = "none";
    put(here);
    requestAnimationFrame(() => requestAnimationFrame(() => (pill.style.transition = "")));
    links.forEach((a) => { a.addEventListener("pointerenter", () => put(a)); a.addEventListener("focus", () => put(a)); });
    nav.addEventListener("pointerleave", () => put(here));
    nav.addEventListener("focusout", () => put(here));
    addEventListener("resize", () => put(here));
    document.fonts?.ready.then(() => put(here));
  }

  /* ---- the date in the corner is today's ---- */
  const date = $("#date");
  if (date) {
    const tick = () => {
      const d = new Date(), two = (n) => String(n).padStart(2, "0");
      date.innerHTML = `${d.toLocaleDateString("en-GB", { weekday: "long" })}<br>${two(d.getHours())}.${two(d.getMinutes())} – ${d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`;
    };
    tick();
    setInterval(tick, 30000);
  }

  /* ---- numbers count up, fast at first and settling gently on the figure ---- */
  const count = (el, dur = 1800) => {
    const to = +el.dataset.count, dec = +(el.dataset.dec || 0), pre = el.dataset.pre || "", suf = el.dataset.suf || "";
    const show = (v) => (el.textContent = pre + v.toFixed(dec) + suf);
    if (reduce) return show(to);
    let t0 = 0;
    const step = (now) => { t0 ||= now; const p = Math.min(1, (now - t0) / dur); show(p === 1 ? to : to * (1 - Math.pow(2, -10 * p))); if (p < 1) requestAnimationFrame(step); };
    show(0);
    requestAnimationFrame(step);
  };

  /* ---- the veil. One black sheet carries every arrival and every change of page (the styles say what it looks like).
     A page's head has already decided, before anything was drawn, whether this page opens behind it and as what: the
     title card (a first visit or a reload) or a change of page (another page of this site sent us here).
     Leaving: the sheet rises over the page while the page sinks back, and only then does the browser go. The next page
     opens with the sheet already down, so the change itself happens between two identical black frames, with the tabs
     in the same place on both. Arriving: the page's name passes across the sheet, and the sheet lifts as the page comes
     forward. ---- */
  const veil = reduce ? null : $(".veil"), main = $("main");
  const sheet = veil && $(".veil__sheet", veil), veilIn = veil && $(".veil__in", veil);
  const edge = (k) => { const c = document.createElement("i"); c.className = "veil__cap veil__cap--" + k; sheet.append(c); return c; };
  const capA = veil && edge("a"), capB = veil && edge("b");            // the bulging edges: A leads the sheet up, B trails it away
  let cloaked = !!veil && root.classList.contains("veiled");          // the sheet is behind the tabs (they are dark, and so is a phone's browser bar)
  let down = cloaked, leaving = false, diving = false, turn = 0, uncloak = () => {}, intro = () => {};   // (turn: counts the sheet's moves, so a timer left over from one never acts on the next)
  let titleOff = null;                                               // (while the title card is up: what stops it)
  const endTitle = () => {                                           // takes the title card off the screen, wherever it has got to
    titleOff?.(); titleOff = null;
    if (sheet) sheet.style.visibility = "";
    diving = false;
  };
  const arriving = cloaked && root.classList.contains("arriving");
  if (!cloaked) root.classList.remove("veiled", "cloak", "arriving", "loading");
  const viewOrigin = () => `50% ${Math.round(scrollY + innerHeight / 2 - (main?.offsetTop || 0))}px`;
  // The page sinks back as the sheet covers it and comes forward as it lifts. On a wide screen it also leans, unless this
  // machine keeps large movements flat, or the page holds frosted glass (the home page's plates): glass is never turned
  // in 3D, because what shows through it would have to be worked out again in perspective on every frame. On a phone
  // the page is many screens tall, and leaning all of it would swing its far end out past the sides of the screen (which
  // widens the page and pushes the tabs off it), so there it only sinks and comes forward.
  const glassPage = !!(main && $(".plate, .true", main));
  const pose = (y, k, a) => (flat || glassPage || !deckMQ.matches ? `translate3d(0,${y}vh,0) scale(${k})` : `perspective(160rem) translate3d(0,${y}vh,0) scale(${k}) rotateX(${a}deg)`);

  // the sheet lifts away upward, its trailing edge bulging; the page beneath comes forward from a little way back
  const lift = () => {
    if (!down) return;
    down = false;
    const D = 920, wide = deckMQ.matches, mine = ++turn;
    veilIn.animate([{ transform: "translate3d(0,0,0)" }, { transform: "translate3d(0,-146vh,0)" }], { duration: D, easing: INOUT, fill: "forwards" });   // (what is written on the sheet goes up with it)
    capB.animate([{ transform: "scaleY(0)" }, { transform: "scaleY(1)", offset: 0.55 }, { transform: "scaleY(0.75)" }], { duration: D, easing: "ease-in-out", fill: "forwards" });
    const up = sheet.animate([{ transform: "translate3d(0,0,0)" }, { transform: "translate3d(0,-130%,0)" }], { duration: D, easing: INOUT, fill: "forwards" });
    if (main) {
      main.getAnimations().forEach((a) => a.cancel());
      main.style.transformOrigin = viewOrigin();
      main.animate([{ transform: pose(10, 0.86, -8) }, { transform: pose(0, 1, 0) }], { duration: 1400, easing: EASE }).finished.then(() => (main.style.transformOrigin = "")).catch(() => {});
    }
    setTimeout(() => { if (mine === turn) uncloak(); }, D * (wide ? 0.4 : 0.22));   // (the tabs turn back as the sheet's edge passes them: they sit at the top of a wide screen and at the bottom of a phone)
    up.finished.then(() => {
      root.classList.remove("veiled", "cloak", "arriving", "loading");
      veil.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      veilIn.textContent = "";
    }).catch(() => {});
  };

  // leaving for another page: the sheet rises, its leading edge bulging and then lying flat as it lands
  const warm = (url) => {                                            // (browsers that cannot get a page ready in advance at least fetch it while the sheet rises)
    if (HTMLScriptElement.supports?.("speculationrules") || navigator.connection?.saveData) return;
    try { fetch(url.href, { credentials: "same-origin" }).catch(() => {}); } catch {}
  };
  const leave = (url) => {
    if (leaving) return;
    leaving = true;
    try { sessionStorage.setItem("pure-go", String(Date.now())); } catch {}
    const go = () => { location.href = url.href; };
    if (down) return go();                                            // (the sheet is already down: straight on)
    warm(url);
    const wide = deckMQ.matches, mine = ++turn;
    if (diving) { veil.getAnimations({ subtree: true }).forEach((a) => a.cancel()); endTitle(); root.classList.remove("veiled", "cloak", "arriving", "loading"); }   // (a tab pressed while the title card is still being flown through: it is simply gone)
    // (a tab pressed while the sheet is still lifting: the sheet turns round from wherever it has got to)
    const back = root.classList.contains("veiled") ? new DOMMatrix(getComputedStyle(sheet).transform).m42 : null;
    const D = back === null ? 580 : 420;
    veil.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    veilIn.textContent = "";
    root.classList.add("veiled");
    if (back === null) capA.animate([{ transform: "scaleY(1)" }, { transform: "scaleY(1)", offset: 0.45 }, { transform: "scaleY(0)" }], { duration: D, easing: "ease-in-out", fill: "forwards" });
    else capB.animate([{ transform: "scaleY(0.75)" }, { transform: "scaleY(0)" }], { duration: D, easing: "ease-in-out", fill: "forwards" });
    if (main) { main.getAnimations().forEach((a) => a.cancel()); main.style.transformOrigin = viewOrigin(); main.animate([{ transform: pose(0, 1, 0) }, { transform: pose(-4, 0.86, 7) }], { duration: D + 160, easing: "cubic-bezier(0.5, 0, 0.2, 1)", fill: "forwards" }); }
    watch(D);
    setTimeout(() => { if (mine === turn) { root.classList.add("cloak"); uncloak(true); } }, D * (back !== null ? 0.2 : wide ? 0.62 : 0.3));
    const from = back === null ? "translate3d(0,124%,0)" : "translate3d(0," + back.toFixed(1) + "px,0)";
    sheet.animate([{ transform: from }, { transform: "translate3d(0,0,0)" }], { duration: D, easing: INOUT, fill: "forwards" }).finished.then(() => { down = true; setTimeout(go, 30); }).catch(() => {});
    setTimeout(() => { if (leaving && mine === turn && document.visibilityState === "visible") { leaving = false; tabTo(); down = true; lift(); } }, 9000);   // (the next page never came: back to this one)
  };
  if (veil) {
    const same = (a, b) => a.replace(/index\.html$/, "") === b.replace(/index\.html$/, "");
    document.addEventListener("click", (e) => {
      const a = e.target.closest?.("a[href]");
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || !/\.html$|\/$/.test(url.pathname)) return;
      if (same(url.pathname, location.pathname)) {                    // a link to the page we are on goes back to its top
        if (url.hash || url.search !== location.search) return;
        e.preventDefault();
        return toTop();
      }
      e.preventDefault();
      tabTo(a.closest(".nav") ? a : $$("a", nav || document.body).find((l) => same(new URL(l.href, location.href).pathname, url.pathname)) || null);
      leave(url);
    });
    // coming back to a page that was left behind the sheet (the browser kept it as it was): it is simply there again
    addEventListener("pageshow", (e) => {
      if (!e.persisted) return;
      leaving = down = false;
      [...veil.getAnimations({ subtree: true }), ...(main ? main.getAnimations() : [])].forEach((a) => a.cancel());
      endTitle();
      if (main) main.style.transformOrigin = "";
      root.classList.remove("veiled", "cloak", "arriving", "loading");
      veilIn.textContent = "";
      tabTo();
      uncloak();
    });
  }

  // arriving from another page: this page's name passes across the sheet, its letters standing up out of the line
  const namePass = async () => {
    await Promise.race([document.fonts?.load?.('640 20px "Archivo"') ?? null, wait(320)]).catch(() => {});
    const box = document.createElement("div"), small = document.createElement("small"), word = document.createElement("b");
    box.className = "vname"; small.textContent = veil.dataset.ix || "";
    [...(veil.dataset.name || "")].forEach((c, k) => {
      const ch = document.createElement("span");
      ch.className = "ch"; ch.textContent = c;
      word.append(ch);
      ch.animate([{ transform: "translateY(112%) rotateX(88deg)" }, { transform: "none" }], { duration: 600, delay: k * 26, easing: EASE, fill: "backwards" });
    });
    box.append(small, word);
    veilIn.replaceChildren(box);
    small.animate([{ opacity: 0, transform: "translateY(1rem)" }, { opacity: 1, transform: "none" }], { duration: 500, easing: EASE, fill: "backwards" });
    await wait(300);                                                  // (the sheet begins to lift while the last letters are still landing)
  };

  /* ---- the title card (a first visit, and every reload). The name is drawn on a canvas, so that it can be flown through.
     It plays as one camera move, a little over five seconds long, in five beats.
     The lines: on a black screen the baseline runs across from the left with a bright tip, the marks of a ruler
     appearing behind it; the cap line comes back from the right; the edges of the letters stand up.
     The draft: the camera, close on the K, tracks along the name. Each letter draws itself as an outline on those lines,
     a beat after the one before.
     The strike: the camera pulls back hard to the whole name and stops dead. In that instant a bar of light crosses the
     letters and fills them, a streak of light runs across the screen, and the picture jolts.
     The hold: the name stands, lit, the camera easing in and a glint passing over it. A rule under the name fills, three
     small lines of capitals rise beneath it, and the count in the corner completes. The count keeps time with the card
     as well as with the page: a page that was ready all along still counts up to here, and a slow one holds the name
     until it has arrived. At 100 everything brightens for a beat.
     The dive: the camera draws back a breath, the letters turn into windows onto the page, and it goes in through the
     stem of the I, which opens until it is the whole screen, while the page comes forward behind it.
     A key, a click, a tap or the wheel hurries it along (the corner says so). A machine that draws without a graphics
     card, or one that cannot keep the pace, gets the same card without the glow. ---- */
  // What to change here: CARD (false: no title card, a first visit opens the way a change of page does), WORD (the name),
  // and the four times, in seconds from the start of the card: T_LEAD, when the lines are laid and the drawing begins;
  // T_DRAFT, when the strike falls; then T_HOLD, how long the lit name is held, and T_DIVE, how long the dive lasts.
  const CARD = true, WORD = "KAVISH", T_LEAD = 0.45, T_DRAFT = 2.75, T_HOLD = 1.3, T_DIVE = 1.2;
  const titleCard = () => new Promise((done, fail) => {
    // what is being waited for: the typeface, the first picture, the whole page
    let goal = 12, val = 0, shown = 0, said = -1, told = "", fullAt = -1, tags = [], over = false;   // (val: what has really arrived; shown: the count on the screen, which also keeps time with the card)
    const here = [false, false, false];
    const got = (i, by) => { here[i] = true; goal = Math.min(100, goal + by); tags[i]?.classList.add("is-ok"); };
    (document.fonts?.ready ?? Promise.resolve()).then(() => got(0, 30));
    const pic = $(".hero__photo, .phero__img");
    (pic?.decode ? pic.decode().catch(() => {}) : Promise.resolve()).then(() => got(1, 30));
    if (document.readyState === "complete") got(2, 28); else addEventListener("load", () => got(2, 28), { once: true });
    setTimeout(() => (goal = 100), 4200);                             // (whatever is still on its way, the page opens)

    const box = document.createElement("div");
    box.className = "vt";
    box.innerHTML = `<canvas></canvas>`
      + `<span class="vt__tag vt__tag--tl"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 21 12 3l4.2 7.6L10.4 21z"/><path d="M13.6 21l3.9-7 3.9 7z" opacity=".6"/></svg>Kavish Maths</span>`
      + `<span class="vt__tag vt__tag--tr">Pure (’27)<br>Est 2016</span>`
      + `<ol class="vt__tag vt__tag--bl"><li>Typeface</li><li>${pic?.matches(".hero__photo") ? "Portrait" : "Pictures"}</li><li>Page</li></ol>`
      + `<span class="vt__tag vt__tag--br"><b>000</b><i>(Loading)</i></span>`;
    const HINT = fine ? "(Click to skip)" : "(Tap to skip)";
    const canvas = box.firstChild, ctx = canvas.getContext("2d");
    if (!ctx) return fail();                                          // (nothing to draw on: the sheet simply lifts)
    veilIn.replaceChildren(box);
    tags = $$(".vt__tag--bl li", box);
    here.forEach((ok, i) => ok && tags[i].classList.add("is-ok"));
    const num = $(".vt__tag--br b", box), status = $(".vt__tag--br i", box);
    box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out", fill: "backwards" });

    // The letters are measured from the typeface itself: where each stands, its edges, the cap height. Lengths are in ems
    // from the middle of the name. The camera is the point of the name at the middle of the screen (cx) and a zoom (z).
    const TRACK = 0.02, SUB = ["Maths Tuition", "Mauritius", "Grades 7–13"];
    let rich = !flat, lx = null, bx = [];                             // rich: the letters also have a layer of their own, which carries the light on them and gives their glow
    let face = "", fontL = "", fontS = "", fontT = "", grad = null, gradL = null, glyphs = [], subs = [];
    let W = 1, H = 1, k = 1, em = 100, cap = 0.69, x0 = -2, x1 = 2, kX = -2, hX = 2, iX = 0, Z0 = 3, zCover = 30;
    let a = -1, d = -1, z = 1, cx = 0, sx = 0, sy = 0, zD = 1, cD = 0, hurry = false, raf = 0, last = 0, frames = 0, late = 0;   // a: seconds into the card, d: seconds into the dive
    const ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
    const lit = (c) => { const g = c.createLinearGradient(0, (-cap * em) / 2, 0, (cap * em) / 2); g.addColorStop(0, "#fff"); g.addColorStop(0.4, "#f5f5f7"); g.addColorStop(1, "#9f9fa5"); return g; };   // lit from above
    const fit = () => {
      W = veil.clientWidth || innerWidth; H = veil.clientHeight || innerHeight;
      k = Math.min(devicePixelRatio || 1, rich ? 2 : 1, Math.sqrt((rich ? 5e6 : 2.2e6) / (W * H)));   // (a very large screen is drawn a little soft rather than slowly)
      const cw = (canvas.width = Math.max(1, Math.round(W * k))), ch = (canvas.height = Math.max(1, Math.round(H * k)));
      if (rich) {
        lx ||= document.createElement("canvas").getContext("2d");
        if (!bx.length) bx = [1, 2, 3, 4, 5, 6].map(() => document.createElement("canvas").getContext("2d"));
        lx.canvas.width = cw; lx.canvas.height = ch;
        bx.forEach((b, i) => { b.canvas.width = Math.max(1, cw >> (i + 1)); b.canvas.height = Math.max(1, ch >> (i + 1)); });   // a half, a quarter, an eighth… of the layer
      }
      if (!face) return;
      ctx.font = face.replace("%", 1000);
      const wide = (t) => ctx.measureText(t).width / 1000;
      let pen = 0;
      glyphs = [...WORD].map((c, i) => {
        const m = ctx.measureText(c);
        if (i) pen += wide(WORD[i - 1] + c) - wide(WORD[i - 1]) - wide(c) + TRACK;   // (the pair's own kerning, and a little air)
        const g = { c, x: pen, l: pen - m.actualBoundingBoxLeft / 1000, r: pen + m.actualBoundingBoxRight / 1000, p: glyphs[i] ? glyphs[i].p : 0 };   // p: how much of its outline is drawn
        pen += m.width / 1000;
        return g;
      });
      cap = ctx.measureText("I").actualBoundingBoxAscent / 1000 || 0.7;
      const first = glyphs[0], end = glyphs[glyphs.length - 1], mid = (first.l + end.r) / 2, I = glyphs[WORD.indexOf("I")];
      glyphs.forEach((g) => { g.x -= mid; g.l -= mid; g.r -= mid; });
      x0 = first.l; x1 = end.r; kX = (first.l + first.r) / 2; hX = (end.l + end.r) / 2; iX = (I.l + I.r) / 2;
      em = Math.min((0.86 * W) / (x1 - x0), (0.5 * H) / cap);         // the whole name fits the width (and, in a low window, half the height)
      Z0 = clamp(Math.min((0.62 * H) / (cap * em), W / (0.95 * em)), 1.5, 7);   // how close the draft begins: a letter fills most of the screen
      zCover = 1.1 * Math.max(W / ((I.r - I.l) * em), H / (cap * em));   // and how close the dive ends: the stem of the I covers it
      const fs = Math.max(0.04 * em, 9.5);
      fontL = face.replace("%", em.toFixed(2)); fontS = face.replace("700", "500").replace("%", 9); fontT = face.replace("700", "500").replace("%", fs.toFixed(2));
      ctx.font = fontT;
      subs = SUB.map((t) => { const cs = [...t.toUpperCase()].map((c) => ({ c, w: ctx.measureText(c).width + 0.14 * fs })); return { cs, w: cs.reduce((n, q) => n + q.w, 0) - 0.14 * fs }; });
      if (subs.reduce((n, t) => n + t.w, 0) > 0.86 * (x1 - x0) * em) subs[1] = null;   // (a narrow phone has room for two of the three)
      if (H < 480) subs = [];                                         // (and a phone on its side has no room under the name at all)
      grad = lit(ctx); gradL = rich ? lit(lx) : null;
    };

    const aim = () => {                                                // where the camera is
      const u = clamp((a - T_LEAD) / (T_DRAFT - T_LEAD)), s = a - T_DRAFT;   // u: how far through the draft
      sx = sy = 0;
      if (d >= 0) {
        const e = clamp(d / T_DIVE), q = e < 0.18 ? -0.028 * Math.sin((Math.PI * e) / 0.18) : Math.pow((e - 0.18) / 0.82, 2.3);   // a breath back, then in, faster and faster
        z = zD * Math.exp(Math.log(zCover / zD) * q);
        cx = iX - ((iX - cD) * zD * (1 - ss(e / 0.62))) / z;         // (the I comes to the middle of the screen as the camera goes into it)
      } else {
        const pull = Math.pow(clamp((u - 0.62) / 0.38), 2.4);         // the pull back comes late and arrives at full speed
        z = Math.exp(Math.log(Z0) * (1 - pull)) * (1 - 0.05 * pull);
        if (s >= 0) {                                                  // it stops dead and recoils, and the picture jolts
          z = (1 - 0.05 * Math.exp(-s / 0.085) * Math.cos(s * 30)) * (1 + 0.05 * (1 - Math.exp(-s / 1.8)));
          sx = 7 * Math.exp(-s / 0.1) * Math.sin(s * 74); sy = 5 * Math.exp(-s / 0.1) * Math.cos(s * 61 + 1);
        }
        cx = (kX + (hX - kX) * ss((u - 0.03) / 0.64)) * Math.pow(clamp((z - 1) / (Z0 - 1)), 0.85);   // along the name from the K to the H, and back to its middle as it pulls away
      }
    };

    const world = (c) => c.setTransform(k * z, 0, 0, k * z, k * (W / 2 - cx * em * z + sx), k * (H / 2 + sy));   // (draws in the name's own space: a unit is a pixel at zoom 1, from the middle of the name)
    const paint = () => {
      const cw = canvas.width, ch = canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.setLineDash([]);
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, cw, ch);
      if (a < 0) {                                                     // (the typeface is slow to come: a hairline breathes in the middle)
        const w = (last / 1500) % 1;
        ctx.setTransform(k, 0, 0, k, 0, 0); ctx.fillStyle = "#fff"; ctx.globalAlpha = 0.55 * (w < 0.5 ? 1 : 2 - 2 * w); ctx.fillRect(W / 2 - 35, Math.floor(H / 2), 70 * Math.min(1, 2 * w), 1);
        return;
      }
      const s = a - T_DRAFT, struck = s >= 0, base = (cap * em) / 2;
      const X = (wx) => W / 2 + (wx - cx) * em * z + sx, Y = (wy) => H / 2 + wy * em * z + sy, px = (v) => Math.floor(v) + 0.5;

      // the lines the name is set on: baseline, cap height, each letter's edges, and a ruler in ems along the baseline
      // They are laid before anything is drawn on them: the baseline runs across from the left with a bright tip, its marks
      // appearing behind it, the cap line comes back from the right, and then the letters' edges stand up.
      const ga = (struck ? 0.14 + 1.3 * Math.exp(-s / 0.3) : 1) * (d < 0 ? 1 : clamp(1 - d / 0.4));
      if (ga > 0.004) {
        const yb = px(Y(cap / 2)), yc = px(Y(-cap / 2)), run = W * ss(a / 0.42), back = W * (1 - ss((a - 0.14) / 0.42)), up = clamp((a - 0.26) / 0.3) * ga;
        ctx.setTransform(k, 0, 0, k, 0, 0); ctx.lineWidth = 1; ctx.strokeStyle = ctx.fillStyle = "#fff";
        const line = (xa, ya, xb, yz, al) => { ctx.globalAlpha = Math.min(1, al); ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(xb, yz); ctx.stroke(); };
        line(0, yb, run, yb, 0.36 * ga);
        if (run < W) { ctx.globalAlpha = 0.95; ctx.fillRect(run - 3, yb - 1.5, 5, 3); ctx.globalAlpha = 0.25; ctx.fillRect(run - 22, yb - 0.5, 22, 1); }
        if (back < W) { ctx.setLineDash([2, 5]); line(W, yc, back, yc, 0.24 * ga); ctx.setLineDash([]); }
        ctx.font = fontS; ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
        if (up > 0.004) for (const g of glyphs) {
          for (const wx of [g.l, g.r]) {
            const x = px(X(wx));
            if (x < -4 || x > W + 4) continue;
            line(x, 0, x, H, 0.13 * up);
            ctx.globalAlpha = Math.min(1, 0.8 * up); ctx.fillRect(x - 2, yb - 2, 4, 4); ctx.fillRect(x - 2, yc - 2, 4, 4);   // (a small square where the lines cross)
          }
          const x = X(g.l);
          if (x > -90 && x < W) { ctx.globalAlpha = Math.min(1, 0.55 * up); ctx.fillText(`${g.c}  ${(g.l - x0).toFixed(2)}`, x + 6, yc - 8); }
        }
        const unit = [1, 2, 5, 10].find((n) => n * 0.05 * em * z >= 7) || 20, span = W / 2 / (em * z);   // (the ruler's marks never crowd)
        for (let i = Math.ceil((cx - span - x0) / 0.05 / unit) * unit, to = (cx + span - x0) / 0.05; i <= to; i += unit) {
          const x = px(X(x0 + i * 0.05)), big = i % 10 === 0;
          if (x > run) break;
          line(x, yb, x, yb + (big ? 9 : i % 5 === 0 ? 6 : 3), 0.5 * ga);
          if (big) { ctx.globalAlpha = Math.min(1, 0.5 * ga); ctx.fillText((i * 0.05).toFixed(1).replace("-", "−"), x + 4, yb + 19); }
        }
      }

      // the outlines, drawing themselves
      const oa = d < 0 ? 1 : clamp(1 - d / 0.25);
      if (oa > 0) {
        world(ctx); ctx.font = fontL; ctx.textBaseline = "alphabetic"; ctx.textAlign = "left"; ctx.lineJoin = "round"; ctx.lineWidth = 1.3 / z; ctx.strokeStyle = "#fff"; ctx.globalAlpha = oa;
        for (const g of glyphs) if (g.p > 0) { ctx.setLineDash(g.p < 1 ? [g.p * 8 * em, 9 * em] : []); ctx.strokeText(g.c, g.x * em, base); }
        ctx.setLineDash([]);
      }
      if (!struck) {
        // (while the outlines draw, the layer and its glow are run empty for a second: if this machine cannot carry them at
        // pace, it shows now, before there is any glow to lose)
        if (rich && frames < 24) {
          lx.setTransform(1, 0, 0, 1, 0, 0); lx.clearRect(0, 0, cw, ch);
          let from = lx.canvas;
          for (const b of bx) { b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.globalCompositeOperation = "copy"; b.drawImage(from, 0, 0, b.canvas.width, b.canvas.height); from = b.canvas; }
          for (let i = bx.length - 1; i > 0; i--) { const b = bx[i - 1]; b.globalCompositeOperation = "lighter"; b.globalAlpha = 0.86; b.drawImage(bx[i].canvas, 0, 0, b.canvas.width, b.canvas.height); }
          ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "lighter"; ctx.drawImage(bx[0].canvas, 0, 0, cw, ch);
          ctx.globalCompositeOperation = "source-over"; ctx.drawImage(lx.canvas, 0, 0);
        }
        return;
      }

      // the strike and after: the letters, filled
      const wipe = clamp(s / 0.2), hot = Math.exp(-s / 0.26), keep = d < 0 ? 1 : clamp(1 - d / 0.26);   // keep: how solid the letters still are
      const full = fullAt < 0 ? 0 : Math.exp(-(a - fullAt) / 0.16);   // (the moment the count is complete: everything brightens for a beat)
      const xw = (x0 - 0.1 + (x1 - x0 + 0.2) * wipe) * em;             // the edge of the light, crossing the name
      const letters = (c, fill) => { c.fillStyle = fill; glyphs.forEach((g) => c.fillText(g.c, g.x * em, base)); };
      const shut = (c) => { c.beginPath(); c.rect((x0 - 1) * em, -cap * em, xw - (x0 - 1) * em, 2 * cap * em); c.clip(); };   // (only what the light has reached)
      const layer = rich && keep > 0;
      if (layer) {
        lx.setTransform(1, 0, 0, 1, 0, 0); lx.globalAlpha = 1; lx.globalCompositeOperation = "source-over"; lx.clearRect(0, 0, cw, ch);
        world(lx); lx.font = fontL; lx.textBaseline = "alphabetic"; lx.textAlign = "left";
        lx.save(); shut(lx); letters(lx, gradL); lx.restore();
        lx.globalCompositeOperation = "source-atop";                   // light on the letters: white-hot as they fill, and afterwards a glint passes over them now and then
        if (hot > 0.01) { lx.fillStyle = `rgba(255,255,255,${hot.toFixed(3)})`; lx.fillRect((x0 - 1) * em, -cap * em, (x1 - x0 + 2) * em, 2 * cap * em); }
        const gl = ((s - 0.42) % 2.4) / 0.85;
        if (s > 0.42 && gl < 1) {
          const xs = (x0 - 0.9 + (x1 - x0 + 1.8) * gl) * em, wv = 0.4 * em, band = lx.createLinearGradient(xs - wv, 0, xs + wv, 0);
          band.addColorStop(0, "rgba(255,255,255,0)"); band.addColorStop(0.5, "rgba(255,255,255,0.92)"); band.addColorStop(1, "rgba(255,255,255,0)");
          lx.transform(1, 0, -0.5, 1, 0, 0); lx.fillStyle = band; lx.fillRect(xs - wv, -cap * em, 2 * wv, 2 * cap * em);
        }
        // The glow. The layer is halved again and again, each copy softer than the last; then the copies are laid back
        // up over one another, smallest first, and the sum over the black: a tight glow near the letters and a wide,
        // faint one beyond it.
        let from = lx.canvas;
        for (const b of bx) { b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.globalCompositeOperation = "copy"; b.drawImage(from, 0, 0, b.canvas.width, b.canvas.height); from = b.canvas; }
        for (let i = bx.length - 1; i > 0; i--) { const b = bx[i - 1]; b.globalCompositeOperation = "lighter"; b.globalAlpha = 0.86; b.drawImage(bx[i].canvas, 0, 0, b.canvas.width, b.canvas.height); }
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = Math.min(1, keep * (0.34 + 0.66 * hot + 0.4 * full)); ctx.drawImage(bx[0].canvas, 0, 0, cw, ch);
        ctx.globalCompositeOperation = "source-over";
      }
      if (d >= 0) { world(ctx); ctx.font = fontL; ctx.globalAlpha = 1; ctx.globalCompositeOperation = "destination-out"; letters(ctx, "#000"); ctx.globalCompositeOperation = "source-over"; }   // the dive: the letters are windows now
      if (layer) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = keep; ctx.drawImage(lx.canvas, 0, 0); }
      else if (keep > 0) {
        world(ctx); ctx.font = fontL; ctx.globalAlpha = keep; ctx.save(); shut(ctx); letters(ctx, grad);
        if (hot > 0.01) { ctx.globalAlpha = keep * hot; letters(ctx, "#fff"); }
        ctx.restore();
      }
      if (d >= 0) {                                                    // (what is seen through them starts over-bright, like stepping out into daylight)
        const haze = 0.3 * clamp(d / 0.12) * clamp(1 - d / 0.85);
        if (haze > 0.004) { world(ctx); ctx.font = fontL; ctx.globalAlpha = haze; letters(ctx, "#fff"); }
      }
      if (d < 0 && s < 2.2) {
        ctx.setTransform(k, 0, 0, k, 0, 0); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = "#fff";
        if (wipe < 1) {                                                // the bar of light that fills them
          const x = X(xw / em), h = cap * em * z, halo = ctx.createLinearGradient(x - 26, 0, x + 26, 0);
          halo.addColorStop(0, "rgba(255,255,255,0)"); halo.addColorStop(0.5, "rgba(255,255,255,0.3)"); halo.addColorStop(1, "rgba(255,255,255,0)");
          ctx.globalAlpha = 1; ctx.fillStyle = halo; ctx.fillRect(x - 26, Y(0) - h * 0.86, 52, h * 1.72);
          ctx.fillStyle = "#fff"; ctx.globalAlpha = 0.95; ctx.fillRect(x - 1.5, Y(0) - h * 0.92, 3, h * 1.84);
        }
        const flash = 0.1 * Math.exp(-s / 0.07);                     // a breath of light over the whole picture
        if (flash > 0.004) { ctx.globalAlpha = flash; ctx.fillRect(0, 0, W, H); }
        const p = Math.exp(-s / 0.4), reach = W * (0.2 + 0.9 * clamp(s / 0.16)), xm = X(0), y = Y(0), streak = ctx.createLinearGradient(xm - reach, 0, xm + reach, 0);   // the streak of light across the screen
        streak.addColorStop(0, "rgba(255,255,255,0)"); streak.addColorStop(0.5, `rgba(255,255,255,${p.toFixed(3)})`); streak.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = streak;
        [[2, 1], [5, 0.3], [11, 0.13], [22, 0.06]].forEach(([h, al]) => { ctx.globalAlpha = al; ctx.fillRect(xm - reach, y - h / 2, 2 * reach, h); });
        ctx.globalCompositeOperation = "source-over";
      }
      // the rule under the name fills as the page arrives, and three small lines of capitals rise under it
      const ra = clamp((s - 0.04) / 0.3) * (d < 0 ? 1 : clamp(1 - d / 0.16));
      if (ra < 0.004) return;
      world(ctx); ctx.globalAlpha = 1; ctx.fillStyle = "#fff";
      const yr = base + 0.16 * em, th = Math.max(1.5 / z, 0.007 * em) * (1 + 1.4 * full), wide = (x1 - x0) * em;
      ctx.globalAlpha = 0.22 * ra; ctx.fillRect(x0 * em, yr, wide, th);
      ctx.globalAlpha = ra; ctx.fillRect(x0 * em, yr, (wide * shown) / 100, th);
      ctx.font = fontT; ctx.textBaseline = "top";
      subs.forEach((t, i) => {
        const on = t ? ss((s - 0.16 - i * 0.11) / 0.6) : 0;
        if (!on) return;
        let x = i === 0 ? x0 * em : i === 1 ? ((x0 + x1) * em - t.w) / 2 : x1 * em - t.w;
        const y = yr + th + (0.07 + (1 - on) * 0.05) * em;
        ctx.globalAlpha = 0.72 * on * ra;
        for (const q of t.cs) { ctx.fillText(q.c, x, y); x += q.w; }
      });
      ctx.textBaseline = "alphabetic";
    };

    const finish = () => {
      root.classList.remove("veiled", "cloak", "arriving", "loading");
      veil.getAnimations({ subtree: true }).forEach((an) => an.cancel());
      endTitle();
      veilIn.textContent = "";
      done();
    };
    const dive = () => {
      d = 0; zD = z; cD = cx;
      down = false; diving = true;
      const mine = ++turn;
      box.classList.add("is-diving");                                 // (the labels in the corners let go)
      sheet.style.visibility = "hidden";                               // from this frame on the canvas is the sheet, with the letters cut out of it
      if (main) {
        main.getAnimations().forEach((an) => an.cancel());
        main.style.transformOrigin = viewOrigin();
        main.animate([{ transform: pose(0, 0.88, 0) }, { transform: pose(0, 1, 0) }], { duration: 1700, easing: EASE }).finished.then(() => (main.style.transformOrigin = "")).catch(() => {});
      }
      setTimeout(() => { if (mine === turn) uncloak(); }, (T_DIVE * 620) / (hurry ? 1.6 : 1));
      intro(hurry ? 460 : 780, 0);                                                   // (the picture starts coming forward at once, as it is the first thing seen through the I; the rest waits for the black to clear)
    };
    const frame = (now) => {
      raf = 0;
      if (!box.isConnected) return;                                    // (the sheet was lifted away with the card on it)
      const dt = last ? clamp((now - last) / 1000, 0.001, 0.05) : 1 / 60, rate = hurry ? 5 : 1;   // (hurried, the card runs five times as fast up to the dive)
      if (last && rich && a >= 0 && d < 0 && frames < 24) { frames++; if (now - last > 30) late++; if (frames === 24 && late > 9) { rich = false; [lx.canvas, ...bx.map((b) => b.canvas)].forEach((c) => (c.width = c.height = 0)); fit(); } }   // (a machine that cannot keep the pace gets the card without the glow)
      last = now;
      const need = goal - val;
      val = Math.min(goal, val + Math.min(need, Math.min(120, Math.max(need * 3.6, 14)) * dt * rate));
      if (d >= 0) d += dt * (hurry ? 1.6 : 1);
      else if (face) a = a < 0 ? 0 : a + dt * rate;
      // The count keeps time with the card as well as with the page: it never runs ahead of the picture (so a page that was
      // ready all along still counts up through the draft and completes as the name is held), and never ahead of the page.
      shown = Math.min(val, a < 0 ? 12 : a < T_DRAFT ? 12 + 50 * Math.pow(a / T_DRAFT, 0.9) : 62 + 38 * ss((a - T_DRAFT) / (T_HOLD - 0.16)));
      if (shown >= 100 && fullAt < 0) fullAt = a;
      const n = Math.floor(shown + 1e-6), say = d >= 0 || shown >= 100 ? "(Ready)" : a > 1.1 ? HINT : "(Loading)";
      if (n !== said) { said = n; num.textContent = String(n).padStart(3, "0"); }
      if (say !== told) { told = say; status.textContent = say; }
      if (d < 0 && shown >= 100 && a >= T_DRAFT + (hurry ? 0.14 : T_HOLD)) dive();
      aim();
      if (a >= 0) {                                                    // each letter draws itself once the camera has reached it, a beat after the one before
        const span = W / 2 / (em * z), struck = a >= T_DRAFT;
        glyphs.forEach((g, i) => { if (g.p < 1 && (struck || (a > T_LEAD && g.l < cx + span * 0.95 && (!i || glyphs[i - 1].p > 0.42)))) g.p = struck ? 1 : Math.min(1, g.p + (dt * rate) / 0.62); });
      }
      paint();
      if (d >= 0 && (d >= T_DIVE || z >= zCover * 0.999)) return finish();
      raf = requestAnimationFrame(frame);
    };

    const refit = () => { fit(); aim(); paint(); };
    const rush = () => { hurry = true; };
    const RUSH = ["pointerdown", "keydown", "wheel", "touchstart"];
    addEventListener("resize", refit);
    RUSH.forEach((t) => addEventListener(t, rush, { passive: true }));
    titleOff = () => {
      over = true;
      cancelAnimationFrame(raf); raf = 0;
      removeEventListener("resize", refit); RUSH.forEach((t) => removeEventListener(t, rush));
      [canvas, lx?.canvas, ...bx.map((b) => b.canvas)].forEach((c) => c && (c.width = c.height = 0));   // (their memory is given back at once)
    };
    // The name is set in the site's display face, wide and bold. The card waits a moment for it; if it has not come, the
    // name is set in whatever the machine has, and stays in that to the end.
    const FACE = '700 expanded 100px "Archivo"';
    Promise.race([document.fonts?.load?.(FACE, WORD) ?? null, wait(1100)]).catch(() => {}).then(() => {
      if (over) return;
      let ok = true;
      try { ok = document.fonts.check(FACE, WORD); } catch {}
      face = ok ? '700 expanded %px "Archivo", "Arial Narrow", sans-serif' : '700 %px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
      fit();
    });
    fit();
    raf = requestAnimationFrame(frame);
  });

  /* ---- load: the title's letters stand up into their lines, the photo comes forward out of the depth, and everything else follows ---- */
  intro = (t = 60, tp = t) => {                                     // (tp: when the picture sets off, if not with the rest)
    if (!reduce) {
      $$(".mask > span").forEach((line, i) => {
        const h1 = line.closest("h1");
        if (h1 && !h1.hasAttribute("aria-label")) h1.setAttribute("aria-label", h1.textContent.replace(/\s+/g, " ").trim());
        const text = line.textContent;
        line.textContent = "";
        [...text].forEach((c, k) => {
          const ch = document.createElement("span");
          ch.className = "ch"; ch.textContent = c; ch.setAttribute("aria-hidden", "true");
          line.append(ch);
          ch.animate([{ transform: "translateY(112%) rotateX(88deg)" }, { transform: "none" }], { duration: 1300, delay: t + 140 + i * 120 + k * 36, easing: EASE, fill: "backwards" });
        });
      });
      $(".hero__photo")?.animate(flat ? [{ opacity: 0, transform: "scale(1.12)" }, { opacity: 1, transform: "none" }] : [{ opacity: 0, transform: "perspective(140rem) translate3d(0,5rem,-26rem) rotateY(-18deg)" }, { opacity: 1, transform: "perspective(140rem) translate3d(0,0,0) rotateY(0deg)" }], { duration: 2200, delay: tp, easing: EASE, fill: "backwards" });
      $(".phero__img")?.animate([{ opacity: 0, transform: "scale(1.1)" }, { opacity: 0.16, transform: "none" }], { duration: 2200, delay: tp, easing: EASE, fill: "backwards" });
      $$(arriving ? ".hdate, .hcta" : ".nav, .hdate, .hcta").forEach((el, i) => el.animate([{ opacity: 0, transform: "translateY(-1.2rem)" }, { opacity: 1, transform: "none" }], { duration: 1100, delay: t + 200 + i * 80, easing: EASE, fill: "backwards" }));
      $$("[data-rise]").forEach((el, i) => el.animate([{ opacity: 0, transform: el.matches(".plate, .true") ? "translateY(2.6rem) scale(0.96)" : "perspective(100rem) translateY(3.6rem) rotateX(32deg) scale(0.94)" }, { opacity: 1, transform: "none" }], { duration: 1500, delay: t + 420 + i * 60, easing: EASE, fill: "backwards" }));   // (glass only rises: glass that turns has to be re-blurred on every frame)
      $(".out__line i")?.animate([{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 1600, delay: t + 1000, easing: EASE, fill: "backwards" });
      $$(".bar .art > *").forEach((el, i) => el.animate([{ opacity: 0, transform: "translateY(1.2rem)" }, { opacity: 1, transform: "none" }], { duration: 1100, delay: t + 700 + i * 90, easing: EASE, fill: "backwards" }));
    }
    root.classList.remove("intro", "loading");
    $$(".hero [data-count], .phero [data-count]").forEach((el) => setTimeout(() => count(el), reduce ? 0 : t + 500));
    setTimeout(() => { introDone = true; if (!raf) render(scrollY); }, reduce ? 0 : t + 2600);
  };
  // What opens the page. Behind the veil: the title card, which opens the page itself by being flown through; or, coming
  // from another page, that page's name and then the lift, with the load animation timed to be seen as the sheet's edge
  // passes. With no veil: the load animation alone (the title waits a moment for its typeface, so its letters never jump).
  shown.then(async () => {
    if (!down) { await Promise.race([document.fonts?.ready, wait(500)]); return intro(); }
    const guard = setTimeout(() => { if (down) { endTitle(); lift(); intro(); } }, 8000);   // (whatever happens, the sheet lifts)
    try { await (arriving || !CARD ? namePass() : titleCard()); } catch {}
    clearTimeout(guard);
    if (!down) return;                                                // (the title card has opened the page)
    endTitle(); lift(); intro(320);
  });

  /* ---- words: headings are cut into words that rise one by one; the statement into words that fill grey → white ---- */
  if (!reduce) $$(".head h2").forEach((h) => {
    let k = 0;
    const cut = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((t) => {
          if (!t.trim()) return frag.append(t);
          const o = document.createElement("span"), i = document.createElement("span");
          o.className = "wd"; i.textContent = t; i.style.setProperty("--w", k++);
          o.append(i); frag.append(o);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) { n.style.setProperty("--w", k++); }           // (a counter or other element inside the heading stays whole)
    });
    h.setAttribute("aria-label", h.textContent.trim());
    cut(h);
  });
  const say = $(".say__big");
  const words = [];
  if (say && !reduce) {
    const frag = document.createDocumentFragment();
    say.textContent.split(/(\s+)/).forEach((t) => {
      if (!t.trim()) return frag.append(t);
      const w = document.createElement("span");
      w.className = "w"; w.textContent = t; w._k = -1;
      frag.append(w); words.push(w);
    });
    say.replaceChildren(frag);
  }
  const fillTo = (p) => {                                            // p: 0 = all grey, 1 = all white, with a soft edge four words long
    const head = p * (words.length + 4);
    words.forEach((w, i) => {
      const k = Math.round(clamp((head - i) / 4) * 40) / 40;
      if (k === w._k) return;
      w._k = k;
      const c = Math.round(72 + (245 - 72) * k);
      w.style.color = `rgb(${c},${c},${c + 2})`;
    });
  };
  let filled = false;
  const fillByClock = () => {
    if (filled || !words.length) return;
    filled = true;
    let t0 = 0;
    const step = (now) => { t0 ||= now + 300; const p = clamp((now - t0) / 2600); fillTo(p * p * (3 - 2 * p)); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };

  /* ---- the stack (desktop sizes). Every section fills one screen. Once it does, it stays put and the next one slides up
     over it like a sheet, its content coming forward and standing up as it lands, while the one underneath leans back,
     sinks and darkens. All of it follows the scroll position, so it plays both ways and holds wherever the page holds.
     With a mouse or a trackpad the page moves a section at a time, on a spring: one turn of the wheel, an arrow key or a
     dot glides to the next section, and nothing is ever locked. Turn the wheel again mid-glide and the page carries on to
     the section after without losing speed. A trackpad moves the page directly under the fingers, and when they let go
     it settles on the nearest section (or the next one, if it was pushed a little way toward it). ---- */
  const panels = $$(".panel"), inners = panels.map((p) => $(":scope > .panel__in", p)), n = panels.length;
  const deck = () => deckMQ.matches;
  const stack = !reduce && n > 1, stepper = stack && fine;
  if (stack) root.classList.add("stack");
  if (stepper) root.classList.add("stepper");
  const shades = panels.map((p) => {
    if (!stack) return null;
    const s = document.createElement("i");
    s.className = "shade"; s.setAttribute("aria-hidden", "true");
    p.append(s);
    return s;
  });
  const heroes = panels.map((p) => p.matches(".hero, .phero"));
  const glassy = panels.map((p) => !!$(".plate, .true, .out__go", p));     // (a section that holds frosted glass sinks and rises, but never leans)
  const theme = $('meta[name="theme-color"]');
  let H = innerHeight, cur = 0, marked = -1, dots = [], navY = 0, navDark = null, tone = null, poke = () => {};
  let x = scrollY, v = 0, to = x, mode = "rest", w = 7, raf = 0, last = 0;   // the smooth scroll: position, speed, target

  /* The flow (phones, upright tablets, small windows): nothing is stacked and the page scrolls freely, so the depth comes
     from the scroll position instead. Everything on the page (cards, rows, columns, headings) rolls in over the bottom
     edge of the screen and away over the top as if the page were wrapped round a drum: within a band at each edge a
     thing leans away and falls back, and between the bands it lies flat, where it is read. The hero's picture hangs
     back, the footer's closing line stands up into place, and a hairline along the top shows how far down the page you
     are. Where each thing sits on the page is measured ahead (and again whenever the page changes height), so nothing
     is read from the layout while the page is moving. */
  const drums = [];
  let introDone = false;                                              // (the hero's own cards join the drum once their arrival has played)
  const addDrums = (els) => {
    if (reduce) return;
    for (const el of els) { if (el._drum) continue; el._drum = true; el.classList.add("drum"); drums.push({ el, top: 0, h: 0, k: null, hero: el.matches(".frame, .out") }); }
  };
  addDrums($$(".card, .tcard, .chart, .form, .slot, .rows > .row, .step, .tl > li, .faq details, .head, .say, .trust__l, .frame, .out"));
  const footH2 = reduce ? null : $(".foot h2");
  const prog = reduce ? null : document.body.appendChild(Object.assign(document.createElement("i"), { className: "prog" }));
  prog?.setAttribute("aria-hidden", "true");
  let heroH = 1, footAt = 0, footRun = 1, pageMax = 1, unit = 10, wasOn = null, footE = -1, progP = -1;
  let landed = null;                                                  // (set further down: brings in whatever is still waiting in a section)
  const pageTop = (el) => { let t = 0; for (let e = el; e; e = e.offsetParent) t += e.offsetTop; return t; };
  const measure = () => {
    H = innerHeight;
    if (nav) { const r = nav.getBoundingClientRect(); navY = r.top + r.height / 2; }
    if (reduce || deck()) return;
    unit = parseFloat(getComputedStyle(root).fontSize) || 10;
    for (const d of drums) { d.top = pageTop(d.el); d.h = d.el.offsetHeight; d.k = null; }
    heroH = Math.max(1, panels[0]?.offsetHeight || 1);
    pageMax = Math.max(1, root.scrollHeight - innerHeight);
    if (footH2) { const f = footH2.closest(".panel"); footAt = pageTop(footH2); footRun = Math.max(1, Math.min(0.6 * H, 0.6 * (f ? f.offsetHeight : H))); }
  };
  const setFoot = (e) => {                                           // the closing line: 0 = lying back, small and faint; 1 = standing, full size
    e = Math.round(e * 250) / 250;
    if (!footH2 || e === footE) return;
    footE = e;
    footH2.style.transform = e < 1 ? `perspective(${(90 * unit).toFixed(0)}px) rotateX(${(48 * (1 - e)).toFixed(2)}deg) scale(${(0.7 + 0.3 * e).toFixed(4)})` : "";
    footH2.style.opacity = e < 1 ? (0.2 + 0.8 * e).toFixed(3) : "";
  };
  const flow = (y) => {
    const per = (64 * unit).toFixed(0), band = H * 0.26;
    for (const d of drums) {
      if (!d.h || (d.hero && !introDone)) continue;
      const top = d.top - y;
      if (top > H * 1.4 || top + d.h < -H * 0.4) continue;           // (far off screen: left as it was)
      const m = Math.max(band, Math.min(d.h, H * 0.9));               // (small things lean across the whole band; big ones while they cross the edge)
      let k = 1 - clamp((H - top) / m) - clamp(1 - (top + d.h) / m);  // 1 = just coming over the bottom edge, 0 = in view, −1 = gone over the top
      k = Math.round(k * 250) / 250;
      if (k === d.k) continue;
      const first = d.hero && !d.eased;
      d.eased = true;
      d.k = k;
      const q = Math.sign(k) * Math.pow(Math.abs(k), 1.25), a = Math.abs(q);   // (it lands softly)
      const to = k ? `perspective(${per}px) translate3d(0,${(q * 1.4 * unit).toFixed(1)}px,${(-a * 8 * unit).toFixed(1)}px) rotateX(${(-36 * q).toFixed(2)}deg)` : "";
      if (first && k) d.el.animate([{ transform: "none" }, { transform: to }], { duration: 700, easing: EASE });   // (a hero card caught part-way: it eases into its lean)
      d.el.style.transform = to;
    }
    setFoot(1 - Math.pow(1 - clamp((y + H - footAt) / footRun), 2));
    const p = Math.round(clamp(y / pageMax) * 1000) / 1000;
    if (prog && p !== progP) { progP = p; prog.style.transform = `scaleX(${p})`; }
  };
  measure();
  const mark = (i) => { cur = i; if (i === marked) return; marked = i; dots.forEach((d, k) => d.setAttribute("aria-current", k === i)); poke(); };
  const which = (y) => { let k = 0; for (let i = 0; i < n; i++) if (panels[i].getBoundingClientRect().top <= y) k = i; return k; };
  const render = (y) => {
    const on = stack && deck();
    if (on !== wasOn) {                                                // (the window has changed between the deck and the flow)
      wasOn = on;
      panels.forEach((p) => (p._k = -1));
      if (on) { drums.forEach((d) => { d.el.style.transform = ""; d.k = null; }); footE = -1; }
    }
    for (let i = 0; i < n; i++) {
      const e = on && i ? clamp(1 - (i * H - y) / H) : 1;             // 0 = still a screen below, 1 = in place
      const c = on ? (i < n - 1 ? clamp((y - i * H) / H) : 0)          // 0 = uncovered, 1 = fully covered by the next one
        : heroes[i] && !reduce ? clamp(y / heroH) : 0;                 // (in the flow: how far the hero has scrolled away)
      if (landed && on && e >= 0.8 && !panels[i]._landed) { panels[i]._landed = true; landed(panels[i]); }
      const key = e * 8192 + c;
      if (key === panels[i]._k) continue;
      panels[i]._k = key;
      const moving = on && e > 0 && e < 1;                             // (a sheet on its way in has rounded top corners and a lit edge)
      if (moving !== panels[i]._m) { panels[i]._m = moving; panels[i].classList.toggle("is-moving", moving); }
      const st = inners[i].style;
      if (on && (e < 1 || c > 0)) {                                    // (a sheet's content comes forward and stands up as it lands; it leans back and sinks as it is covered)
        const move = `translate3d(0,${(-(1 - e) * 0.24 * H - c * 0.05 * H).toFixed(2)}px,0) scale(${((1 - c * 0.11) * (0.9 + 0.1 * e)).toFixed(4)})`;
        st.transform = flat || glassy[i] ? move : `perspective(${Math.round(1.7 * Math.max(H, innerWidth))}px) ${move} rotateX(${(c * 9 - (1 - e) * 11).toFixed(2)}deg)`;
        st.opacity = e < 1 ? ((0.25 + 0.75 * clamp(e / 0.7)) * clamp(e / 0.06)).toFixed(3) : "";   // (nothing of a sheet shows before it has begun to rise)
      } else st.transform = st.opacity = "";
      st.pointerEvents = on && e < 0.5 ? "none" : "";                  // (nor does a sheet that has barely risen catch the clicks meant for the section it is about to cover)
      if (shades[i]) shades[i].style.opacity = on && c > 0 ? Math.pow(c, 1.5).toFixed(3) : "0";
      panels[i].style.visibility = on && c >= 1 ? "hidden" : "";       // (fully covered: not drawn at all)
      if (heroes[i]) panels[i].style.setProperty("--c", c.toFixed(4));
      if (on && i === n - 1 && i) setFoot(e);                          // (the closing line grows as the last sheet lands)
    }
    if (!on && !reduce) flow(y);
    // the tabs turn dark over the black sections, and a phone's browser bar takes the colour of the section at the top
    const under = on ? clamp(Math.floor((y + navY) / H), 0, n - 1) : which(navY);
    const dark = cloaked || !panels[under]?.classList.contains("panel--paper");   // (and dark while the veil is behind them)
    if (nav && dark !== navDark) { navDark = dark; nav.classList.toggle("is-dark", dark); }
    const t = !cloaked && panels[on ? clamp(Math.floor(y / H + 0.02), 0, n - 1) : which(1)]?.classList.contains("panel--paper") ? "#dadada" : "#000000";
    if (t !== tone) { tone = t; if (theme) theme.content = t; root.classList.toggle("top-dark", t !== "#dadada"); }
    if (mode !== "spring") mark(on ? clamp(Math.round(y / H), 0, n - 1) : which(H / 2));
    if (!on && words.length) { const r = say.getBoundingClientRect(); fillTo(clamp((H * 0.86 - r.top) / (r.height + H * 0.4))); }
  };

  uncloak = (on = false) => {                                         // the veil's edge has passed the tabs: they (and a phone's browser bar) take the page's tone again, or the veil's
    cloaked = on;
    if (!on) root.classList.remove("cloak");
    navDark = tone = null;
    if (!raf) render(stepper && deck() ? x : scrollY);
  };

  const maxY = () => Math.max(0, root.scrollHeight - innerHeight);
  const pageOf = (y) => clamp(Math.round(y / H), 0, n - 1);
  const loop = (now) => {
    raf = 0;
    const dt = last ? clamp((now - last) / 1000, 0.001, 0.05) : 1 / 60;
    last = now;
    if (mode === "spring") {                                         // a critically damped spring, solved exactly each frame
      const d = x - to, ex = Math.exp(-w * dt), nx = to + (d + (v + w * d) * dt) * ex;
      v = (v - w * (v + w * d) * dt) * ex;
      x = nx;
      if (Math.abs(x - to) < 1 && Math.abs(v) < 30) { x = to; v = 0; mode = "rest"; }   // (the last pixel is not worth waiting for)
    } else if (mode === "follow") {                                  // a trackpad: follow the fingers closely
      const nx = x + (to - x) * (1 - Math.exp(-dt * 18));
      v = (nx - x) / dt; x = nx;
      if (Math.abs(to - x) < 0.5) { x = to; v = 0; }
    }
    const m = maxY();
    if (x < 0 || x > m) { x = clamp(x, 0, m); v = 0; }
    scrollTo(0, x);
    render(x);
    if (mode === "spring" || (mode === "follow" && x !== to)) raf = requestAnimationFrame(loop);
    else last = 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
  const go = (i) => {
    i = clamp(i, 0, n - 1);
    to = Math.min(i * H, maxY());
    w = 6.8 * Math.pow(Math.max(1, Math.abs(to - x) / H), -0.15);     // (a jump over several sections takes a little longer)
    mode = "spring";
    mark(i);
    kick();
    if (to !== x) watch(900);
  };
  const halt = () => { cancelAnimationFrame(raf); raf = 0; last = 0; v = 0; mode = "rest"; };

  if (stepper) {
    let lastWheel = 0, g = null, settle = 0;
    // a mouse wheel turns in notches of 120; a trackpad sends a stream of small, uneven steps
    const notch = (e) => e.deltaMode !== 0 || (Math.abs(e.wheelDeltaY || 0) >= 120 && e.wheelDeltaY % 120 === 0 && Math.abs(e.deltaY) >= 25);
    addEventListener("wheel", (e) => {
      if (!deck() || e.ctrlKey) return;
      e.preventDefault();
      if (down || leaving) return;                                    // (the veil is over the page)
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * H : e.deltaY;
      if (!dy) return;
      const now = performance.now(), dir = Math.sign(dy), step = notch(e);
      if (!g || now - lastWheel > 200 || dir !== g.dir) g = { step, dir, used: false, from: pageOf(mode === "rest" ? x : to) };
      lastWheel = now;
      if (step && g.step) {                                          // a mouse wheel: one turn, one section
        if (!g.used) { g.used = true; go(pageOf(to) + dir); }
        return;
      }
      g.step = false;                                                // a trackpad: follow it, then settle
      if (mode !== "follow") { mode = "follow"; to = x; }
      to = clamp(to + dy, 0, maxY());
      kick();
      clearTimeout(settle);
      settle = setTimeout(() => {
        const moved = x - g.from * H;
        let i = pageOf(x + v * 0.1);
        if (i === g.from && Math.abs(moved) > 0.08 * H) i = g.from + Math.sign(moved);
        go(i);
      }, 140);
    }, { passive: false });
    addEventListener("keydown", (e) => {
      if (!deck() || down || leaving || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.("input, textarea, select, [contenteditable]")) return;
      const d = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key] || (e.key === " " && !e.target.closest?.("a, button, summary") ? (e.shiftKey ? -1 : 1) : 0);
      const i = e.key === "Home" ? 0 : e.key === "End" ? n - 1 : d ? pageOf(to) + d : null;
      if (i === null) return;
      e.preventDefault();
      if (d && Math.abs(i * H - x) > 2.2 * H) return;                // (a key held down never runs more than two sections ahead)
      go(i);
    });
  }
  // Anything else that scrolls the page (dragging the scrollbar, Tab moving the focus, find in page): take it from wherever
  // it leaves the page, and settle on the nearest section once it stops.
  let ext = 0, queued = false;
  addEventListener("scroll", () => {
    if (stepper && deck() && Math.abs(scrollY - x) >= 2) {
      halt();
      x = to = scrollY;
      clearTimeout(ext);
      ext = setTimeout(() => { if (mode === "rest") go(pageOf(scrollY)); }, 220);
    }
    if (!raf && !queued) { queued = true; requestAnimationFrame(() => { queued = false; if (!raf) render(scrollY); }); }
  }, { passive: true });
  addEventListener("resize", () => {
    measure();
    panels.forEach((p) => (p._k = -1));
    if (stepper && deck()) { halt(); x = to = Math.min(cur * H, maxY()); scrollTo(0, x); }
    render(stepper && deck() ? x : scrollY);
  });
  // The page changes height when an answer opens, a filter hides rows, a picture or the typeface arrives: measure again.
  if (!reduce && "ResizeObserver" in window) {
    let again = 0;
    new ResizeObserver(() => { if (deck() || again) return; again = requestAnimationFrame(() => { again = 0; measure(); if (!raf) render(scrollY); }); }).observe($("main") || document.body);
  }
  const toTop = () => { if (stepper && deck()) go(0); else scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); };
  $$('a[href="#start"]').forEach((a) => a.addEventListener("click", (e) => {
    if (stepper && deck()) { e.preventDefault(); go(1); }
    else if (!reduce) { e.preventDefault(); $("#start")?.scrollIntoView({ behavior: "smooth" }); }
  }));
  if (n > 1 && fine) {
    const box = document.createElement("div");
    box.className = "dots";
    box.innerHTML = panels.map((p, i) => `<button type="button" aria-label="Go to section ${i + 1} of ${n}"></button>`).join("");
    document.body.append(box);
    dots = $$("button", box);
    dots.forEach((d, i) => d.addEventListener("click", () => { if (stepper && deck()) go(i); else scrollTo({ top: i * H, behavior: reduce ? "auto" : "smooth" }); }));
  }
  render(scrollY);

  /* ---- things that arrive as they come into view (.rv), each a beat after its neighbour. A thing arrives when enough of it
     has come into view. In the deck, whatever is still waiting in a section also arrives once the section itself has all
     but landed: a thing waits tipped back and lowered, and near the bottom of the screen that waiting pose can sit just
     outside the view, where nothing would ever call it in. ---- */
  $$(".rv").forEach((el) => el.style.setProperty("--i", [...el.parentNode.children].filter((c) => c.classList.contains("rv")).indexOf(el)));
  $$(".faces span").forEach((el, i) => el.style.setProperty("--i", i + 3));
  const WAITING = ".rv, .bars, .say, #notes";
  const arrive = (el) => {
    if (el._in) return;
    el._in = true;
    seen.unobserve(el);
    el.classList.add("is-in");
    $$("[data-count]", el).forEach((c) => count(c));
    if (el.matches("[data-count]")) count(el);
    if (el.contains(say) && deck()) fillByClock();
    if (el.id === "notes") popRows();
  };
  const seen = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) arrive(en.target); }), { threshold: 0.12, rootMargin: deck() ? "0px 0px -22% 0px" : "0px 0px -8% 0px" });
  $$(WAITING).forEach((el) => seen.observe(el));
  landed = (panel) => $$(WAITING, panel).forEach(arrive);
  panels.forEach((p) => (p._k = -1));
  render(stepper && deck() ? x : scrollY);

  /* ---- pointer (mouse only): cards lean a little toward it, a picture follows it over the index, and the hero's layers
     drift with it. Each eases toward where the pointer is, and only runs while something is still moving. ---- */
  let tilts = () => {};                                               // (gives the lean to cards that are made later)
  if (fine && !reduce) {
    const peek = document.createElement("div");
    peek.className = "peek"; peek.setAttribute("aria-hidden", "true"); peek.innerHTML = "<img alt=''>";
    document.body.append(peek);
    const stage = panels[0];
    const P = { x: innerWidth / 2, y: innerHeight / 2, px: innerWidth / 2, py: innerHeight / 2, hx: 0, hy: 0, sx: "", sy: "", raf: 0, t: 0 };
    const tick = (now) => {
      const dt = P.t ? clamp((now - P.t) / 1000, 0.001, 0.05) : 1 / 60;
      P.t = now;
      const kp = 1 - Math.exp(-dt * 10), kh = 1 - Math.exp(-dt * 3.5), vx = P.x - P.px, vy = P.y - P.py;
      P.px += vx * kp; P.py += vy * kp;                               // (the picture swings as it is carried: it turns away from the way it is going)
      peek.style.transform = `translate3d(${P.px.toFixed(1)}px,${P.py.toFixed(1)}px,0) perspective(70rem) rotateY(${clamp(vx * 0.3, -32, 32).toFixed(2)}deg) rotateX(${clamp(-vy * 0.3, -26, 26).toFixed(2)}deg) rotate(${clamp(vx * 0.04, -6, 6).toFixed(2)}deg)`;
      const on = cur === 0 && deck();
      const tx = on ? clamp((P.x - innerWidth / 2) / (innerWidth / 2), -1, 1) : 0, ty = on ? clamp((P.y - innerHeight / 2) / (innerHeight / 2), -1, 1) : 0;
      P.hx += (tx - P.hx) * kh; P.hy += (ty - P.hy) * kh;
      const sx = P.hx.toFixed(3), sy = P.hy.toFixed(3);
      if (stage && (sx !== P.sx || sy !== P.sy)) { P.sx = sx; P.sy = sy; stage.style.setProperty("--mx", sx); stage.style.setProperty("--my", sy); }
      if (Math.abs(vx) > 0.2 || Math.abs(P.y - P.py) > 0.2 || Math.abs(tx - P.hx) > 0.002 || Math.abs(ty - P.hy) > 0.002) P.raf = requestAnimationFrame(tick);
      else { P.raf = 0; P.t = 0; }
    };
    const wake = () => { if (!P.raf) P.raf = requestAnimationFrame(tick); };
    poke = wake;
    addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; P.x = e.clientX; P.y = e.clientY; wake(); }, { passive: true });
    $$("[data-peek]").forEach((row) => {
      row.addEventListener("pointerenter", () => {
        if (!peek.classList.contains("is-on")) { P.px = P.x; P.py = P.y; }
        peek.firstChild.src = row.dataset.peek; peek.classList.add("is-on"); wake();
      });
      row.addEventListener("pointerleave", () => peek.classList.remove("is-on"));
    });
    // cards, the hero's frame of two and the timetable's classes: they lean up to thirteen degrees, eased, with a soft
    // light where the pointer is, and what is written on them lifts off the surface
    const tiltable = (c) => {
      if (c._tilt) return;
      c._tilt = true;
      c.classList.add("tilt");
      const s = { ax: 0, ay: 0, h: 0, bx: 0, by: 0, bh: 0, raf: 0, t: 0 };
      const step = (now) => {
        const dt = s.t ? clamp((now - s.t) / 1000, 0.001, 0.05) : 1 / 60;
        s.t = now;
        const k = 1 - Math.exp(-dt * 9);
        s.ax += (s.bx - s.ax) * k; s.ay += (s.by - s.ay) * k; s.h += (s.bh - s.h) * k;
        const a = Math.hypot(s.ax, s.ay);
        c.style.rotate = a > 0.02 ? `${(s.ax / a).toFixed(4)} ${(s.ay / a).toFixed(4)} 0 ${a.toFixed(3)}deg` : "";
        c.style.scale = s.h > 0.002 ? (1 + 0.035 * s.h).toFixed(4) : "";
        if (Math.abs(s.bx - s.ax) + Math.abs(s.by - s.ay) + Math.abs(s.bh - s.h) > 0.004) s.raf = requestAnimationFrame(step);
        else { s.raf = 0; s.t = 0; }
      };
      const go = () => { if (!s.raf) s.raf = requestAnimationFrame(step); };
      c.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse" || !deck()) return;              // (in the flow the cards belong to the scroll)
        const r = c.getBoundingClientRect(), px = clamp((e.clientX - r.left) / r.width), py = clamp((e.clientY - r.top) / r.height);
        s.bx = (0.5 - py) * 13; s.by = (px - 0.5) * 13; s.bh = 1;
        c.style.setProperty("--gx", (px * 100).toFixed(1) + "%"); c.style.setProperty("--gy", (py * 100).toFixed(1) + "%");
        c.classList.add("is-hot");
        go();
      });
      c.addEventListener("pointerleave", () => { s.bx = s.by = s.bh = 0; c.classList.remove("is-hot"); go(); });
    };
    tilts = (els) => els.forEach(tiltable);
    tilts($$(".card, .tcard, .frame, .slot"));
  }

  /* ---- a phone in the hand: the portrait turns as the phone is tilted, side to side and back and forth, and its plate
     and labels shift across it. It only listens: where a browser keeps the phone's motion behind a permission (an
     iPhone), nothing is asked for and the portrait simply stays still. However the phone is being held slowly becomes
     "straight", so the portrait answers a movement and then settles. ---- */
  if (!fine && !reduce && "DeviceOrientationEvent" in window && $(".hero__photo")) {
    const stage = panels[0], G = { bx: null, by: null, tx: 0, ty: 0, x: 0, y: 0, raf: 0, t: 0, et: 0, sx: "", sy: "" };
    const step = (now) => {
      const dt = G.t ? clamp((now - G.t) / 1000, 0.001, 0.05) : 1 / 60, k = 1 - Math.exp(-dt * 6);
      G.t = now;
      G.x += (G.tx - G.x) * k; G.y += (G.ty - G.y) * k;
      const sx = G.x.toFixed(3), sy = G.y.toFixed(3);
      if (sx !== G.sx) { G.sx = sx; stage.style.setProperty("--mx", sx); }
      if (sy !== G.sy) { G.sy = sy; stage.style.setProperty("--my", sy); }
      if (Math.abs(G.tx - G.x) + Math.abs(G.ty - G.y) > 0.003) G.raf = requestAnimationFrame(step);
      else { G.raf = 0; G.t = 0; }
    };
    addEventListener("deviceorientation", (e) => {
      if (e.gamma == null || e.beta == null) return;
      const upright = innerHeight >= innerWidth && !deck() && !down && scrollY < heroH;
      const now = performance.now(), dt = G.et ? clamp((now - G.et) / 1000, 0, 0.2) : 0, k = 1 - Math.exp(-dt / 2.4);
      G.et = now;
      if (G.bx === null) { G.bx = e.gamma; G.by = e.beta; }
      G.bx += (e.gamma - G.bx) * k; G.by += (e.beta - G.by) * k;
      G.tx = upright ? clamp((e.gamma - G.bx) / 14, -1, 1) : 0;
      G.ty = upright ? clamp((e.beta - G.by) / 14, -1, 1) : 0;
      if (!G.raf && Math.abs(G.tx - G.x) + Math.abs(G.ty - G.y) > 0.003) G.raf = requestAnimationFrame(step);
    }, { passive: true });
  }

  /* ---- chips: a segmented control, whose white pill slides to the choice ---- */
  const segment = (box) => {
    if (!box) return () => {};
    const pill = document.createElement("i");
    pill.className = "chips__pill"; pill.setAttribute("aria-hidden", "true");
    box.prepend(pill); box.classList.add("has-pill");
    const put = (now) => {
      const b = $('[aria-pressed="true"]', box);
      if (!b) return;
      if (now) pill.style.transition = "none";
      pill.style.setProperty("--x", b.offsetLeft + "px"); pill.style.setProperty("--w", b.offsetWidth + "px");
      if (now) requestAnimationFrame(() => requestAnimationFrame(() => (pill.style.transition = "")));
    };
    put(true);
    document.fonts?.ready.then(() => put(true));
    addEventListener("resize", () => put(true));
    return put;
  };

  /* ---- the laurel round the badge: two sprays of leaves ---- */
  const laurel = $(".laurel g");
  if (laurel) {
    let d = "";
    for (let i = 0; i < 9; i++) {                                     // from the bottom, up the left side; the right side mirrors it
      const th = 245 - i * 16.25, a = (th * Math.PI) / 180, lx = 75 + 52 * Math.cos(a), ly = 62 - 52 * Math.sin(a), rot = 180 - th - 24;
      for (const s of [1, -1]) { const X = (s === 1 ? lx : 150 - lx).toFixed(1); d += `<ellipse cx="${X}" cy="${ly.toFixed(1)}" rx="4" ry="9" transform="rotate(${(s * rot).toFixed(1)} ${X} ${ly.toFixed(1)})"/>`; }
    }
    laurel.innerHTML = d;
  }

  /* ---- classes: the weekly timetable, filtered by stage; a slot opens the contact page with that class filled in ---- */
  const tt = $("#tt");
  if (tt) {
    const SLOTS = [
      ["Mon", "15:30", "Grade 9", "7-9", "NCE Maths", 2], ["Mon", "17:30", "Grade 11", "10-11", "Add Maths", 1],
      ["Tue", "15:30", "Grade 7", "7-9", "Maths", 3], ["Tue", "17:30", "Grade 13", "12-13", "A Level Maths", 0],
      ["Wed", "15:30", "Grade 10", "10-11", "Maths", 2], ["Wed", "18:00", "Grade 11", "10-11", "Add Maths · online", 4],
      ["Thu", "15:30", "Grade 8", "7-9", "Maths", 1], ["Thu", "17:30", "Grade 12", "12-13", "A Level Maths", 3],
      ["Fri", "15:30", "Grade 10", "10-11", "Add Maths", 2], ["Fri", "17:30", "Grade 11", "10-11", "Maths", 0],
      ["Sat", "08:30", "Grade 13", "12-13", "A Level Maths", 1], ["Sat", "10:30", "Grade 9", "7-9", "NCE Maths", 4],
    ];
    const DAYS = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday" };
    tt.innerHTML = Object.keys(DAYS).map((d) => `<div class="tt__day rv"><h3>${DAYS[d]}</h3>${SLOTS.filter((s) => s[0] === d).map(([, time, grade, band, subject, left]) =>
      `<a class="slot" data-band="${band}" href="contact.html?class=${encodeURIComponent(`${grade} ${subject}, ${DAYS[d]} ${time}`)}"><b>${time}</b><span>${grade}</span><span>${subject}</span><em>${left ? left + (left === 1 ? " seat left" : " seats left") : "Waiting list"}</em></a>`).join("")}</div>`).join("");
    $$(".rv", tt).forEach((el, i) => { el.style.setProperty("--i", i); seen.observe(el); });
    addDrums($$(".slot", tt)); tilts($$(".slot", tt)); measure();
    panels.forEach((p) => { if (p._landed) landed(p); });
    const box = $("#ttChips"), chips = $$("button", box), slide = segment(box);
    chips.forEach((b) => b.addEventListener("click", () => {
      chips.forEach((c) => c.setAttribute("aria-pressed", c === b));
      slide();
      $$(".slot", tt).forEach((s) => s.classList.toggle("is-dim", b.dataset.band !== "all" && s.dataset.band !== b.dataset.band));
    }));
  }

  /* ---- notes: every chapter of every course, from the list the main site also uses (../assets/data/chapters.json, made by
     tools/notes.cjs). A course is chosen from the menu and its chapters fill the index beside it: one, two or three
     columns, by how many there are. A chapter opens in the reader, a sheet that rises over the page while the page
     sinks back. What the reader shows depends on what the chapter has. Kavish's own class notes are PDFs: they are
     drawn page by page, and the PDF reader is only fetched when one is opened. Written notes are set as a sheet of
     paper, in the page's own type. A chapter with both has a tab for each.
     The address remembers the chapter (notes.html#add-maths/10), so a chapter can be linked to, and Back closes the
     reader. ---- */
  const notes = $("#notes");
  function popRows() {                                               // the rows that are showing arrive one after another
    if (!notes) return;
    $$(".row", notes).forEach((r, k) => { r.classList.remove("is-pop"); r.style.setProperty("--k", k); void r.offsetWidth; r.classList.add("is-pop"); });
  }
  if (notes) {
    const UP = "../";                                                 // (the notes are shared with the main site, one folder up)
    const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    // the small notation the notes are written in: **bold**, x^{2}, a_{n}; the limits of an integral, written _{a}^{b}, are stacked
    const md = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/_\{([^}]*)\}\^\{([^}]*)\}/g, '<span class="lim"><sup>$2</sup><sub>$1</sub></span>').replace(/\^\{([^}]*)\}/g, "<sup>$1</sup>").replace(/_\{([^}]*)\}/g, "<sub>$1</sub>");
    const two = (v) => String(v).padStart(2, "0");
    const menu = $("#noteCourses"), total = $("#noteCount"), named = $("#noteCourse");
    const chaptersOf = (c) => c.parts.flatMap((p) => p.ch), coded = (c) => (c.code && c.code !== "NCE" ? c.code : "");
    let stages = [], courses = [], course = null, reading = false;

    // ---- the index
    const place = (now) => {                                           // the white pill sits behind the course that is showing
      const b = $('[aria-pressed="true"]', menu), pill = $(".lib__pill", menu);
      if (!b || !pill) return;
      if (now) pill.style.transition = "none";
      pill.style.setProperty("--x", b.offsetLeft + "px"); pill.style.setProperty("--y", b.offsetTop + "px");
      pill.style.setProperty("--w", b.offsetWidth + "px"); pill.style.setProperty("--h", b.offsetHeight + "px");
      if (now) requestAnimationFrame(() => requestAnimationFrame(() => (pill.style.transition = "")));
      if (menu.scrollWidth > menu.clientWidth + 2) menu.scrollTo({ left: b.offsetLeft - (menu.clientWidth - b.offsetWidth) / 2, behavior: now || reduce ? "auto" : "smooth" });   // (on a phone the courses are a strip: the one showing is brought to its middle)
    };
    const draw = (animate) => {
      const all = chaptersOf(course), cols = all.length > 20 ? 3 : all.length > 9 ? 2 : 1;
      notes.className = "rows rows--grid rows--c" + cols;
      notes.style.setProperty("--per", Math.ceil(all.length / cols));
      notes.innerHTML = all.map((ch) => {
        const own = ch.kind === "real";
        return `<a class="row${own ? " row--own" : ""}" href="#${course.id}/${ch.n}" data-n="${ch.n}"><span class="row__n">${two(ch.n)}</span><span class="row__t">${esc(ch.t)}</span>`
          + `<span class="row__d">${own ? `Kavish’s class notes${ch.f.length > 1 ? " · " + ch.f.length : ""}` : esc(ch.s.join(" · "))}</span><span class="row__go">→</span></a>`;
      }).join("");
      if (total) total.textContent = all.length;
      if (named) { named.textContent = course.name; named.closest("h2")?.setAttribute("aria-label", `${all.length} chapters in ${course.name}.`); }
      for (let i = drums.length - 1; i >= 0; i--) if (!drums[i].el.isConnected) drums.splice(i, 1);   // (the rows of the course before are gone)
      addDrums($$(".row", notes)); measure();
      if (animate || notes._in) popRows();
      if (!raf) render(stepper && deck() ? x : scrollY);
    };
    const pick = (c, animate = true) => {
      if (!c || c === course) return;
      course = c;
      try { sessionStorage.setItem("pure-course", c.id); } catch {}
      $$("button", menu).forEach((b) => b.setAttribute("aria-pressed", b.dataset.co === c.id));
      place(); draw(animate);
    };
    menu?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-co]");
      if (!b) return;
      pick(courses.find((c) => c.id === b.dataset.co));
    });
    addEventListener("resize", () => place(true));
    document.fonts?.ready.then(() => place(true));

    // ---- the reader
    const rd = document.createElement("div");
    rd.className = "rd"; rd.hidden = true;
    rd.setAttribute("role", "dialog"); rd.setAttribute("aria-modal", "true"); rd.setAttribute("aria-labelledby", "rdT");
    rd.innerHTML = `<div class="rd__dim" data-close></div><div class="rd__sheet">`
      + `<header class="rd__top"><div class="rd__id"><small id="rdS"></small><h2 id="rdT"></h2></div><div class="chips rd__tabs" role="group" aria-label="What to read" hidden></div>`
      + `<div class="rd__acts"><button type="button" class="rd__b" data-zoom="-1" aria-label="Smaller pages" hidden>−</button><button type="button" class="rd__b" data-zoom="1" aria-label="Larger pages" hidden>+</button>`
      + `<span class="rd__b rd__b--w" data-gap hidden aria-hidden="true">PDF <i>↓</i></span><button type="button" class="rd__b" data-close aria-label="Close the notes">✕</button></div></header>`
      + `<div class="rd__body" tabindex="0"></div><span class="rd__pg" aria-hidden="true"></span></div>`;
    document.body.append(rd);
    const sheetEl = $(".rd__sheet", rd), dim = $(".rd__dim", rd), body = $(".rd__body", rd), tabs = $(".rd__tabs", rd), pg = $(".rd__pg", rd), gap = $("[data-gap]", rd), zooms = $$("[data-zoom]", rd);
    // the way to keep a PDF: a link that takes its place in the bar only while a PDF is showing (until then a blank of the
    // same size stands there, so the tabs never shift, and the page never holds a link that leads nowhere)
    const dl = Object.assign(document.createElement("a"), { className: "rd__b rd__b--w", innerHTML: "PDF <i>↓</i>" });
    const slide = segment(tabs);
    const texts = {};                                                  // the written notes, a course at a time, fetched when first wanted
    const textOf = (c) => (texts[c.id] ||= fetch(`${UP}assets/data/notes/${c.id}.json`).then((r) => { if (!r.ok) throw 0; return r.json(); }).catch((e) => { delete texts[c.id]; throw e; }));
    let chap = null, items = [], job = 0, pdf = null, io = null, zoom = 1, ratios = [], lib = null, backTo = null;
    const MAXPX = 12e6;                                               // (phones refuse very large canvases)
    const loadLib = () => (lib ||= new Promise((ok, no) => {
      if (window.pdfjsLib) return ok(window.pdfjsLib);
      const s = document.createElement("script");
      s.src = UP + "assets/vendor/pdf/pdf.min.js";
      s.onload = () => { const L = window.pdfjsLib; if (!L) return no(); L.GlobalWorkerOptions.workerSrc = UP + "assets/vendor/pdf/pdf.worker.min.js"; ok(L); };
      s.onerror = () => { lib = null; s.remove(); no(); };
      document.head.append(s);
    }));
    const stopPdf = () => { io?.disconnect(); io = null; pdf?.destroy(); pdf = null; pg.textContent = ""; };

    // the foot of every chapter: the one before, a question for Kavish, the one after
    const around = () => {
      const all = chaptersOf(course), i = all.indexOf(chap), to = (ch, cls, lab) => (ch ? `<a class="rd__to${cls}" href="#${course.id}/${ch.n}" data-go="${ch.n}"><small>${lab}</small><b>${esc(ch.t)}</b></a>` : "<span></span>");
      return `<nav class="rd__nav" aria-label="More chapters">${to(all[i - 1], "", `← Chapter ${two(chap.n - 1)}`)}`
        + `<a class="btn btn--line" target="_blank" rel="noopener" href="${wa(`Hello, I have a question about ${course.name}${coded(course) ? " " + coded(course) : ""}, chapter ${chap.n}: ${chap.t}.`)}">Ask Kavish <i>↗</i></a>`
        + `${to(all[i + 1], " rd__to--next", `Chapter ${two(chap.n + 1)} →`)}</nav>`;
    };
    // written notes, set as a sheet of paper
    const paper = (n) => {
      let k = 0;
      const sec = (h, inner) => `<section class="paper__sec"><h4><b>${two(++k)}</b><span>${h}</span></h4>${inner}</section>`;
      return `<article class="paper"><header class="paper__top"><small>Kavish Maths · ${esc(course.board)}${coded(course) ? ` (${coded(course)})` : ""}</small><span class="paper__tag">Sample notes</span>`
        + `<p class="paper__n">Chapter ${two(chap.n)}</p><h3>${esc(chap.t)}</h3>${n.summary ? `<p class="paper__sum">${md(n.summary)}</p>` : ""}</header>`
        + (n.sections || []).map((s) => sec(md(s.h), `<ul>${(s.body || []).map((b) => `<li>${md(b)}</li>`).join("")}</ul>${s.formulas?.length ? `<div class="paper__f">${s.formulas.map((f) => `<div>${md(f)}</div>`).join("")}</div>` : ""}`)).join("")
        + (n.examples?.length ? sec("Worked examples", n.examples.map((e, i) => `<div class="paper__ex"><p class="paper__q"><b>Example ${i + 1}</b>${md(e.q)}</p><ol>${(e.steps || []).map((s) => `<li>${md(s)}</li>`).join("")}</ol><p class="paper__a"><b>Answer</b>${md(e.answer)}</p></div>`).join("")) : "")
        + (n.practice?.length ? sec("Practice", `<ol class="paper__pr">${n.practice.map((p) => `<li>${md(p.q)}</li>`).join("")}</ol><details class="paper__ans"><summary>Answers</summary><ol>${n.practice.map((p) => `<li>${md(p.a)}</li>`).join("")}</ol></details>`) : "")
        + (n.tip ? `<p class="paper__tip"><b>Exam tip</b>${md(n.tip)}</p>` : "")
        + `<footer class="paper__end">Sample notes, written for this website. Kavish’s own notes for this chapter will take their place.</footer></article>`;
    };
    // a PDF, drawn page by page as each page comes near
    const lay = () => {
      const pad = parseFloat(getComputedStyle(body).paddingLeft) || 0, rem = parseFloat(getComputedStyle(root).fontSize) || 10;
      const w = Math.round(Math.max(160, Math.min(body.clientWidth - 2 * pad, 92 * rem)) * zoom);
      $$(".pg", body).forEach((el, i) => { el.style.width = w + "px"; el.style.height = Math.round(w * ratios[i]) + "px"; el.dataset.w = w; if (io) { io.unobserve(el); io.observe(el); } });
    };
    const drawPg = (el) => {
      const w = +el.dataset.w, my = job;
      if (+el.dataset.r === w || !pdf) return;
      el.dataset.r = w;
      pdf.getPage(+el.dataset.n + 1).then((page) => {
        if (my !== job) return;
        const v1 = page.getViewport({ scale: 1 });
        let s = (w / v1.width) * Math.min(devicePixelRatio || 1, 2);
        if (v1.width * v1.height * s * s > MAXPX) s = Math.sqrt(MAXPX / (v1.width * v1.height));
        const vp = page.getViewport({ scale: s }), c = document.createElement("canvas");
        c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
        return page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise.then(() => {
          if (my !== job || +el.dataset.r !== w) return;
          const old = $("canvas", el);
          if (old) old.replaceWith(c); else el.append(c);
        });
      }).catch(() => { el.dataset.r = ""; });
    };
    const countPg = () => {
      if (!pdf) return;
      const ps = $$(".pg", body), mid = body.scrollTop + body.clientHeight / 3;
      let i = 0;
      while (i < ps.length - 1 && ps[i + 1].offsetTop <= mid) i++;
      pg.textContent = `${i + 1} / ${ps.length}`;
    };
    const setZoom = (v) => {
      v = clamp(v, 0.6, 3);
      if (!pdf || v === zoom) return;
      const y = body.scrollTop / Math.max(1, body.scrollHeight), xr = body.scrollLeft / Math.max(1, body.scrollWidth);
      zoom = v; lay();
      body.scrollTop = y * body.scrollHeight; body.scrollLeft = xr * body.scrollWidth;
    };
    const lost = (it) => {                                             // (the notes could not be fetched, or the PDF reader could not start)
      body.innerHTML = `<div class="rd__msg"><p>These notes couldn’t open here.</p>${it.u ? `<a class="btn btn--white" href="${esc(it.u)}" target="_blank" rel="noopener">Open the PDF <i>↗</i></a>` : `<a class="btn btn--white" target="_blank" rel="noopener" href="${wa(`Hello, could I get the notes for ${course.name}: ${chap.t}?`)}">Ask for them on WhatsApp <i>↗</i></a>`}</div>`;
    };
    const show = (i) => {
      const it = items[i], my = ++job, isPdf = it.kind === "pdf";
      stopPdf(); zoom = 1;
      $$("button", tabs).forEach((b, k) => b.setAttribute("aria-pressed", k === i));
      slide();
      zooms.forEach((b) => (b.hidden = !isPdf));
      if (isPdf ? gap.isConnected : dl.isConnected) (isPdf ? gap : dl).replaceWith(isPdf ? dl : gap);
      if (isPdf) { dl.href = it.u; dl.setAttribute("download", `${chap.t}${it.t ? " - " + it.t : ""}`.replace(/[\\/:*?"<>|]/g, "") + ".pdf"); }
      body.scrollTop = body.scrollLeft = 0;
      body.innerHTML = `<div class="rd__msg"><i class="rd__spin"></i><p>Opening the notes…</p></div>`;
      if (!isPdf) return void textOf(course).then((t) => { if (my !== job) return; if (!t[chap.n]) throw 0; body.innerHTML = paper(t[chap.n]) + around(); }).catch(() => { if (my === job) lost(it); });
      const file = fetch(it.u).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); });
      Promise.all([loadLib(), file]).then(([L, buf]) => {
        if (my !== job) return;
        return L.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise.then((doc) => {
          if (my !== job) return void doc.destroy();
          pdf = doc;
          return Promise.all(Array.from({ length: doc.numPages }, (_, k) => doc.getPage(k + 1).then((p) => { const v = p.getViewport({ scale: 1 }); return v.height / v.width; }))).then((r) => {
            if (my !== job) return;
            ratios = r;
            body.innerHTML = `<div class="rd__pages">${r.map((_, k) => `<div class="pg" data-n="${k}" role="img" aria-label="Page ${k + 1} of ${r.length}"></div>`).join("")}</div>` + around();
            io = new IntersectionObserver((es) => es.forEach((en) => en.isIntersecting && drawPg(en.target)), { root: body, rootMargin: "900px 0px" });
            lay(); countPg();
          });
        });
      }).catch(() => { if (my === job) lost(it); });
    };
    const still = () => [main, nav, $(".dots")].filter(Boolean);       // (what lies under the reader and is not to be reached while it is open)
    const openCh = (ch, push) => {
      chap = ch;
      // Kavish's own notes come first; written notes follow (or stand alone); failing both, the chapter's sample PDF
      items = [...(ch.kind === "real" || !ch.w ? ch.f.map((f) => ({ kind: "pdf", u: UP + f.u, t: f.t })) : []), ...(ch.w ? [{ kind: "text" }] : [])];
      $("#rdS", rd).textContent = `(${two(ch.n)}) — ${course.name}${coded(course) ? " " + coded(course) : ""}`;
      $("#rdT", rd).textContent = ch.t;
      $$("button", tabs).forEach((b) => b.remove());
      tabs.hidden = items.length < 2;
      rd.classList.toggle("rd--mixed", ch.kind === "real" && !!ch.w);
      if (items.length > 1) tabs.insertAdjacentHTML("beforeend", items.map((it, i) => `<button type="button" aria-pressed="false" data-it="${i}" title="${esc(it.t || "")}">${esc(it.kind === "text" ? "Summary sheet" : (it.t || `Notes ${i + 1}`).split(":")[0])}</button>`).join(""));
      if (push) history.pushState({ rd: 1 }, "", `#${course.id}/${ch.n}`);
      if (!reading) {                                                 // (also when it is still on its way down from the last chapter: it turns round)
        backTo = document.activeElement;
        rd.getAnimations({ subtree: true }).forEach((an) => an.cancel());
        rd.hidden = false; reading = true; root.classList.add("reading");
        still().forEach((el) => (el.inert = true));
        if (!reduce) {
          sheetEl.animate([{ transform: "translate3d(0,100%,0)" }, { transform: "none" }], { duration: 760, easing: EASE });
          dim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 520, easing: "ease-out" });
          if (main) { main.getAnimations().forEach((an) => an.cancel()); main.style.transformOrigin = viewOrigin(); main.animate([{ transform: "none" }, { transform: "scale(0.95)" }], { duration: 760, easing: EASE, fill: "forwards" }); }
        }
        body.focus({ preventScroll: true });
      }
      show(0);
      slide(true);
    };
    const shut = (popped) => {
      if (rd.hidden || !reading) return;
      job++; stopPdf();
      reading = false; root.classList.remove("reading");
      still().forEach((el) => (el.inert = false));
      const gone = () => { if (reading) return; rd.hidden = true; body.innerHTML = ""; };
      if (reduce) gone();
      else {
        sheetEl.animate([{ transform: "none" }, { transform: "translate3d(0,100%,0)" }], { duration: 520, easing: "cubic-bezier(0.5, 0, 0.2, 1)", fill: "forwards" }).finished.then(gone).catch(() => {});
        dim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, easing: "ease-in", fill: "forwards" });
        if (main) { main.getAnimations().forEach((an) => an.cancel()); main.animate([{ transform: "scale(0.95)" }, { transform: "none" }], { duration: 640, easing: EASE }).finished.then(() => (main.style.transformOrigin = "")).catch(() => {}); }
      }
      backTo?.focus?.({ preventScroll: true });
      if (!popped) { if (history.state?.rd) history.back(); else history.replaceState(history.state, "", location.pathname + location.search); }
    };
    const fromHash = () => {
      const m = /^#([\w-]+)\/(\d+)$/.exec(location.hash), c = m && courses.find((v) => v.id === m[1]), ch = c && chaptersOf(c).find((v) => v.n === +m[2]);
      return ch ? [c, ch] : null;
    };
    notes.addEventListener("click", (e) => {
      const a = e.target.closest("a.row");
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const ch = chaptersOf(course).find((v) => v.n === +a.dataset.n);
      if (ch) openCh(ch, true);
    });
    rd.addEventListener("click", (e) => {
      if (e.target.closest("[data-close]")) return shut();
      const zb = e.target.closest("[data-zoom]"), tab = e.target.closest("[data-it]"), go = e.target.closest("[data-go]");
      if (zb) return setZoom(zoom * (+zb.dataset.zoom > 0 ? 1.25 : 0.8));
      if (tab) return show(+tab.dataset.it);
      if (go && !(e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) {   // the chapter before or after: the reader stays up, and Back still closes it
        e.preventDefault();
        const ch = chaptersOf(course).find((v) => v.n === +go.dataset.go);
        if (ch) { history.replaceState(history.state, "", `#${course.id}/${ch.n}`); openCh(ch, false); }
      }
    });
    body.addEventListener("scroll", countPg, { passive: true });
    addEventListener("resize", () => { if (reading && pdf) lay(); });
    addEventListener("popstate", () => { const to = fromHash(); if (to) { pick(to[0], false); openCh(to[1], false); } else shut(true); });
    // While the reader is up the page underneath stays where it is: the wheel only moves the reader (and never carries on
    // into the page when the reader reaches its end), and the keys that step through the sections are the reader's.
    addEventListener("wheel", (e) => {
      if (!reading) return;
      e.stopPropagation();
      if (e.ctrlKey) return;
      const b = e.target.closest?.(".rd__body"), dy = e.deltaY, across = Math.abs(e.deltaX) > Math.abs(dy);
      if (!b || (!across && (dy < 0 ? b.scrollTop <= 0 : b.scrollTop + b.clientHeight >= b.scrollHeight - 1))) e.preventDefault();
    }, { passive: false, capture: true });
    addEventListener("keydown", (e) => {
      if (!reading) return;
      e.stopPropagation();
      if (e.key === "Escape") { e.preventDefault(); shut(); }
    }, true);

    // ---- the list itself
    const lead = (fn) => (root.classList.contains("veiled") ? setTimeout(() => lead(fn), 150) : fn());   // (a chapter asked for in the address opens once the page has arrived)
    fetch(UP + "assets/data/chapters.json", { cache: "no-cache" }).then((r) => { if (!r.ok) throw 0; return r.json(); }).then((data) => {
      stages = data; courses = stages.flatMap((s) => s.courses);
      let saved = null;
      try { saved = sessionStorage.getItem("pure-course"); } catch {}
      const asked = fromHash();
      course = (asked && asked[0]) || courses.find((c) => c.id === saved) || courses.find((c) => c.id === "add-maths") || courses[0];
      if (menu) menu.innerHTML = `<i class="lib__pill" aria-hidden="true"></i>` + stages.map((st) => `<small>${esc(st.label)} · ${esc(st.exam.split(" / ")[0])}</small>` + st.courses.map((c) =>
        `<button type="button" aria-pressed="${c === course}" data-co="${c.id}"><span>${esc(c.name)}${coded(c) ? ` <em>${esc(coded(c))}</em>` : ""}</span><i>${chaptersOf(c).length}</i></button>`).join("")).join("");
      place(true);
      draw(false);
      const all = $("#noteAll"), nc = $("#noteCourseCount");
      if (all) all.textContent = courses.reduce((n, c) => n + chaptersOf(c).length, 0);
      if (nc) nc.textContent = courses.length;
      if (asked) lead(() => openCh(asked[1], false));
    }).catch(() => {
      notes.className = "rows";
      notes.innerHTML = `<a class="row" target="_blank" rel="noopener" href="${wa("Hello, could I get the chapter notes?")}"><span class="row__n">—</span><span class="row__t">The chapters couldn’t load.</span><span class="row__d">Ask for the notes on WhatsApp instead.</span><span class="row__go">↗</span></a>`;
    });
  }

  /* ---- contact: the form writes the WhatsApp message ---- */
  const form = $("#book");
  if (form) {
    const asked = new URLSearchParams(location.search).get("class");
    if (asked) form.elements.message.value = `I'd like to try this class: ${asked}.`;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = form.elements;
      const text = [`Hello, I'd like to book a free trial lesson.`, `Name: ${f.name.value.trim()}`, `Grade: ${f.grade.value}`, `Format: ${f.format.value}`, f.message.value.trim() && `Note: ${f.message.value.trim()}`].filter(Boolean).join("\n");
      window.open(wa(text), "_blank", "noopener");
    });
  }
})();
