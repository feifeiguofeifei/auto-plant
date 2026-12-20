// Generates docs/MOTION_AUDIT.md by sampling the live-motion probe registry twice.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const url = process.argv[2] || process.env.PLANT_URL || 'http://localhost:5173/';
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.__READY === true, null, { timeout: 60000 });
await page.waitForTimeout(500);
const a = await page.evaluate(() => window.__plant.motions());
await page.waitForTimeout(950);
const b = await page.evaluate(() => window.__plant.motions());
const rows = a.map((m, i) => {
  const va = m.value, vb = b[i] ? b[i].value : null;
  const delta = (typeof va === 'number' && typeof vb === 'number') ? Math.abs(vb - va) : (JSON.stringify(va) !== JSON.stringify(vb) ? 1 : 0);
  return { zone: m.zone, name: m.name, a: va, b: vb, delta: +delta.toFixed(4), moved: delta > 1e-4 };
});
const zones = [...new Set(rows.map((r) => r.zone))];
const zoneNames = { site: '厂区 / 园区生活', stamping: '冲压车间', body: '焊装车间', paint: '涂装车间', assembly: '总装车间', battery: '三电车间', logistics: '物流中心', quality: '质量与试车', energy: '能源中心', flows: '跨车间连廊物流' };
const moved = rows.filter((r) => r.moved).length;
let md = '# 全流程活态运动审计 · LIVE MOTION AUDIT\n\n';
md += '> 自动生成：`scripts/motion-audit.mjs`（Playwright + Edge WebGL2，同页间隔 950 ms 采样两次）  \n';
md += '> 采样时间：' + new Date().toISOString() + '  \n';
md += '> 结果：**' + moved + ' / ' + rows.length + ' 个运动探针在 0.95 s 内发生真实位移或角度变化（' + (moved / rows.length * 100).toFixed(1) + '%）**，页面错误 ' + errs.length + ' 条。\n\n';
md += '## 分区汇总\n\n| 区域 | 运动探针数量 | 0.95 s 内运动 | 典型运动对象 |\n|---|---:|---:|---|\n';
const typical = {
  site: '北环线重卡、主入口大道电动接驳车、停车楼/园区大道行驶车辆、步行员工、飘动旗帜、喷泉水雾',
  stamping: 'P1 滑块、横杆搬运机器人（末端夹持真实机盖/翼子板/车门冲压件）、带筋板料入模、满载叉车、压力机操作/质检工人、桥式起重机',
  body: '6 工位渐进式白车身（地板→侧围→顶盖→钎焊→开闭件→测量）、22 台主线 + 10 台分总成 IK 机器人（焊钳/激光头/测头压到真实板件焊点）、空中开闭件输送链',
  paint: '11 槽程序化白车身（原钢→电泳→底漆→色漆→清漆材质实时切换）、14 台 IK 喷涂机器人扫描真实车身表面、送漆小车、洁净室工人',
  assembly: '8 槽 7 工位渐进装配（漆身→内饰→仪表台→底盘/电驱/悬架→电池→玻璃→车轮→最终饰件）、IK 机器人搬运真实仪表台/双风挡/车轮、举升 AGV 钻入车底托举真实 100 kWh 电池包、EMS 座椅/仪表台/保险杠、AGV 车队、步行员工',
  battery: '电池包停走线（托盘→12 真实模组→铜排→上盖下降→EOL）、2 台夹爪机器人装模组、2 台激光机器人焊铜排、4 台真实三合一电驱 + 夹爪机器人、电池 AGV、巡检员',
  logistics: '6 台堆垛机（水平+升降）、出库纸箱、WMS 穿梭 AGV、出库拣货步行员工、月台作业人员',
  quality: 'EOL 四工位车辆、淋雨房落水粒子、测功机滚筒、灯光隧道扫描光带、ADAS 标定车、试车场 9 台行驶车辆、步行质检员',
  energy: '冷却塔风机、冷却塔水雾、曝气池水雾、刮泥桥、储能/变电站巡检员、2 台风机叶轮',
  flows: '真实冲压件（侧围/车门/机盖）→焊装、完整阶段 BIW→涂装、漆后白车身→总装斜向吊具、完整总装下线整车→质量隧道',
};
for (const z of zones) { const rs = rows.filter((r) => r.zone === z); md += '| ' + (zoneNames[z] || z) + ' | ' + rs.length + ' | ' + rs.filter((r) => r.moved).length + ' | ' + (typical[z] || '') + ' |\n'; }
md += '\n## 探针逐项读数\n\n| 区域 | 探针（运动对象） | T0 | T1 (+0.95 s) | 变化量 | 判定 |\n|---|---|---:|---:|---:|:---:|\n';
const fmt = (v) => typeof v === 'number' ? v.toFixed(4) : String(v);
for (const r of rows) md += '| ' + (zoneNames[r.zone] || r.zone) + ' | `' + r.name + '` | ' + fmt(r.a) + ' | ' + fmt(r.b) + ' | ' + fmt(r.delta) + ' | ' + (r.moved ? '运动 ✓' : '停留') + ' |\n';
md += '\n> 说明：探针直接读取运行中 Three.js 对象的实时坐标/旋转/相位；单次 0.95 s 采样窗口内，处于工位停留期（Dwell）的周期设备用相位探针记录其推进，连续运动对象用位置探针记录位移。\n';
if (errs.length) md += '\n### 错误日志\n' + errs.slice(0, 20).map((e) => '- ' + e.replace(/\|/g, '/').slice(0, 240)).join('\n') + '\n';
fs.writeFileSync('docs/MOTION_AUDIT.md', md);
console.log('MOTION AUDIT:', moved + '/' + rows.length, 'moved ·', zones.length, 'zones · errors', errs.length, '· wrote docs/MOTION_AUDIT.md');
await browser.close();
