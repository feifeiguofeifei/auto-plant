// Live-motion audit registry: every animated production link registers a probe here.
// QA samples the registry twice to prove that parts, robots, workers and logistics really move.
export function motion(ctx, zone, name, probe) {
  if (!ctx.motions) ctx.motions = [];
  ctx.motions.push({ zone, name, probe });
}
export function sampleMotions(ctx) {
  return (ctx.motions || []).map((m) => {
    let value = null;
    try { value = m.probe(); } catch (e) { value = null; }
    if (typeof value === 'number') value = +value.toFixed(4);
    return { zone: m.zone, name: m.name, value };
  });
}
