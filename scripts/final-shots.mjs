// Captures the curated screenshot set in docs/screenshots using an existing dev server.
// Usage: set PLANT_URL=http://localhost:5174/ then: node scripts/final-shots.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
fs.mkdirSync('docs/screenshots', { recursive: true });
const url = process.env.PLANT_URL || 'http://localhost:5173/';
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'] });
const logs = [];
async function shot(page, name) { await page.screenshot({ path: 'docs/screenshots/' + name }); console.log('shot', name); }
async function dwell(page, z) {
  const ok = await page.waitForFunction((k) => {
    const t = window.__plant.ctx.simT || 0;
    if (k === 'body') { const s = (t / 49 * 7) % 1; return s > 0.5 && s < 0.8; }
    if (k === 'paint') { const s = (t / 168 * 11) % 1; return s > 0.45 && s < 0.7; }
    if (k === 'assembly') { const s = (t / 7.5) % 1; return s > 0.56 && s < 0.74; }
    if (k === 'battery') { const s = (t / 48 * 6) % 1; return s > 0.45 && s < 0.75; }
    return true;
  }, z, { timeout: 14000 }).catch(() => null);
  if (ok) await page.waitForTimeout(140);
}
const setCam = (page, px, py, pz, tx, ty, tz, fov) => page.evaluate(([px, py, pz, tx, ty, tz, fov]) => { const p = window.__plant; p.camera.position.set(px, py, pz); p.controls.target.set(tx, ty, tz); p.controls.update(); p.camera.fov = fov; p.camera.updateProjectionMatrix(); }, [px, py, pz, tx, ty, tz, fov]);
const hideHud = (page) => page.addStyleTag({ content: '#app > *:not(#scene):not(#fx-vignette){display:none!important}' });

const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error') logs.push('[error] ' + m.text().slice(0, 240)); });
page.on('pageerror', (e) => logs.push('[pageerror] ' + (e.stack || e.message).slice(0, 500)));
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForTimeout(1400);
await shot(page, '00-loader.png');
await page.waitForFunction(() => window.__READY === true, null, { timeout: 120000 });
await page.addStyleTag({ content: '#toast{display:none!important}' });
await page.waitForTimeout(500);
await shot(page, '01-overview-cutaway.png');
await page.click('#btn-mode'); await page.waitForTimeout(2600);
await shot(page, '02-overview-solid.png');
await page.click('#btn-mode'); await page.waitForTimeout(700);
await page.evaluate(() => window.__plant.setTime('dusk')); await page.waitForTimeout(2800);
await shot(page, '03-overview-dusk.png');
await page.evaluate(() => window.__plant.setTime('night')); await page.waitForTimeout(2800);
await shot(page, '04-overview-night.png');
await page.evaluate(() => window.__plant.setTime('day')); await page.waitForTimeout(2600);
// zones (HUD included; wait for dwell phase where applicable)
const zones = [['stamping', '10-stamping.png'], ['body', '11-body.png'], ['paint', '12-paint.png'], ['assembly', '13-assembly.png'], ['logistics', '14-logistics.png'], ['battery', '15-battery.png'], ['quality', '16-quality.png'], ['energy', '17-energy.png']];
for (const [z, f] of zones) {
  await page.evaluate((k) => window.__plant.applyZone(k), z);
  await page.waitForTimeout(4500);
  await dwell(page, z);
  await shot(page, f);
}
// solid exterior proof: roof, parapet, skylights, rooftop solar arrays fully visible on the body shop
await page.evaluate(() => window.__plant.applyZone('body')); await page.waitForTimeout(4500);
await page.evaluate(() => window.__plant.toggleMode()); await page.waitForTimeout(3100);
await shot(page, '06-body-solid-roofs.png');
await page.evaluate(() => window.__plant.toggleMode()); await page.waitForTimeout(2300);
// hero equipment close-ups
const heroes = [['logistics', 'crane', '20-logistics-aisle.png'], ['quality', 'light', '21-quality-light-tunnel.png'], ['assembly', 'glass', '22-assembly-glass.png'], ['energy', 'wind', '23-energy-wind.png']];
let cur = 'energy';
for (const [z, id, f] of heroes) {
  if (z !== cur) { await page.evaluate((k) => window.__plant.applyZone(k), z); await page.waitForTimeout(4400); cur = z; }
  await page.evaluate(([kk, ii]) => window.__plant.selectEquip(kk, ii), [z, id]); await page.waitForTimeout(2300);
  await shot(page, f);
}
// ---- clean close-ups (HUD hidden)
await page.evaluate(() => { const p = window.__plant; p.clearEquip(); p.setTime('day'); });
await hideHud(page);
// body: S2 side-panel framing IK welding
await page.evaluate(() => window.__plant.applyZone('body')); await page.waitForTimeout(4400);
await setCam(page, -152, 6.2, 42.5, -152, 1.9, 32, 42); await dwell(page, 'body');
await shot(page, '18-body-welding-ik.png');
// body: roof laser brazing station
await setCam(page, -88, 6.8, 42.5, -88, 2.0, 32, 42); await dwell(page, 'body');
await shot(page, '19-body-laser-brazing.png');
// body sub-assembly side panel cell
await setCam(page, -174.5, 5.4, -46.5, -184, 1.25, -63, 46); await page.waitForTimeout(500);
await shot(page, '28-body-subassembly.png');
// assembly: S2 cockpit robot insertion
await page.evaluate(() => window.__plant.applyZone('assembly')); await page.waitForTimeout(4400);
await setCam(page, 297.8, 4.4, 9.8, 302.0, 1.9, 17.0, 46); await dwell(page, 'assembly');
await shot(page, '26-assembly-cockpit.png');
// assembly: S5 glass robots
await setCam(page, 393.6, 6.2, 26.0, 400.2, 2.4, 18.4, 46);
await page.waitForFunction(() => { const s = ((window.__plant.ctx.simT || 0) / 7.5) % 1; return s > 0.42 && s < 0.54; }, null, { timeout: 12000 }).catch(() => {});
await shot(page, '27-assembly-glass-robots.png');
// assembly: S4 battery marriage AGV under car (wait for pack lift + line dwell)
await setCam(page, 371.0, 2.4, 25.6, 366.0, 1.25, 18.6, 46);
await page.waitForFunction(() => { const t = window.__plant.ctx.simT || 0; const mu = (t / 15) % 1; const ll = (t / 7.5) % 1; return mu > 0.27 && mu < 0.4 && ll > 0.56 && ll < 0.74; }, null, { timeout: 20000 }).catch(() => {});
await shot(page, '24-assembly-marriage.png');
// battery: module insertion close-up
await page.evaluate(() => window.__plant.applyZone('battery')); await page.waitForTimeout(4400);
await setCam(page, 67, 4.4, -151.5, 78.5, 0.9, -160.6, 46); await dwell(page, 'battery');
await shot(page, '29-battery-modules.png');
// quality rain booth close-up (live water droplets + dyno)
await page.evaluate(() => { const p = window.__plant; p.applyZone('quality'); });
await page.waitForTimeout(4500);
await setCam(page, 478, 15, 58, 501, 2.8, 20, 42);
await page.waitForTimeout(700);
await shot(page, '25-quality-rain-test.png');
// night body
await page.evaluate(() => { window.__plant.clearEquip(); window.__plant.setTime('night'); window.__plant.applyZone('body'); });
await page.waitForTimeout(4600);
await dwell(page, 'body');
await shot(page, '30-body-night.png');
await page.evaluate(() => window.__plant.setTime('day'));
// recovered overview: cutaway process spine with all four inter-shop bridges
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__READY === true, null, { timeout: 120000 });
await page.waitForTimeout(1400);
await page.evaluate(() => { window.__plant.setTime('day'); });
await page.waitForTimeout(600);
await setCam(page, 70, 150, 430, 55, 3, -18, 46);
await page.waitForTimeout(600);
await shot(page, '05-overview-process-spine.png');
await page.close();
// mobile
try {
  const mp = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  mp.on('pageerror', (e) => logs.push('[mobile pageerror] ' + (e.stack || e.message).slice(0, 300)));
  await mp.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await mp.waitForFunction(() => window.__READY === true, null, { timeout: 180000 });
  await mp.addStyleTag({ content: '#toast{display:none!important}' });
  await mp.waitForTimeout(600);
  await shot(mp, '40-mobile-overview.png');
  await mp.evaluate(() => window.__plant.applyZone('body')); await mp.waitForTimeout(5000);
  await mp.waitForFunction(() => { const s = ((window.__plant.ctx.simT || 0) / 49 * 7) % 1; return s > 0.5 && s < 0.8; }, null, { timeout: 15000 }).catch(() => {});
  await shot(mp, '41-mobile-body.png');
  await mp.close();
} catch (e) { logs.push('[mobile] ' + (e.stack || String(e)).slice(0, 400)); }
console.log('done. logs:', logs.length ? logs.slice(0, 10).join(' | ') : 'none');
await browser.close();
