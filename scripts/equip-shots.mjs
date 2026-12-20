import { chromium } from 'playwright-core';
import { ZONE_LIST } from '../src/data/plant.js';
import fs from 'node:fs';
fs.mkdirSync('shots/equip', { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error') logs.push('[error] ' + m.text().slice(0, 240)); });
page.on('pageerror', (e) => logs.push('[pageerror] ' + (e.stack || e.message).slice(0, 400)));
await page.goto(process.env.PLANT_URL || 'http://localhost:5173/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.__READY === true, null, { timeout: 60000 });
await page.waitForTimeout(500);
await page.addStyleTag({ content: '#toast{display:none!important}' });
const list = [];
for (const z of ZONE_LIST) {
  if (z.key === 'overview') continue;
  await page.evaluate((key) => window.__plant.applyZone(key), z.key);
  await page.waitForTimeout(4300); // flight + deferred focus
  for (const id of z.hotspots) {
    await page.evaluate(([zone, id]) => window.__plant.selectEquip(zone, id), [z.key, id]);
    await page.waitForTimeout(2100);
    const file = 'shots/equip/' + z.key + '-' + id + '.png';
    await page.screenshot({ path: file });
    list.push({ zone: z.key, id, name: z.equipment[id].name, file });
  }
}
fs.writeFileSync('shots/equip/index.json', JSON.stringify(list, null, 1));
console.log('captured', list.length, 'logs', logs.length, logs.slice(0, 8).join(' | '));
await browser.close();
