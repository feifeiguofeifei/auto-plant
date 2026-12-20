import { chromium } from 'playwright-core';
const url = process.argv[2] || process.env.PLANT_URL || 'http://localhost:5173/';
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push('[' + m.type() + '] ' + m.text().slice(0, 300)); });
page.on('pageerror', (e) => logs.push('[pageerror] ' + (e.stack || e.message).slice(0, 600)));
const results = [];
const ok = (name, cond, extra = '') => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' — ' + extra : '')); };
const state = () => page.evaluate(() => window.__plant.getState());
const sleep = (ms) => page.waitForTimeout(ms);
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
await sleep(900);
await page.screenshot({ path: 'shots/qa-loader.png' });
await page.waitForFunction(() => window.__READY === true, null, { timeout: 60000 }).catch(() => logs.push('[ready-timeout]'));
await sleep(700);
let s = await state();
ok('initial state overview cutaway', s.zone === 'overview' && s.cutaway === true && s.started === true, JSON.stringify(s));

// Live-motion audit: every registered part / robot / worker / logistics probe must change over time
const ma = await page.evaluate(() => window.__plant.motions());
await sleep(950);
const mb = await page.evaluate(() => window.__plant.motions());
let movedCount = 0; const stillProbes = [];
for (let i = 0; i < ma.length; i++) {
  const va = ma[i].value, vb = mb[i].value;
  const delta = (typeof va === 'number' && typeof vb === 'number') ? Math.abs(vb - va) : (JSON.stringify(va) !== JSON.stringify(vb) ? 1 : 0);
  if (delta > 1e-4) movedCount++; else stillProbes.push(ma[i].zone + ':' + ma[i].name);
}
ok('live-motion audit (parts, robots, workers, logistics, flows)', ma.length >= 70 && movedCount >= ma.length - 1, movedCount + '/' + ma.length + ' moving' + (stillProbes.length ? ' · still: ' + stillProbes.slice(0, 5).join(', ') : ''));
results.push('MOTIONS ' + JSON.stringify({ total: ma.length, moved: movedCount, zones: [...new Set(ma.map((m) => m.zone))].reduce((o, z) => { o[z] = ma.filter((m) => m.zone === z).length; return o; }, {}) }));

// FPS + render stats helper
async function perf() {
  return await page.evaluate(async () => {
    const r = window.__plant.renderer; r.info.autoReset = false; r.info.reset();
    let frames = 0, t0 = performance.now();
    await new Promise((resolve) => { function f() { frames++; if (performance.now() - t0 < 1500) requestAnimationFrame(f); else resolve(); } requestAnimationFrame(f); });
    const calls = r.info.render.calls / Math.max(1, frames), tris = r.info.render.triangles / Math.max(1, frames);
    r.info.autoReset = true;
    return { fps: +(frames / ((performance.now() - t0) / 1000)).toFixed(1), calls: Math.round(calls), tris: Math.round(tris) };
  });
}
const p0 = await perf(); results.push('PERF overview ' + JSON.stringify(p0));

// nav click
await page.click('.nav-item[data-zone="stamping"]');
await sleep(2600);
s = await state();
ok('nav -> stamping cutaway', s.zone === 'stamping' && s.cutaway === true && Math.abs(s.cam[0] + 422) < 1, JSON.stringify(s));
await page.screenshot({ path: 'shots/qa-stamping.png' });

// mode toggle inside zone -> solid exterior
await page.click('#btn-mode');
await sleep(2600);
s = await state();
ok('mode toggle -> solid exterior', s.cutaway === false && Math.abs(s.cam[0] + 172) < 2, JSON.stringify(s.cam));
await page.screenshot({ path: 'shots/qa-stamping-solid.png' });
await page.click('#btn-mode');
await sleep(2500);
s = await state();
ok('mode toggle -> back cutaway', s.cutaway === true && Math.abs(s.cam[0] + 422) < 1, JSON.stringify(s.cam));

// time cycle
await page.click('#btn-time'); await sleep(300); s = await state(); ok('time cycle -> dusk', s.time === 'dusk', await page.textContent('#btn-time span'));
await page.click('#btn-time'); await sleep(300); s = await state(); ok('time cycle -> night', s.time === 'night', await page.textContent('#btn-time span'));
await page.click('#btn-time'); await sleep(300); s = await state(); ok('time cycle -> day', s.time === 'day', await page.textContent('#btn-time span'));

// equip via chip
await page.click('.equip-chip[data-equip="press1"]');
await sleep(2200);
s = await state();
ok('equip chip -> press1', s.equip === 'press1' && (await page.isVisible('#equip-card')), JSON.stringify(s.cam));
await page.screenshot({ path: 'shots/qa-press1.png' });
await page.click('#equip-card [data-action="back"]');
await sleep(2400);
s = await state();
ok('equip back -> stamping', s.zone === 'stamping' && s.equip === null && s.cutaway === true, JSON.stringify(s.cam));

// keyboard 3 -> body
await page.keyboard.press('3'); await sleep(2500);
s = await state(); ok('key 3 -> body', s.zone === 'body', s.zone);

// overview via key 1, then beacon click energy
await page.keyboard.press('1'); await sleep(2500);
s = await state(); ok('key 1 -> overview solid', s.zone === 'overview' && s.cutaway === false, JSON.stringify(s));
await page.waitForSelector('.beacon[data-key="energy"].visible');
await page.click('.beacon[data-key="energy"] .beacon-pin'); await sleep(2500);
s = await state(); ok('beacon click -> energy', s.zone === 'energy' && s.cutaway === true, s.zone);

// tour start/exit
await page.click('#btn-tour'); await sleep(3200);
const tour1 = await page.evaluate(() => ({ st: window.__plant.getState(), banner: !document.getElementById('tour-banner').classList.contains('hidden') }));
ok('tour active + banner', tour1.st.tour === true && tour1.banner === true, JSON.stringify({ tour: tour1.st.tour, zone: tour1.st.zone }));
await sleep(9500);
s = await state();
ok('tour advanced', s.zone !== 'energy' && s.tour === true, s.zone);
await page.screenshot({ path: 'shots/qa-tour.png' });
await page.click('#tour-exit'); await sleep(400);
s = await state(); ok('tour exit', s.tour === false);
const bannerHidden = await page.evaluate(() => document.getElementById('tour-banner').classList.contains('hidden'));
ok('tour banner hidden', bannerHidden);

// sound toggle
await page.click('#btn-sound'); await sleep(250);
let soundOn = await page.evaluate(() => document.getElementById('btn-sound').classList.contains('is-on'));
ok('sound toggle on', soundOn);
await page.click('#btn-sound'); await sleep(200);
soundOn = await page.evaluate(() => document.getElementById('btn-sound').classList.contains('is-on'));
ok('sound toggle off', !soundOn);

// perf stamping / body
await page.click('.nav-item[data-zone="body"]'); await sleep(2500);
const p1 = await perf(); results.push('PERF body ' + JSON.stringify(p1));
await page.click('.nav-item[data-zone="logistics"]'); await sleep(2500);
const p2 = await perf(); results.push('PERF logistics ' + JSON.stringify(p2));

console.log(results.join('\n'));
console.log('LOGS:', logs.length ? logs.slice(0, 15).join('\n') : 'none');
await browser.close();
