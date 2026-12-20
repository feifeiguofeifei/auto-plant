import { ZONE_LIST, ZONE_MAP, OVERVIEW_BEACONS, PLANT_INFO } from '../data/plant.js';
import { ICONS } from './icons.js';

const fmt = (v, d = 0) => Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

function sparkline(chart, key) {
  const data = chart.data, W = 300, H = 80, padX = 6, padY = 9;
  const min = Math.min(...data), max = Math.max(...data), span = (max - min) || 1;
  const pts = data.map((v, i) => [padX + (i / (data.length - 1)) * (W - padX * 2), H - padY - ((v - min) / span) * (H - padY * 2)]);
  // smooth cubic path (Catmull-Rom -> Bezier)
  let d = 'M' + pts[0][0].toFixed(1) + ',' + pts[0][1].toFixed(1);
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ' C' + c1x.toFixed(1) + ',' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ',' + c2y.toFixed(1) + ' ' + p2[0].toFixed(1) + ',' + p2[1].toFixed(1);
  }
  const last = pts[pts.length - 1];
  const area = d + ' L' + last[0].toFixed(1) + ',' + H + ' L' + pts[0][0].toFixed(1) + ',' + H + ' Z';
  const color = chart.color || '#37d5e6';
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${chart.title}">
    <defs>
      <linearGradient id="spark-fill-${key}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${color}" stop-opacity=".36"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <g stroke="rgba(255,255,255,.09)" stroke-width="1" stroke-dasharray="2 5">
      <line x1="0" y1="${H * 0.28}" x2="${W}" y2="${H * 0.28}"/><line x1="0" y1="${H * 0.58}" x2="${W}" y2="${H * 0.58}"/><line x1="0" y1="${H * 0.88}" x2="${W}" y2="${H * 0.88}"/>
    </g>
    <path d="${area}" fill="url(#spark-fill-${key})"/>
    <path class="spark-line" d="${d}" fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" pathLength="600"/>
    <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3.6" fill="${color}" stroke="#08101a" stroke-width="1.6"/>
    <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="7.5" fill="none" stroke="${color}" stroke-opacity=".35" stroke-width="1.2"/>
  </svg>`;
}

export class Hud {
  constructor(handlers) {
    this.h = handlers;
    this.activeZone = 'overview';
    this.activeEquip = null;
    this.kpiToken = 0;
    this.tourOn = false;
    this.hotspotEls = new Map();
    this.beaconEls = new Map();
    this.toastTimer = 0;
    this.tickerTimer = 0;
    this._cache();
    this._renderNav();
    this._buildBeacons();
    this._bind();
    this._startTicker();
  }

  _cache() {
    const $ = (s) => document.querySelector(s);
    this.el = {
      app: $('#app'), loader: $('#loader'), loaderFill: $('#loader-fill'), loaderPct: $('#loader-pct'), loaderStep: $('#loader-step'), loaderLog: $('#loader-log'),
      navList: $('#nav-list'), panel: $('#right-panel'), panelContent: $('#panel-content'), processStrip: $('#process-strip'),
      equipCard: $('#equip-card'), hotspotLayer: $('#hotspot-layer'), beaconLayer: $('#beacon-layer'),
      btnMode: $('#btn-mode'), btnTime: $('#btn-time'), btnTour: $('#btn-tour'), btnSound: $('#btn-sound'), btnNav: $('#btn-nav'), btnPanel: $('#btn-panel'),
      tourBanner: $('#tour-banner'), tourIndex: $('#tour-index'), tourTitle: $('#tour-title'), tourSub: $('#tour-sub'), tourBar: $('#tour-progress-bar'), tourExit: $('#tour-exit'),
      toast: $('#toast'),
    };
  }

  _renderNav() {
    this.el.navList.innerHTML = ZONE_LIST.map((z, i) => `
      <button class="nav-item" data-zone="${z.key}" title="快捷键 ${i + 1}">
        <span class="nav-idx">${z.index}</span>
        <span class="nav-ico">${ICONS[z.icon] || ICONS.grid}</span>
        <span class="nav-text"><b>${z.name}</b><small>${z.en}</small></span>
        <span class="nav-key">${i + 1}</span>
      </button>`).join('');
  }

  _buildBeacons() {
    this.el.beaconLayer.innerHTML = '';
    for (const b of OVERVIEW_BEACONS) {
      const el = document.createElement('button');
      el.className = 'beacon';
      el.dataset.key = b.key;
      el.style.setProperty('--bc', b.color || '#37d5e6');
      el.innerHTML = `<span class="beacon-pin"><i></i><em class="bp-idx">${b.index}</em></span><span class="beacon-card"><em>${b.index}</em><span><b>${b.name}</b><small>${b.en}</small></span></span>`;
      el.addEventListener('click', () => { this.h.onZone(b.key); });
      this.el.beaconLayer.appendChild(el);
      this.beaconEls.set(b.key, el);
    }
  }

  _bind() {
    this.el.navList.addEventListener('click', (e) => {
      const btn = e.target.closest('.nav-item'); if (!btn) return;
      document.body.classList.remove('nav-open');
      this.h.onZone(btn.dataset.zone);
    });
    this.el.panel.addEventListener('click', (e) => {
      const eq = e.target.closest('[data-equip]');
      if (eq) { this.h.onEquip(this.activeZone, eq.dataset.equip); return; }
      const zn = e.target.closest('[data-zone]');
      if (zn) { this.h.onZone(zn.dataset.zone); return; }
    });
    this.el.processStrip.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-step]'); if (!btn) return;
      if (btn.dataset.zone) this.h.onZone(btn.dataset.zone);
      else if (btn.dataset.equip) this.h.onEquip(this.activeZone, btn.dataset.equip);
    });
    this.el.equipCard.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="close"]')) { this.h.onClearEquip(); }
      if (e.target.closest('[data-action="back"]')) { this.h.onZone(this.activeZone, { fromEquip: true }); }
      if (e.target.closest('[data-action="focus"]')) { this.h.onFocusEquip(this.activeZone, this.activeEquip); }
    });
    this.el.btnMode.addEventListener('click', () => this.h.onToggleMode());
    this.el.btnTime.addEventListener('click', () => this.h.onCycleTime());
    this.el.btnTour.addEventListener('click', () => this.h.onToggleTour());
    this.el.btnSound.addEventListener('click', () => this.h.onToggleSound());
    this.el.tourExit.addEventListener('click', () => this.h.onExitTour());
    this.el.btnNav.addEventListener('click', () => document.body.classList.toggle('nav-open'));
    this.el.btnPanel.addEventListener('click', () => document.body.classList.toggle('panel-open'));
    // dismiss mobile drawers when clicking the canvas
    const canvas = document.getElementById('scene');
    canvas.addEventListener('pointerdown', () => { document.body.classList.remove('nav-open'); });
  }

  _startTicker() {
    const jph = document.getElementById('tk-jph'), total = document.getElementById('tk-total'), oee = document.getElementById('tk-oee'), robots = document.getElementById('tk-robots'), green = document.getElementById('tk-green');
    let t = 0;
    this.tickerTimer = setInterval(() => {
      t++;
      const j = 58.0 + Math.sin(t * 0.6) * 0.28 + Math.sin(t * 0.17) * 0.15;
      const o = 93.6 + Math.sin(t * 0.33 + 1) * 0.22;
      const gr = 63.8 + Math.sin(t * 0.21 + 2) * 0.35;
      if (jph) jph.textContent = j.toFixed(1);
      if (oee) oee.textContent = o.toFixed(1);
      if (green) green.textContent = gr.toFixed(1);
      if (robots) robots.textContent = '286';
    }, 2400);
  }

  // ---------------- loader ----------------
  loaderProgress(label, pct) {
    if (!this.el.loader) return;
    const p = Math.max(0, Math.min(100, pct));
    this.el.loaderFill.style.width = p + '%';
    this.el.loaderPct.textContent = Math.round(p) + '%';
    if (label) {
      this.el.loaderStep.textContent = label;
      const line = document.createElement('div'); line.className = 'log-line'; line.textContent = '› ' + label;
      this.el.loaderLog.appendChild(line);
      while (this.el.loaderLog.children.length > 5) this.el.loaderLog.removeChild(this.el.loaderLog.firstChild);
    }
  }
  loaderDone() {
    if (!this.el.loader) return;
    this.el.loaderFill.style.width = '100%'; this.el.loaderPct.textContent = '100%';
    this.el.loader.classList.add('done');
    document.body.classList.add('app-ready');
    setTimeout(() => { if (this.el.loader) this.el.loader.style.display = 'none'; }, 1500);
  }
  loaderFail(msg) {
    const fatal = document.getElementById('fatal');
    if (fatal) { fatal.classList.remove('hidden'); fatal.innerHTML = '<div class="fatal-card"><h2>无法启动三维场景</h2><p>' + msg + '</p><p class="fatal-tip">请使用支持 WebGL 2 的现代浏览器（Chrome / Edge / Safari / Firefox），并确保已启用硬件加速。</p></div>'; }
  }

  // ---------------- zone / panel ----------------
  setZone(zone) {
    this.activeZone = zone.key; this.activeEquip = null;
    this._hideEquipCard();
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.zone === zone.key));
    this.el.panelContent.innerHTML = this._panelHtml(zone);
    this.el.panel.scrollTop = 0;
    this._animateKpis(zone);
    this._renderDock(zone);
    this._renderHotspots(zone);
    this.el.beaconLayer.classList.toggle('active', zone.key === 'overview');
    this.el.hotspotLayer.classList.toggle('active', zone.key !== 'overview');
  }

  _renderHotspots(zone) {
    this.el.hotspotLayer.innerHTML = '';
    this.hotspotEls.clear();
    if (zone.key === 'overview' || !zone.hotspots?.length) return;
    for (const id of zone.hotspots) {
      const eq = zone.equipment[id]; if (!eq) continue;
      const btn = document.createElement('button');
      btn.className = 'hotspot'; btn.dataset.id = id; btn.style.setProperty('--hc', zone.color || '#37d5e6');
      btn.innerHTML = `<span class="hs-dot"><i></i></span><span class="hs-label"><b>${eq.name}</b><small>${eq.live[0].value}${eq.live[0].unit} · ${eq.tag}</small></span>`;
      btn.addEventListener('click', () => this.h.onEquip(zone.key, id));
      this.el.hotspotLayer.appendChild(btn);
      this.hotspotEls.set(id, btn);
    }
  }

  _panelHtml(zone) {
    const isOv = zone.key === 'overview';
    const color = zone.color || (isOv ? '#ff6a2b' : '#37d5e6');
    const kpis = zone.kpis.map((k, i) => `
      <div class="kpi-card" style="--kc:${i === 0 ? color : i === 3 ? '#3ee6a6' : '#37d5e6'}">
        <span class="kpi-label">${k.label}</span>
        <div class="kpi-value"><b class="kpi-num" data-val="${k.value}" data-dec="${k.decimals}">${fmt(k.value, k.decimals)}</b><em>${k.unit}</em></div>
        <span class="kpi-hint">${k.hint || ''}</span>
      </div>`).join('');
    const chips = isOv
      ? `<div class="zone-chips">${ZONE_LIST.filter(z => z.key !== 'overview').map(z => `<button class="zone-chip" data-zone="${z.key}" style="--zc:${z.color}"><span class="zc-idx">${z.index}</span><span class="zc-name">${z.name}</span><span class="zc-en">${z.en.split('·')[0].trim()}</span></button>`).join('')}</div>`
      : `<div class="equip-chips">${zone.hotspots.map((id, i) => {
          const eq = zone.equipment[id]; if (!eq) return '';
          return `<button class="equip-chip" data-equip="${id}" style="--zc:${color}">
            <span class="chip-i">${String(i + 1).padStart(2, '0')}</span>
            <span class="chip-body"><b>${eq.name}</b><small>${eq.en}</small></span>
            <span class="chip-live"><b>${eq.live[0].value}<em>${eq.live[0].unit}</em></b><small>定位</small></span>
          </button>`;
        }).join('')}</div>`;
    const steps = zone.steps.map((s, i) => {
      const attr = isOv ? `data-zone="${s.target}"` : (s.equip ? `data-equip="${s.equip}"` : '');
      const tag = attr ? 'button' : 'div';
      return `<${tag} class="pstep${attr ? ' clickable' : ''}" ${attr}>
        <span class="pstep-i">${String(i + 1).padStart(2, '0')}</span>
        <span class="pstep-dot"></span>
        <span class="pstep-body"><b>${s.name}</b><small>${s.en}</small></span>
        <span class="pstep-meta">${s.meta || ''}</span>
        <span class="pstep-state"><i></i>运行</span>
      </${tag}>`;
    }).join('');
    const facts = zone.facts.map(([k, v]) => `<div class="fact-row"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    return `
      <div class="panel-head" style="--ac:${color}">
        <div class="panel-index"><b>${zone.index}</b><small>/ 08</small></div>
        <div class="panel-titles"><span class="eyebrow">${zone.en}</span><h2>${zone.name}</h2></div>
        <span class="status-tag"><i></i>全线运行</span>
      </div>
      <p class="panel-desc">${zone.desc}</p>
      <div class="kpi-grid">${kpis}</div>
      <div class="chart-card" style="--ac:${color}">
        <div class="chart-head"><span>${zone.chart.title}</span><small>${zone.chart.unit}</small></div>
        <div class="chart-body">${sparkline(zone.chart, zone.key)}</div>
        <div class="chart-axis"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>
      </div>
      <div class="section-head"><span>${isOv ? '核心车间' : '关键设备'}</span><small>${isOv ? 'SHOPS' : 'HOTSPOTS · 点击定位'}</small></div>
      ${chips}
      <div class="section-head"><span>${isOv ? '主工艺脉络' : '工艺流程'}</span><small>${isOv ? 'MAIN FLOW' : 'PROCESS FLOW'}</small></div>
      <div class="process-list">${steps}</div>
      <details class="panel-facts">
        <summary><span>工程参数与车间档案</span><small>${zone.facts.length} 项 · ENGINEERING DATA</small></summary>
        <dl>${facts}</dl>
      </details>
      <div class="panel-source"><i></i>MES · SCADA · WMS · EMS 数据融合 <span>全流程动态驱动</span></div>`;
  }

  _animateKpis(zone) {
    const token = ++this.kpiToken;
    const els = [...this.el.panelContent.querySelectorAll('.kpi-num')];
    if (!els.length) return;
    const kpis = zone.kpis;
    const t0 = performance.now(), dur = 850;
    const step = (now) => {
      if (token !== this.kpiToken) return;
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      els.forEach((el, i) => {
        const k = kpis[i]; if (!k) return;
        el.textContent = fmt(k.value * e, k.decimals);
      });
      if (p < 1) requestAnimationFrame(step);
      else els.forEach((el, i) => { const k = kpis[i]; if (k) el.textContent = fmt(k.value, k.decimals); });
    };
    requestAnimationFrame(step);
  }

  _renderDock(zone) {
    const isOv = zone.key === 'overview';
    this.el.processStrip.innerHTML = zone.steps.map((s, i) => {
      const attr = isOv ? `data-zone="${s.target}"` : (s.equip ? `data-equip="${s.equip}"` : '');
      return `${i ? '<span class="dock-link"><i></i></span>' : ''}
        <button class="dock-step${attr ? '' : ' static'}" data-step ${attr} style="--dc:${zone.color || '#ff6a2b'}">
          <span class="dock-dot">${String(i + 1).padStart(2, '0')}</span>
          <span class="dock-text"><b>${s.name}</b><small>${isOv ? s.en : s.meta || s.en}</small></span>
        </button>`;
    }).join('');
  }

  // ---------------- equipment card ----------------
  setEquip(zone, id) {
    const eq = zone.equipment[id]; if (!eq) return;
    this.activeEquip = id;
    this.hotspotEls.forEach((el, k) => el.classList.toggle('active', k === id));
    const live = eq.live.map((l) => `<div class="live-cell"><span>${l.label}</span><b>${l.value}<em>${l.unit || ''}</em></b></div>`).join('');
    const specs = eq.specs.map(([k, v]) => `<div class="spec-row"><span>${k}</span><b>${v}</b></div>`).join('');
    this.el.equipCard.innerHTML = `
      <div class="equip-head" style="--ec:${zone.color || '#ff6a2b'}">
        <div class="equip-titles"><span class="eyebrow">EQUIPMENT FILE · ${zone.index} / ${zone.en}</span><h3>${eq.name}</h3><p>${eq.en}</p></div>
        <button class="equip-x" data-action="close" aria-label="关闭">${ICONS.close}</button>
      </div>
      <div class="equip-tags"><span class="etag accent">${eq.tag}</span><span class="etag ok"><i></i>运行中 · 数据实时</span><span class="etag">1:1 工程模型</span></div>
      <p class="equip-desc">${eq.desc}</p>
      <div class="equip-live">${live}</div>
      <div class="equip-spec-title"><span>技术规格</span><small>SPECIFICATIONS</small></div>
      <div class="equip-specs">${specs}</div>
      <div class="equip-actions">
        <button class="btn-ghost" data-action="back">${ICONS.back}<span>返回${zone.name}</span></button>
        <button class="btn-accent" data-action="focus">${ICONS.target}<span>聚焦设备</span></button>
      </div>`;
    this.el.equipCard.classList.remove('hidden');
  }
  _hideEquipCard() { this.el.equipCard.classList.add('hidden'); this.activeEquip = null; this.hotspotEls.forEach(el => el.classList.remove('active')); }
  clearEquip() { this._hideEquipCard(); }

  // ---------------- screen projection updates ----------------
  updateHotspots(items) {
    for (const it of items) {
      const el = this.hotspotEls.get(it.id); if (!el) continue;
      if (!it.visible) { el.classList.remove('visible'); continue; }
      el.classList.add('visible');
      el.style.transform = `translate3d(${(it.x - 11).toFixed(1)}px, ${(it.y - 11).toFixed(1)}px, 0)`;
      el.classList.toggle('active', it.id === this.activeEquip);
      el.style.zIndex = String(1000 - Math.round(it.dist || 0));
    }
  }
  updateBeacons(items) {
    for (const it of items) {
      const el = this.beaconEls.get(it.key); if (!el) continue;
      if (!it.visible) { el.classList.remove('visible'); continue; }
      el.classList.add('visible');
      el.style.transform = `translate3d(${it.x.toFixed(1)}px, ${it.y.toFixed(1)}px, 0)`;
      el.style.zIndex = String(1000 - Math.round(it.dist || 0));
    }
  }

  // ---------------- controls / banners ----------------
  setMode(cutaway) {
    const s = this.el.btnMode.querySelector('span'); if (s) s.textContent = cutaway ? '剖视模式 · 隐去屋顶' : '实景模式 · 完整屋顶';
    this.el.btnMode.classList.toggle('is-on', cutaway);
    this.el.btnMode.title = cutaway ? '当前：剖视模式（屋面/围护已隐去以展示产线）— 点击或按 M 切换实景，显示完整屋顶与光伏' : '当前：实景模式（完整立面、屋顶光伏与园区）— 点击或按 M 切回剖视内景';
  }
  setTime(mode) {
    const label = { day: '日间', dusk: '黄昏', night: '夜间' }[mode] || '日间';
    const s = this.el.btnTime.querySelector('span'); if (s) s.textContent = label;
    this.el.btnTime.dataset.time = mode;
  }
  setSound(on) { this.el.btnSound.classList.toggle('is-on', !!on); }
  setTourActive(on) {
    this.tourOn = on;
    this.el.tourBanner.classList.toggle('hidden', !on);
    this.el.btnTour.classList.toggle('is-on', on);
    const s = this.el.btnTour.querySelector('span'); if (s) s.textContent = on ? '退出巡览' : '自动巡览';
  }
  updateTour(idx, total, zone, progress) {
    this.el.tourIndex.textContent = String(idx + 1).padStart(2, '0') + ' / ' + String(total).padStart(2, '0');
    this.el.tourTitle.textContent = zone.name;
    this.el.tourSub.textContent = zone.en + '  ·  ' + zone.tagline;
    this.el.tourBar.style.width = Math.max(0, Math.min(1, progress)) * 100 + '%';
  }
  toast(text, ms = 2600) {
    const t = this.el.toast; if (!t) return;
    t.textContent = text; t.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }
}
