/* ==================================================================
   Kavish Maths — "Pure" edition. One script for all five pages, no
   libraries. In order: set-up, the tabs, the veil (the loading screen
   and the change from page to page), the load animation, the stack of
   sections with its smooth scrolling (and, on phones, the depth that
   follows the scroll), what arrives on scroll, the pointer, a phone's
   tilt, and each page's own parts.
   Everything that moves is eased by time (not by frame), so it runs
   at the same pace at 60, 120 or 144 frames a second.
================================================================== */
(() => {
  window.__pure = true;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const deckMQ = matchMedia("(min-width: 1024px) and (min-height: 540px) and (min-aspect-ratio: 1/1)");   // (the same test as the stylesheet's deck)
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
     Small things (cards, letters, the counter) always turn: they cost next to nothing.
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
  ["img/chalk.jpg", "img/board.jpg", "img/feed.jpg", "img/student.jpg"].forEach((src) => { const im = new Image(); im.src = src; im.decode?.().catch(() => {}); });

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
     loading screen (a first visit or a reload) or a change of page (another page of this site sent us here).
     Leaving: the sheet rises over the page while the page sinks back, and only then does the browser go. The next page
     opens with the sheet already down, so the change itself happens between two identical black frames, with the tabs
     in the same place on both. Arriving: the page's name passes across the sheet, and the sheet lifts as the page comes
     forward. ---- */
  const veil = reduce ? null : $(".veil"), main = $("main");
  const sheet = veil && $(".veil__sheet", veil), veilIn = veil && $(".veil__in", veil);
  const edge = (k) => { const c = document.createElement("i"); c.className = "veil__cap veil__cap--" + k; sheet.append(c); return c; };
  const capA = veil && edge("a"), capB = veil && edge("b");            // the bulging edges: A leads the sheet up, B trails it away
  let cloaked = !!veil && root.classList.contains("veiled");          // the sheet is behind the tabs (they are dark, and so is a phone's browser bar)
  let down = cloaked, leaving = false, parting = false, turn = 0, uncloak = () => {}, intro = () => {};   // (turn: counts the sheet's moves, so a timer left over from one never acts on the next)
  const setHalf = () => {                                            // where the screen's middle is, in whole pixels (the loading screen is cut there)
    const full = veil.clientHeight || innerHeight, half = Math.round(full / 2);
    veil.style.setProperty("--full", full + "px"); veil.style.setProperty("--half", half + "px");
    return half;
  };
  const unsplit = () => {                                            // puts the veil back in one piece
    $$(".vsplit, .vcut", veil).forEach((el) => el.remove());
    sheet.style.visibility = veilIn.style.visibility = "";
    parting = false;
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

  // The loading screen opens instead of lifting: it parts along the line drawn across its middle. The top half goes up and
  // the bottom half goes down, each a sheet with its own bulging edge, and each carries its half of what was on the
  // screen (the counter is copied into two windows, one showing its upper half and one its lower).
  const part = () => {
    const live = veilIn.firstElementChild;
    if (!down || !live) return lift();
    down = false; parting = true;
    const D = 980, wide = deckMQ.matches, mine = ++turn, half = setHalf();
    const far = Math.round((half + innerHeight * 0.06) * 1.56);       // far enough to carry a half, its overshoot and its edge off the screen
    const make = (cls, to = veil) => { const el = document.createElement("i"); el.className = cls; to.append(el); return el; };
    const top = make("vsplit vsplit--a"), bottom = make("vsplit vsplit--b");
    const caps = [make("veil__cap veil__cap--b", top), make("veil__cap veil__cap--a", bottom)];
    const cuts = ["a", "b"].map((k) => { const cut = make("vcut vcut--" + k); make("vcut__in", cut).append(live.cloneNode(true)); return cut; });
    sheet.style.visibility = veilIn.style.visibility = "hidden";      // (the same frame: the two halves take the single sheet's place)
    const go = (el, y) => el.animate([{ transform: "translate3d(0,0,0)" }, { transform: `translate3d(0,${y}px,0)` }], { duration: D, easing: INOUT, fill: "forwards" });
    caps.forEach((c) => c.animate([{ transform: "scaleY(0)" }, { transform: "scaleY(1)", offset: 0.5 }, { transform: "scaleY(0.8)" }], { duration: D, easing: "ease-in-out", fill: "forwards" }));
    go(cuts[0], -far); go(cuts[1], far); go(bottom, far);
    const away = go(top, -far);
    if (main) {
      main.getAnimations().forEach((a) => a.cancel());
      main.style.transformOrigin = viewOrigin();
      main.animate([{ transform: pose(0, 0.82, 0) }, { transform: pose(0, 1, 0) }], { duration: 1500, easing: EASE }).finished.then(() => (main.style.transformOrigin = "")).catch(() => {});
    }
    setTimeout(() => { if (mine === turn) uncloak(); }, D * 0.36);
    away.finished.then(() => {
      if (mine !== turn) return;
      root.classList.remove("veiled", "cloak", "arriving", "loading");
      veil.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      unsplit();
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
    if (parting) { veil.getAnimations({ subtree: true }).forEach((a) => a.cancel()); unsplit(); root.classList.remove("veiled", "cloak", "arriving", "loading"); }   // (a tab pressed while the loading screen is still parting: the halves are simply gone)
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
      unsplit();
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

  // a first visit: the counter runs to 100 as the typeface, the first picture and the rest of the page arrive
  const loader = async () => {
    let goal = 12, tags = [];
    const here = [false, false, false];                               // what has arrived: the typeface, the first picture, the whole page
    const got = (k, by) => { here[k] = true; goal = Math.min(100, goal + by); tags[k]?.classList.add("is-ok"); };
    (document.fonts?.ready ?? Promise.resolve()).then(() => got(0, 30));
    const pic = $(".hero__photo, .phero__img");
    (pic?.decode ? pic.decode().catch(() => {}) : Promise.resolve()).then(() => got(1, 30));
    if (document.readyState === "complete") got(2, 28); else addEventListener("load", () => got(2, 28), { once: true });
    setTimeout(() => (goal = 100), 4200);                             // (whatever is still on its way, the page opens)
    await Promise.race([document.fonts?.load?.('640 20px "Archivo"') ?? null, wait(700)]).catch(() => {});
    setHalf();
    const box = document.createElement("div");
    box.className = "vload";
    const faces = Array.from({ length: 10 }, (_, d) => `<i style="--n:${d}">${d}</i>`).join("");
    box.innerHTML = `<i class="vload__line"><i></i></i><div class="vload__n"><div class="vload__reel">${`<span class="odo">${faces}</span>`.repeat(3)}</div></div>`
      + `<span class="vload__tag vload__tag--tl"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 21 12 3l4.2 7.6L10.4 21z"/><path d="M13.6 21l3.9-7 3.9 7z" opacity=".6"/></svg>Kavish Maths</span>`
      + `<span class="vload__tag vload__tag--tr">Pure (’27)<br>Grades 7–13</span>`
      + `<ol class="vload__tag vload__tag--bl"><li>Typeface</li><li>${pic?.matches(".hero__photo") ? "Portrait" : "Pictures"}</li><li>Page</li></ol>`
      + `<span class="vload__tag vload__tag--br">(Loading)</span>`;
    veilIn.replaceChildren(box);
    const reel = $(".vload__reel", box), reels = $$(".odo", box).reverse(), line = $(".vload__line i", box), status = $(".vload__tag--br", box);   // reels[0] counts the units
    tags = $$(".vload__tag--bl li", box);
    here.forEach((ok, k) => ok && tags[k].classList.add("is-ok"));
    box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out", fill: "backwards" });
    // Each drum turns a tenth of a turn per digit. The tens turn the way an odometer's do: only while the count passes
    // from one ten to the next. The units would have to spin too fast to follow, so while the count runs they simply
    // roll at a steady pace (and settle on the true digit if the count has to wait for something). The last stretch,
    // from the eighties on, is played out in full: from there every drum is read off the units drum itself, which rolls
    // on through the nineties and slows to a stop on 0, the tens and the hundreds rolling over with it: ...098, 099, 100.
    // All the while the counter is seen from further round to one side and further off the less of the page has
    // arrived: it swings to face the screen and comes up close as the count runs out.
    const carry = (xv, w) => { const b = Math.floor(xv), u = clamp((xv - b - (1 - w)) / w); return b + u * u * (3 - 2 * u); };
    await new Promise((done) => {
      let val = 0, units = 0, last = 0, end = -1;                     // end: the angle at which the units will stop
      const step = (now) => {
        const dt = last ? clamp((now - last) / 1000, 0.001, 0.05) : 1 / 60;
        last = now;
        const need = goal - val, was = val;
        val = Math.min(goal, val + Math.min(need, Math.min(120, Math.max(need * 3.6, 14)) * dt));
        let tens = carry(val / 10, 0.1), hundreds = 0;
        const turned = units % 360;
        if (end < 0 && goal >= 100 && val >= 86 && turned < 320) end = units - turned + 360 * (10 - Math.floor(val / 10));   // (the turn it is on ends the eighties; one more ends the nineties)
        if (end >= 0) {
          const r = end - units;
          units += Math.min(r, clamp(r * 4.4, 85, 620) * dt);
          const shown = 100 - (end - units) / 36;                      // the number the units drum is on
          tens = carry(shown / 10, 0.1); hundreds = carry(shown / 100, 0.01);
        } else if ((val - was) / dt > 6) units += 620 * dt;            // counting
        else { const r = (((Math.floor(val) % 10) * 36 - units) % 360 + 360) % 360; units += Math.min(r, Math.max(r * 7, 70) * dt); }   // waiting
        reels[0].style.transform = `translateZ(-1.54em) rotateX(${units.toFixed(2)}deg)`;
        reels[1].style.transform = `translateZ(-1.54em) rotateX(${(tens * 36).toFixed(2)}deg)`;
        reels[2].style.transform = `translateZ(-1.54em) rotateX(${(hundreds * 36).toFixed(2)}deg)`;
        line.style.transform = `scaleX(${(val / 100).toFixed(4)})`;
        const near = 1 - Math.pow(1 - val / 100, 2.2);                 // how far the counter has come round, and come up
        reel.style.transform = flat ? `scale(${(0.8 + 0.2 * near).toFixed(4)})` : `rotateY(${(-30 * (1 - near)).toFixed(2)}deg) rotateX(${(7 * (1 - near)).toFixed(2)}deg) scale(${(0.66 + 0.34 * near).toFixed(4)})`;
        if (end >= 0 && end - units < 0.3) return done();
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    // 100: the counter kicks forward and settles, the line across the screen flares, and the screen is ready to part
    status.textContent = "(Ready)";
    reel.style.transform = "";
    $(".vload__n", box).animate([{ transform: "scale(1)" }, { transform: "scale(1.085)", offset: 0.3 }, { transform: "scale(1)" }], { duration: 380, easing: "cubic-bezier(0.3, 0, 0.2, 1)" });
    $(".vload__line", box).animate([{ transform: "scaleY(1)", opacity: 1 }, { transform: "scaleY(5)", opacity: 1, offset: 0.35 }, { transform: "scaleY(1)", opacity: 0 }], { duration: 300, easing: "ease-out", fill: "forwards" });   // (it burns out: the two halves' own edges take over from it)
    await wait(250);
  };

  /* ---- load: the title's letters stand up into their lines, the photo comes forward out of the depth, and everything else follows ---- */
  intro = (t = 60) => {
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
      $(".hero__photo")?.animate(flat ? [{ opacity: 0, transform: "scale(1.12)" }, { opacity: 1, transform: "none" }] : [{ opacity: 0, transform: "perspective(140rem) translate3d(0,5rem,-26rem) rotateY(-18deg)" }, { opacity: 1, transform: "perspective(140rem) translate3d(0,0,0) rotateY(0deg)" }], { duration: 2200, delay: t, easing: EASE, fill: "backwards" });
      $(".phero__img")?.animate([{ opacity: 0, transform: "scale(1.1)" }, { opacity: 0.16, transform: "none" }], { duration: 2200, delay: t, easing: EASE, fill: "backwards" });
      $$(arriving ? ".hdate, .hcta" : ".nav, .hdate, .hcta").forEach((el, i) => el.animate([{ opacity: 0, transform: "translateY(-1.2rem)" }, { opacity: 1, transform: "none" }], { duration: 1100, delay: t + 200 + i * 80, easing: EASE, fill: "backwards" }));
      $$("[data-rise]").forEach((el, i) => el.animate([{ opacity: 0, transform: el.matches(".plate, .true") ? "translateY(2.6rem) scale(0.96)" : "perspective(100rem) translateY(3.6rem) rotateX(32deg) scale(0.94)" }, { opacity: 1, transform: "none" }], { duration: 1500, delay: t + 420 + i * 60, easing: EASE, fill: "backwards" }));   // (glass only rises: glass that turns has to be re-blurred on every frame)
      $(".out__line i")?.animate([{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 1600, delay: t + 1000, easing: EASE, fill: "backwards" });
      $$(".bar .art > *").forEach((el, i) => el.animate([{ opacity: 0, transform: "translateY(1.2rem)" }, { opacity: 1, transform: "none" }], { duration: 1100, delay: t + 700 + i * 90, easing: EASE, fill: "backwards" }));
    }
    root.classList.remove("intro", "loading");
    $$(".hero [data-count], .phero [data-count]").forEach((el) => setTimeout(() => count(el), reduce ? 0 : t + 500));
    setTimeout(() => { introDone = true; if (!raf) render(scrollY); }, reduce ? 0 : t + 2600);
  };
  // What opens the page: behind the veil, the loading counter or the page's name, then the lift with the load animation
  // timed to be seen as the sheet's edge passes; with no veil, the load animation alone (the title waits a moment for
  // its typeface, so its letters never jump).
  shown.then(async () => {
    if (!down) { await Promise.race([document.fonts?.ready, wait(500)]); return intro(); }
    const guard = setTimeout(() => { lift(); intro(); }, 8000);     // (whatever happens, the sheet lifts)
    try { await (arriving ? namePass() : loader()); } catch {}
    clearTimeout(guard);
    if (!down) return;
    if (arriving) lift(); else part();
    intro(320);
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

  /* ---- notes: every chapter, filtered by stage; a row asks for that chapter's notes on WhatsApp ---- */
  const notes = $("#notes");
  function popRows() {                                               // the rows that are showing arrive one after another
    if (!notes) return;
    $$(".row:not(.is-hid)", notes).forEach((r, k) => { r.classList.remove("is-pop"); r.style.setProperty("--k", k); void r.offsetWidth; r.classList.add("is-pop"); });
  }
  if (notes) {
    const COURSES = [
      ["7-9", "Grade 7", ["Integers and fractions", "Ratio and percentages", "Algebraic expressions", "Angles and triangles", "Area and perimeter"]],
      ["7-9", "Grade 8", ["Linear equations", "Indices", "Pythagoras' theorem", "Coordinates and graphs", "Data handling"]],
      ["7-9", "Grade 9 · NCE", ["Simultaneous equations", "Quadratic expressions", "Mensuration", "Trigonometry basics", "Probability"]],
      ["10-11", "O Level · 4024", ["Variation", "Functions", "Circle theorems", "Vectors", "Matrices", "Statistics"]],
      ["10-11", "Add Maths · 4037", ["Quadratics", "Logarithms", "Differentiation", "Integration", "Trigonometric identities", "Binomial theorem"]],
      ["12-13", "A Level · 9709", ["P1: Series", "P1: Circular measure", "P3: Complex numbers", "P3: Differential equations", "M1: Forces and equilibrium", "S1: The normal distribution"]],
    ];
    let k = 0;
    notes.innerHTML = COURSES.map(([band, course, chapters]) => chapters.map((c) =>
      `<a class="row" data-band="${band}" target="_blank" rel="noopener" href="${wa(`Hello, could I get the notes for ${course}: ${c}?`)}"><span class="row__n">${String(++k).padStart(2, "0")}</span><span class="row__t">${c}</span><span class="row__d">${course}</span><span class="row__go">↗</span></a>`).join("")).join("");
    const box = $("#noteChips"), chips = $$("button", box), slide = segment(box), total = $("#noteCount");
    const show = (band, animate) => {
      let shown = 0;
      $$(".row", notes).forEach((r) => { const hid = band !== "all" && r.dataset.band !== band; r.classList.toggle("is-hid", hid); if (!hid) shown++; });
      if (total) total.textContent = shown;
      if (animate) popRows();
    };
    chips.forEach((b) => b.addEventListener("click", () => { chips.forEach((c) => c.setAttribute("aria-pressed", c === b)); slide(); show(b.dataset.band, true); }));
    show("all", false);
    addDrums($$(".row", notes)); measure();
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
