// Browser tests for the Pure edition (pure/): npm run test:pure
// Runs the real pages in Edge or Chrome (headless): the title card, moving between pages, the notes and their reader,
// phone and desktop sizes. Set BROWSER=<path to chrome/edge> if neither is found.
//   node tools/test-pure.cjs 1 9 12     …or only the numbered parts you name
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright-core");

const ROOT = path.join(__dirname, "..");
const BROWSERS = [process.env.BROWSER, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/microsoft-edge"].filter(Boolean);
const exe = BROWSERS.find((p) => fs.existsSync(p));
if (!exe) { console.error("No Edge/Chrome found. Run with BROWSER=/path/to/chrome npm run test:pure"); process.exit(1); }

// tiny static server (same as GitHub Pages: plain files). It serves the whole site, because the notes live one folder up.
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".pdf": "application/pdf", ".jpg": "image/jpeg", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split("?")[0]).replace(/\/$/, "/index.html"));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});
let B = "", ORIGIN = "";                                              // (set once the server is up)
const fails = [], ONLY = process.argv.slice(2).map(Number);
const want = (n) => !ONLY.length || ONLY.includes(n);
const ok = (cond, msg) => { console.log((cond ? "  ok   " : "  FAIL ") + msg); if (!cond) fails.push(msg); };
const watch = (p, errs) => {
  p.on("pageerror", (e) => errs.push("pageerror: " + e.message));
  p.on("console", (m) => { if (m.type() === "error") errs.push("console: " + m.text()); });
  p.on("response", (r) => { if (r.status() >= 400) errs.push(r.status() + " " + r.url()); });
};
const veiled = (p) => p.evaluate(() => document.documentElement.classList.contains("veiled"));
const opened = async (p, max = 9000) => { const t0 = Date.now(); await p.waitForFunction(() => !document.documentElement.classList.contains("veiled"), null, { timeout: max }); return Date.now() - t0; };
const state = (p) => p.evaluate(() => ({ cls: document.documentElement.className, vt: !!document.querySelector(".vt"), kids: document.querySelector(".veil__in")?.children.length ?? -1, sheet: document.querySelector(".veil__sheet")?.style.visibility || "", main: getComputedStyle(document.querySelector("main")).transform, nav: getComputedStyle(document.querySelector(".nav")).visibility }));

(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  ORIGIN = `http://127.0.0.1:${server.address().port}/`; B = ORIGIN + "pure/";
  const br = await chromium.launch({ executablePath: exe });
  const page = async (o = {}) => { const ctx = await br.newContext({ viewport: { width: o.w || 1440, height: o.h || 760 }, isMobile: !!o.mobile, hasTouch: !!o.mobile, deviceScaleFactor: o.dpr || 1, reducedMotion: o.reduce ? "reduce" : "no-preference" }); if (o.depth) await ctx.addInitScript((d) => { try { localStorage.setItem("pure-depth", d); } catch {} }, o.depth); const p = await ctx.newPage(); const errs = []; watch(p, errs); return { ctx, p, errs }; };

  if (want(1)) console.log("\n1. first visit, desktop");
  for (const depth of want(1) ? ["full", ""] : []) {
    const { ctx, p, errs } = await page({ depth });
    await p.goto(B + "index.html", { waitUntil: "commit" });
    await p.waitForFunction(() => !!document.querySelector(".vt canvas"), null, { timeout: 5000 });
    ok(await veiled(p), `[${depth || "auto"}] the title card is up`);
    const ms = await opened(p);
    ok(ms > 4300 && ms < 7500, `[${depth || "auto"}] it opens the page by itself (${ms} ms after it appeared)`);
    await p.waitForTimeout(300);
    const s = await state(p);
    ok(!s.vt && s.kids === 0 && !/veiled|cloak|loading|arriving/.test(s.cls) && s.sheet === "", `[${depth || "auto"}] nothing of it is left behind (${JSON.stringify(s)})`);
    await p.waitForTimeout(2600);
    const s2 = await state(p);
    ok(s2.main === "none" && s2.nav === "visible" && !/intro/.test(s2.cls), `[${depth || "auto"}] the page is at rest, tabs showing (${s2.main})`);
    ok(!errs.length, `[${depth || "auto"}] no errors` + (errs.length ? ": " + errs.join(" | ") : ""));
    await ctx.close();
  }

  if (want(2)) console.log("\n2. reduced motion");
  if (want(2)) { const { ctx, p, errs } = await page({ reduce: true });
    await p.goto(B + "index.html"); await p.waitForTimeout(400);
    const s = await state(p);
    ok(!/veiled/.test(s.cls) && !s.vt, "no title card at all");
    ok(await p.evaluate(() => getComputedStyle(document.querySelector(".hero__title")).opacity === "1"), "the page is simply there");
    ok(!errs.length, "no errors" + (errs.length ? ": " + errs.join(" | ") : "")); await ctx.close(); }

  if (want(3)) console.log("\n3. a click hurries it");
  if (want(3)) { const { ctx, p } = await page({ depth: "full" });
    await p.goto(B + "index.html", { waitUntil: "commit" });
    await p.waitForFunction(() => !!document.querySelector(".vt canvas"));
    await p.waitForTimeout(250); await p.mouse.click(700, 400);
    const ms = await opened(p);
    ok(ms < 1900, `opens sooner (${ms + 250} ms instead of about 5300)`); await ctx.close(); }

  if (want(4)) console.log("\n4. from tab to tab");
  if (want(4)) { const { ctx, p, errs } = await page({ depth: "full" });
    await p.goto(B + "index.html"); await opened(p); await p.waitForTimeout(1500);
    await p.click('.nav a[href="classes.html"]');
    await p.waitForURL("**/classes.html");
    const how = await p.evaluate(() => new Promise((r) => { const t0 = performance.now(); const look = () => { if (document.querySelector(".vname")) return r("name"); if (document.querySelector(".vt")) return r("title card"); if (performance.now() - t0 > 3000) return r("neither"); requestAnimationFrame(look); }; look(); }));
    ok(how === "name", `the next page arrives behind its name, not the title card (${how})`);
    await opened(p); await p.waitForTimeout(1800);
    const s = await state(p);
    ok(s.main === "none" && !/veiled/.test(s.cls), "and settles");
    await p.goBack(); await p.waitForTimeout(700);
    ok(!(await veiled(p)) && p.url().endsWith("index.html"), "Back shows the page at once");
    ok(!errs.length, "no errors" + (errs.length ? ": " + errs.join(" | ") : "")); await ctx.close(); }

  if (want(5)) console.log("\n5. a tab pressed while the card is being flown through");
  if (want(5)) { const { ctx, p, errs } = await page({ depth: "full" });
    await p.goto(B + "index.html", { waitUntil: "commit" });
    await p.waitForFunction(() => document.querySelector(".vt.is-diving"), null, { timeout: 8000, polling: 16 });
    await p.waitForTimeout(350);
    await p.evaluate(() => document.querySelector('.nav a[href="results.html"]').click());
    await p.waitForURL("**/results.html", { timeout: 8000 });
    await opened(p); await p.waitForTimeout(1500);
    const s = await state(p);
    ok(!s.vt && s.main === "none", "it goes to that page, cleanly");
    ok(!errs.length, "no errors" + (errs.length ? ": " + errs.join(" | ") : "")); await ctx.close(); }

  if (want(6)) console.log("\n6. the window changes size during the card");
  if (want(6)) { const { ctx, p, errs } = await page({ depth: "full" });
    await p.goto(B + "index.html", { waitUntil: "commit" });
    await p.waitForFunction(() => !!document.querySelector(".vt canvas"));
    await p.waitForTimeout(500); await p.setViewportSize({ width: 900, height: 700 });
    await p.waitForTimeout(300);
    const c = await p.evaluate(() => { const c = document.querySelector(".vt canvas"); return c ? [c.width, c.height, innerWidth, innerHeight] : null; });
    ok(c && Math.abs(c[0] / c[2] - c[1] / c[3]) < 0.02, `the canvas follows (${c})`);
    await p.setViewportSize({ width: 1300, height: 800 });
    await opened(p); await p.waitForTimeout(400);
    ok(!(await state(p)).vt, "and the page still opens");
    ok(!errs.length, "no errors" + (errs.length ? ": " + errs.join(" | ") : "")); await ctx.close(); }

  if (want(7)) console.log("\n7. the typeface never arrives");
  if (want(7)) { const { ctx, p, errs } = await page({ depth: "full" });
    await p.route(/\/fonts\/.*\.woff2/, (r) => r.abort());
    await p.goto(B + "index.html", { waitUntil: "commit" });
    const ms = await opened(p, 12000);
    ok(ms < 8500, `the card plays in the machine's own type and opens (${ms} ms)`);
    ok(!errs.filter((e) => !/woff2|ERR_FAILED|Failed to load resource/.test(e)).length, "no errors of its own" + (errs.length ? " (" + errs.filter((e) => !/woff2|ERR_FAILED|Failed to load resource/.test(e)).join(" | ") + ")" : "")); await ctx.close(); }

  if (want(8)) console.log("\n8. phone");
  if (want(8)) { const { ctx, p, errs } = await page({ w: 390, h: 844, mobile: true, dpr: 2 });
    await p.goto(B + "index.html", { waitUntil: "commit" });
    await p.waitForFunction(() => !!document.querySelector(".vt canvas"));
    const c = await p.evaluate(() => { const c = document.querySelector(".vt canvas"); return [c.width, c.height]; });
    const ms = await opened(p); await p.waitForTimeout(3000);
    const s = await state(p);
    ok(ms < 7500 && s.main === "none" && s.nav === "visible", `the card opens the page (${ms} ms, canvas ${c})`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nothing widens the page");
    ok(!errs.length, "no errors" + (errs.length ? ": " + errs.join(" | ") : "")); await ctx.close(); }

  if (want(9)) console.log("\n9. a chapter asked for in the address");
  if (want(9)) { const { ctx, p, errs } = await page({ depth: "full" });
    await p.goto(B + "notes.html#add-maths/10", { waitUntil: "commit" });
    await p.waitForFunction(() => !!document.querySelector(".vt canvas"));
    ok(await p.evaluate(() => document.querySelector(".rd")?.hidden !== false), "the reader waits for the title card");
    await opened(p);
    await p.waitForFunction(() => document.querySelector(".rd") && !document.querySelector(".rd").hidden, null, { timeout: 4000 });
    await p.waitForFunction(() => document.querySelectorAll(".pg canvas").length > 0, null, { timeout: 15000 });
    ok(await p.evaluate(() => document.querySelector("#rdT").textContent === "Trigonometry" && document.querySelector('#noteCourses [aria-pressed="true"]').dataset.co === "add-maths"), "then opens that chapter, in its course");
    await p.keyboard.press("Escape"); await p.waitForTimeout(900);
    ok(await p.evaluate(() => document.querySelector(".rd").hidden && location.hash === "" && !document.querySelector("main").inert), "Escape closes it and clears the address");
    ok(!errs.length, "no errors" + (errs.length ? ": " + errs.join(" | ") : "")); await ctx.close(); }

  if (want(10)) console.log("\n10. the index fits its screen, for every course");
  for (const [w, h] of want(10) ? [[1440, 760], [1280, 720], [1920, 1080], [1224, 646], [1366, 650], [2560, 1440]] : []) {
    const { ctx, p, errs } = await page({ w, h, reduce: false, depth: "full" });
    await p.addInitScript(() => { try { sessionStorage.setItem("pure-go", String(Date.now())); } catch {} });   // (arrive as if from another page: no title card)
    await p.goto(B + "notes.html"); await opened(p); await p.waitForTimeout(1200);
    await p.keyboard.press("ArrowDown"); await p.waitForFunction(() => Math.abs(scrollY - innerHeight) < 1, null, { timeout: 8000 }); await p.waitForTimeout(600);
    const bad = [];
    for (const co of await p.evaluate(() => [...document.querySelectorAll("#noteCourses [data-co]")].map((b) => b.dataset.co))) {
      await p.evaluate((co) => document.querySelector(`#noteCourses [data-co="${co}"]`).click(), co); await p.waitForTimeout(250);   // (not page.click: its scroll-into-view moves a page of sticky sections)
      const m = await p.evaluate(() => { const n = document.querySelector("#notes"), rows = [...n.querySelectorAll(".row")], last = Math.max(...rows.map((r) => r.getBoundingClientRect().bottom)), first = Math.min(...rows.map((r) => r.getBoundingClientRect().top)), head = document.querySelector("#start .head").getBoundingClientRect(), menu = document.querySelector("#noteCourses").getBoundingClientRect(); const pin = document.querySelector("#start > .panel__in"); return { y: Math.round(scrollY), over: pin.scrollHeight - pin.clientHeight, last: Math.round(last), first: Math.round(first), headTop: Math.round(head.top), menuBottom: Math.round(menu.bottom), vh: innerHeight, cut: rows.filter((r) => { const t = r.querySelector(".row__t"); return t.scrollWidth > t.clientWidth + 1; }).length, navBottom: Math.round(document.querySelector(".nav").getBoundingClientRect().bottom) }; });
      if (Math.abs(m.y - m.vh) > 1 || m.last > m.vh - 8 || m.menuBottom > m.vh - 8 || m.headTop < m.navBottom + 4 || m.cut || m.over > 0) bad.push(co + " " + JSON.stringify(m));
    }
    ok(!bad.length, `${w}×${h}: every course's chapters sit inside the screen, none cut` + (bad.length ? " — " + bad.join(" ; ") : ""));
    ok(!errs.length, `${w}×${h}: no errors` + (errs.length ? ": " + errs.join(" | ") : "")); await ctx.close();
  }

  if (want(11)) console.log("\n11. every page, and every chapter's notes");
  if (want(11)) { const { ctx, p, errs } = await page({ reduce: true });
    const noCredit = [];
    for (const f of ["index", "classes", "results", "notes", "contact"]) { await p.goto(B + f + ".html"); await p.waitForTimeout(500); if (!(await p.evaluate(() => !!document.querySelector('.foot__end a[href*="webluxe.github.io/WebLuxe"]') && /WhatsApp/.test(document.querySelector(".foot__cols").textContent)))) noCredit.push(f); }
    ok(!errs.length, "the five pages load without errors" + (errs.length ? ": " + errs.join(" | ") : ""));
    ok(!noCredit.length, "every page has its WhatsApp link and the WebLuxe credit" + (noCredit.length ? ": missing on " + noCredit.join(", ") : ""));
    await p.goto(B + "notes.html"); await p.waitForFunction(() => document.querySelectorAll("#notes .row").length > 0);
    const res = await p.evaluate(async () => {
      const d = await (await fetch("../assets/data/chapters.json")).json(); let n = 0, text = 0, pdf = 0; const bad = [];
      for (const st of d) for (const c of st.courses) { const t = await (await fetch(`../assets/data/notes/${c.id}.json`)).json().catch(() => null);
        for (const ch of c.parts.flatMap((x) => x.ch)) { n++; if (ch.w) { if (t && t[ch.n] && t[ch.n].sections?.length) text++; else bad.push(c.id + "/" + ch.n + " text"); }
          for (const f of ch.f) { const r = await fetch("../" + f.u, { method: "HEAD" }); if (r.ok) pdf++; else bad.push(c.id + "/" + ch.n + " " + f.u); } } }
      return { n, text, pdf, bad };
    });
    ok(res.n === 128 && res.text === 128 && !res.bad.length, `${res.n} chapters: ${res.text} have written notes, ${res.pdf} PDFs all present` + (res.bad.length ? " — missing: " + res.bad.slice(0, 5).join(", ") : ""));
    await ctx.close(); }

  if (want(12)) console.log("\n12. typefaces and requests");
  if (want(12)) { const { ctx, p, errs } = await page({ reduce: true });
    const out = [];
    p.on("request", (r) => { if (!r.url().startsWith(ORIGIN)) out.push(r.url()); });
    for (const f of ["index", "classes", "results", "notes", "contact"]) { await p.goto(B + f + ".html"); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300); }
    ok(!out.length, "no page asks any other site for anything" + (out.length ? ": " + [...new Set(out)].slice(0, 4).join(", ") : ""));
    const f = await p.evaluate(async () => { await document.fonts.load('700 expanded 100px "Archivo"', "KAVISH"); const c = document.createElement("canvas").getContext("2d"); c.font = '700 100px "Archivo"'; const a = c.measureText("KAVISH").width; c.font = '700 expanded 100px "Archivo"'; const b = c.measureText("KAVISH").width; return { archivo: document.fonts.check('700 expanded 100px "Archivo"', "KAVISH"), inter: document.fonts.check('500 16px "Inter Tight"', "Maths"), normal: Math.round(a), wide: Math.round(b), body: getComputedStyle(document.body).fontFamily.slice(0, 14) }; });
    ok(f.archivo && f.inter && f.wide > f.normal * 1.15, `both typefaces load from the site, and Archivo's width axis works (KAVISH ${f.normal}px normal, ${f.wide}px wide)`);
    ok(!errs.length, "no errors" + (errs.length ? ": " + errs.join(" | ") : "")); await ctx.close(); }

  if (want(13)) console.log("\n13. the reader holds the page still");
  if (want(13)) { const { ctx, p, errs } = await page({ depth: "full" });
    await p.addInitScript(() => { try { sessionStorage.setItem("pure-go", String(Date.now())); } catch {} });
    await p.goto(B + "notes.html"); await opened(p); await p.waitForTimeout(1200);
    await p.keyboard.press("ArrowDown"); await p.waitForTimeout(1600);
    const y0 = await p.evaluate(() => scrollY);
    const at = async (sel) => p.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
    let c = await at('#notes .row[data-n="3"]'); await p.mouse.click(c[0], c[1]);
    await p.waitForFunction(() => !!document.querySelector(".paper"), null, { timeout: 5000 }); await p.waitForTimeout(900);
    await p.mouse.move(720, 500); await p.mouse.wheel(0, 600); await p.waitForTimeout(400);
    const a1 = await p.evaluate(() => [Math.round(document.querySelector(".rd__body").scrollTop), Math.round(scrollY)]);
    ok(a1[0] > 300 && a1[1] === y0, `the wheel moves the notes (${a1[0]}px), not the page (${a1[1]})`);
    await p.mouse.move(720, 70); await p.mouse.wheel(0, 500); await p.waitForTimeout(500);
    ok((await p.evaluate(() => Math.round(scrollY))) === y0, "over the reader's bar the wheel moves nothing");
    await p.mouse.move(720, 500); for (let i = 0; i < 30; i++) await p.mouse.wheel(0, 1200); await p.waitForTimeout(700);
    const a2 = await p.evaluate(() => { const b = document.querySelector(".rd__body"); return [Math.round(b.scrollTop + b.clientHeight - b.scrollHeight), Math.round(scrollY)]; });
    ok(Math.abs(a2[0]) <= 2 && a2[1] === y0, `at the end of the notes the wheel does not carry on into the page (${a2})`);
    await p.keyboard.press("PageUp"); await p.waitForTimeout(300); await p.keyboard.press("ArrowDown"); await p.waitForTimeout(700);
    ok((await p.evaluate(() => Math.round(scrollY))) === y0, "the arrow keys belong to the reader");
    const nextTitle = await p.evaluate(() => document.querySelector(".rd__to--next b").textContent);
    await p.evaluate(() => document.querySelector(".rd__to--next").click()); await p.waitForTimeout(900);
    ok(await p.evaluate((t) => document.querySelector("#rdT").textContent === t && location.hash.endsWith("/4") && document.querySelector(".rd__body").scrollTop === 0, nextTitle), "the next chapter opens in place, from its top");
    await p.keyboard.press("Escape"); await p.waitForTimeout(120); await p.keyboard.press("Enter"); await p.waitForTimeout(1500);   // (closed and opened again at once)
    const vis = await p.evaluate(() => { const r = document.querySelector(".rd"), s = document.querySelector(".rd__sheet").getBoundingClientRect(); return { hidden: r.hidden, top: Math.round(s.top), paper: !!document.querySelector(".paper"), reading: document.documentElement.classList.contains("reading") }; });
    ok(!vis.hidden && vis.top < 60 && vis.paper && vis.reading, `closed and reopened at once, it is there (${JSON.stringify(vis)})`);
    await p.goBack(); await p.waitForTimeout(900);
    const end = await p.evaluate(() => ({ hidden: document.querySelector(".rd").hidden, inert: document.querySelector("main").inert, y: Math.round(scrollY), main: getComputedStyle(document.querySelector("main")).transform, reading: document.documentElement.classList.contains("reading") }));
    ok(end.hidden && !end.inert && end.y === y0 && end.main === "none" && !end.reading, `Back closes it and the page is as it was (${JSON.stringify(end)})`);
    ok(!errs.length, "no errors" + (errs.length ? ": " + errs.join(" | ") : "")); await ctx.close(); }

  await br.close();
  server.close();
  console.log(fails.length ? `\n${fails.length} FAILED:\n - ` + fails.join("\n - ") : "\nAll checks passed.");
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
