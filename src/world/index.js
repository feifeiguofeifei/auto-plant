import { buildSite } from './site.js';
import { buildStamping } from './stamping.js';
import { buildBody } from './body.js';
import { buildPaint } from './paint.js';
import { buildAssembly } from './assembly.js';
import { buildBattery } from './battery.js';
import { buildLogistics } from './logistics.js';
import { buildQuality } from './quality.js';
import { buildEnergy } from './energy.js';
import { buildFlows } from './flows.js';

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

export async function buildWorld(ctx, onStep = () => {}) {
  const step = async (label, pct) => { onStep(label, pct); await nextFrame(); };
  const zones = {};
  const shells = [];
  const overheadGroups = [];

  await step('总平面 · 道路 / 光伏车棚 / 园区建筑 / 试车场绿地', 6);
  ctx.site = buildSite(ctx);

  await step('冲压车间 · 2500T 伺服压力机与五序串联线', 16);
  zones.stamping = buildStamping(ctx); shells.push(zones.stamping.shell);
  if (zones.stamping.overheadGroups) overheadGroups.push(...zones.stamping.overheadGroups);

  await step('焊装车间 · 主拼线机器人集群与分总成单元', 27);
  zones.body = buildBody(ctx); shells.push(zones.body.shell);

  await step('涂装车间 · 前处理 / 电泳 / 喷房 / 烘炉 / RTO', 39);
  zones.paint = buildPaint(ctx); shells.push(zones.paint.shell);

  await step('总装车间 · 8 工位滑橇线 / AGV 集群 / 合装工位', 52);
  zones.assembly = buildAssembly(ctx); shells.push(zones.assembly.shell);

  await step('三电车间 · 电池包产线与三合一电驱测试', 63);
  zones.battery = buildBattery(ctx); shells.push(zones.battery.shell);

  await step('物流中心 · 22,680 托位立体库与 6 台堆垛机', 75);
  zones.logistics = buildLogistics(ctx); shells.push(zones.logistics.shell);

  await step('质量与试车 · EOL 检测线 / 高速环道 / 操控路', 87);
  zones.quality = buildQuality(ctx); shells.push(zones.quality.shell);

  await step('能源中心 · 制冷站 / 空压站 / 变电站 / 水处理 / 储能 / 风机', 96);
  zones.energy = buildEnergy(ctx); shells.push(zones.energy.shell);

  await step('冲压→焊装→涂装→总装→质量：工件连廊与下线输送实时流转', 97);
  zones.flows = buildFlows(ctx);

  await step('启动全厂活态驱动：61 台 IK 机器人 / 真实零部件 / AGV / 人员与光伏风机…', 99);

  function setCutaway(cut) {
    for (const s of shells) {
      s.roofGroup.visible = !cut;
      s.upperGroup.visible = !cut;
      s.cutGroup.visible = cut;
      if (s.trussInnerGroup) s.trussInnerGroup.visible = !cut;
    }
    for (const o of overheadGroups) o.visible = !cut;
  }

  return { zones, shells, overheadGroups, setCutaway };
}
