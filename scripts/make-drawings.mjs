import fs from 'node:fs';
fs.mkdirSync('docs/drawings', { recursive: true });

// ============================================================ PLANT LAYOUT BLUEPRINT
{
  const W = 1400, H = 800;
  const X = (x) => +(66 + (x + 580) * 0.955).toFixed(1);
  const Y = (z) => +(62 + (z + 390) * 0.86).toFixed(1);
  const rect = (x0, z0, x1, z1, fill, stroke = 'none', sw = 1, rx = 0, extra = '') => `<rect x="${X(x0)}" y="${Y(z0)}" width="${((x1 - x0) * 0.955).toFixed(1)}" height="${((z1 - z0) * 0.86).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" rx="${rx}" ${extra}/>`;
  const txt = (x, z, s, size = 12, fill = '#e8f1fa', anchor = 'middle', weight = 600, extra = '') => `<text x="${X(x)}" y="${Y(z)}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}" font-family="Barlow Condensed, Microsoft YaHei, sans-serif" ${extra}>${s}</text>`;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <pattern id="grid" width="47.75" height="43" patternUnits="userSpaceOnUse"><path d="M47.75 0H0V43" fill="none" stroke="rgba(120,170,220,.09)" stroke-width="1"/></pattern>
    <pattern id="gridM" width="238.75" height="215" patternUnits="userSpaceOnUse"><path d="M238.75 0H0V215" fill="none" stroke="rgba(120,170,220,.18)" stroke-width="1"/></pattern>
    <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="rgba(255,255,255,.10)" stroke-width="2"/></pattern>
    <marker id="arr" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 8 4 0 8Z" fill="#ffb36b"/></marker>
    <marker id="dim" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 1 8 4 0 7Z" fill="#7fd8e6"/></marker>
    <style>
      .road{fill:#1d2a37;stroke:#2b3d50;stroke-width:.8}
      .dash{stroke:#8ea4b8;stroke-width:1;stroke-dasharray:9 9;fill:none;opacity:.75}
      .roadline{stroke:#f0c24a;stroke-width:1.2;stroke-dasharray:12 10;fill:none;opacity:.7}
      .bld{stroke-width:1.6}
      .label{font-family:'Barlow Condensed','Microsoft YaHei',sans-serif}
      .dimtxt{font-family:'JetBrains Mono',Consolas,monospace;font-size:11px;fill:#8fe2ee}
      .small{font-family:'JetBrains Mono',Consolas,monospace;font-size:9px;fill:#8fa9c0;letter-spacing:.06em}
    </style>
  </defs>
  <rect width="${W}" height="${H}" fill="#07121d"/>
  <rect x="24" y="24" width="${W - 48}" height="${H - 48}" fill="url(#grid)" stroke="#2a4560" stroke-width="1.5"/>
  <rect x="24" y="24" width="${W - 48}" height="${H - 48}" fill="url(#gridM)"/>
  <rect x="24" y="24" width="${W - 48}" height="${H - 48}" fill="none" stroke="#3a607f" stroke-width="2"/>
  <!-- corner ticks -->
  <path d="M24 56V24h36M${W - 60} 24h36v32M24 ${H - 56}v32h36M${W - 60} ${H - 24}h36v-32" stroke="#6bd2e2" stroke-width="2" fill="none"/>
  <!-- SITE BOUNDARY -->
  ${rect(-580, -390, 780, 390, 'rgba(34,70,72,.16)', '#3d7c82', 1.6, 2, 'stroke-dasharray="14 6"')}
  <!-- PROVING GROUND FIELD -->
  ${rect(280, 132, 756, 346, 'rgba(48,104,74,.42)', 'rgba(111,190,150,.35)', 1)}
  <!-- LAWN / CAMPUS -->
  ${rect(-558, 114, -424, 148, 'rgba(48,104,74,.32)')}${rect(-396, 114, 246, 148, 'rgba(48,104,74,.32)')}
  ${rect(-558, 242, -434, 346, 'rgba(180,170,150,.18)', 'rgba(200,190,170,.35)', 1)}
  <!-- ROADS -->
  ${rect(-578, 348, 772, 364, 'url(#none)', 'none')}
  <g>
    ${rect(-578, 348, 772, 364, '#1d2a37', '#2b3d50', .8)}
    ${rect(-578, -376, 772, -360, '#1d2a37', '#2b3d50', .8)}
    ${rect(-574, -376, -558, 348, '#1d2a37', '#2b3d50', .8)}
    ${rect(754, -376, 770, 348, '#1d2a37', '#2b3d50', .8)}
    ${rect(-558, 96, 754, 112, '#1d2a37', '#2b3d50', .8)}
    ${rect(-558, -120, 754, -104, '#1d2a37', '#2b3d50', .8)}
    ${rect(-422, 112, -398, 348, '#243342', '#36506a', 1)}
    ${rect(-1100, 397, 1300, 417, '#16222f', '#26394c', .8, 0, 'transform="translate(-16,0)"')}
    ${rect(-398, -360, -132, -252, '#1b2836', '#2b3d50', .8)}
    ${rect(-398, -252, 486, -240, '#1d2a37', '#2b3d50', .8)}
    ${rect(-120, -350, 476, -256, '#1a2633', '#2b3d50', .8)}
    ${rect(486, -250, 596, -120, '#1b2836', '#2b3d50', .8)}
    ${rect(600, -120, 752, 100, '#1b2836', '#2b3d50', .8)}
    ${rect(-238, 150, 238, 306, '#1b2836', '#2b3d50', .8)}
    ${rect(-412, 124, -408, 344, 'rgba(48,104,74,.65)')}
  </g>
  <g class="roadline">
    <path d="M${X(-560)} ${Y(356)}H${X(760)}"/><path d="M${X(-560)} ${Y(-368)}H${X(740)}"/><path d="M${X(-558)} ${Y(104)}H${X(750)}"/><path d="M${X(-558)} ${Y(-112)}H${X(750)}"/><path d="M${X(-410)} ${Y(126)}V${Y(342)}"/>
  </g>
  <g class="dash"><path d="M${X(-558)} ${Y(336)}H${X(650)}"/><path d="M${X(-395)} ${Y(-24)}V${Y(-358)}"/></g>
  <!-- CAMPUS PARKING SOLAR CARPORT LINES -->
  ${[170, 250].map(zc => rect(-220, zc - 6.2, 220, zc + 6.2, 'rgba(63,140,255,.22)', 'rgba(90,170,255,.55)', 1)).join('')}
  <!-- TEST TRACK -->
  <ellipse cx="${X(510)}" cy="${Y(240)}" rx="${(210 * 0.955).toFixed(1)}" ry="${(86 * 0.86).toFixed(1)}" fill="none" stroke="#3d4b5b" stroke-width="19"/>
  <ellipse cx="${X(510)}" cy="${Y(240)}" rx="${(210 * 0.955).toFixed(1)}" ry="${(86 * 0.86).toFixed(1)}" fill="none" stroke="#f1f4f7" stroke-width="1.2" stroke-dasharray="14 13" opacity=".85"/>
  <path d="M${X(400)} ${Y(236)} C ${X(430)} ${Y(196)}, ${X(520)} ${Y(180)}, ${X(590)} ${Y(190)} S ${X(658)} ${Y(216)}, ${X(650)} ${Y(248)} S ${X(600)} ${Y(284)}, ${X(530)} ${Y(285)} S ${X(440)} ${Y(270)}, ${X(404)} ${Y(252)}" fill="none" stroke="#3d4b5b" stroke-width="10"/>
  <path d="M${X(400)} ${Y(236)} C ${X(430)} ${Y(196)}, ${X(520)} ${Y(180)}, ${X(590)} ${Y(190)} S ${X(658)} ${Y(216)}, ${X(650)} ${Y(248)} S ${X(600)} ${Y(284)}, ${X(530)} ${Y(285)} S ${X(440)} ${Y(270)}, ${X(404)} ${Y(252)}" fill="none" stroke="#f1f4f7" stroke-width="1" stroke-dasharray="8 8" opacity=".8"/>
  <circle cx="${X(552)}" cy="${Y(242)}" r="${(12 * 0.92).toFixed(1)}" fill="#36434f" stroke="#e7eef5" stroke-width="1.4"/>
  <rect x="${X(486)}" y="${Y(184)}" width="${(38 * 0.955).toFixed(1)}" height="9" fill="#2a78a8" opacity=".85"/>
  <!-- ZONE FOOTPRINTS -->
  ${rect(-430, -100, -250, 90, 'rgba(255,138,61,.24)', '#ff8a3d', 1.8, 2)}${rect(-430, -100, -250, -90, '#ff8a3d', 'none')}
  ${rect(-238, -100, 20, 90, 'rgba(255,106,43,.24)', '#ff6a2b', 1.8, 2)}${rect(-238, -100, 20, -90, '#ff6a2b', 'none')}
  ${rect(32, -100, 222, 90, 'rgba(69,184,255,.22)', '#45b8ff', 1.8, 2)}${rect(32, -100, 222, -90, '#45b8ff', 'none')}
  ${rect(234, -100, 474, 90, 'rgba(255,181,71,.22)', '#ffb547', 1.8, 2)}${rect(234, -100, 474, -90, '#ffb547', 'none')}
  ${rect(486, -100, 592, 90, 'rgba(255,207,90,.2)', '#ffcf5a', 1.8, 2)}${rect(486, -100, 592, -90, '#ffcf5a', 'none')}
  ${rect(-560, -246, -398, -126, 'rgba(73,212,138,.2)', '#49d48a', 1.8, 2)}${rect(-560, -246, -398, -236, '#49d48a', 'none')}
  ${rect(-386, -252, -140, -126, 'rgba(93,169,255,.2)', '#5da9ff', 1.8, 2)}${rect(-386, -252, -140, -242, '#5da9ff', 'none')}
  ${rect(44, -236, 216, -126, 'rgba(62,230,166,.2)', '#3ee6a6', 1.8, 2)}${rect(44, -236, 216, -226, '#3ee6a6', 'none')}
  ${rect(-128, -236, 32, -126, 'rgba(200,215,230,.14)', '#a8c1d8', 1.5, 2)}
  ${rect(228, -236, 302, -126, 'rgba(200,215,230,.12)', '#9db7cf', 1.3, 1)}${rect(310, -236, 384, -126, 'rgba(200,215,230,.12)', '#9db7cf', 1.3, 1)}${rect(392, -236, 466, -126, 'rgba(200,215,230,.12)', '#9db7cf', 1.3, 1)}
  ${rect(-552, 154, -460, 236, 'rgba(232,213,183,.18)', '#e0c9a3', 1.6, 2)}
  ${rect(-388, 154, -262, 246, 'rgba(190,150,105,.2)', '#c89a67', 1.6, 2)}
  ${rect(-474, -148, -452, -133, 'rgba(73,212,138,.3)', '#49d48a', 1.2)}
  ${rect(-438, -154, -408, -142, 'rgba(73,212,138,.26)', '#49d48a', 1)}
  <!-- INTERNAL ZONE EQUIPMENT MARKERS -->
  ${[-391, -364, -337, -310, -283].map((x, i) => rect(x - 6.2, -51, x + 6.2, -33, i === 0 ? 'rgba(255,255,255,.32)' : 'rgba(255,255,255,.18)', 'rgba(255,255,255,.45)', .8, 1)).join('')}
  ${[-180, -136, -92, -48, -4].map(x => rect(x - 9.5, 22, x + 9.5, 42, 'none', 'rgba(255,255,255,.4)', .8, 2, 'stroke-dasharray="4 3"')).join('')}
  ${[50, 78, 100.5, 117.5, 133.5, 149.5, 165.5, 181.5, 199.7].map((x, i) => rect(x - (i === 0 || i === 1 ? 11 : 6.2), 20, x + (i === 0 || i === 1 ? 11 : 6.2), 44, 'none', 'rgba(255,255,255,.42)', .8, 1)).join('')}
  ${[272, 302, 338, 366, 400, 430, 450].map(x => rect(x - 5.5, 11, x + 5.5, 25, 'none', 'rgba(255,255,255,.42)', .8, 2, 'stroke-dasharray="4 3"')).join('')}
  ${[76, 112, 140, 168, 194].map(x => rect(x - 6, -176, x + 6, -150, 'none', 'rgba(255,255,255,.4)', .8, 1)).join('')}
  ${rect(-376, -239, -171, -151, 'none', 'rgba(255,255,255,.34)', .8, 0, 'stroke-dasharray="4 4"')}
  ${[501, 525, 548, 574].map(x => rect(x - 6.5, 13, x + 6.5, 27, 'none', 'rgba(255,255,255,.42)', .8, 1, 'stroke-dasharray="4 3"')).join('')}
  ${rect(-552, -242, -512, -200, 'rgba(69,160,230,.3)', 'rgba(160,220,255,.6)', .8, 1)}${rect(-553, -192, -501, -160, 'rgba(36,103,179,.32)', 'rgba(140,200,255,.5)', .8, 1)}
  ${rect(-496, -242, -448, -210, 'rgba(36,103,179,.3)', 'rgba(140,200,255,.5)', .8, 1)}
  <circle cx="${X(-482)}" cy="${Y(-187)}" r="${(10 * 0.92).toFixed(1)}" fill="rgba(45,136,168,.45)" stroke="#6fd2ea" stroke-width="1"/>
  ${rect(-470, -202, -449, -173, 'rgba(45,136,168,.4)', '#6fd2ea', .8)}
  <!-- wind turbines -->
  ${[[-540, -318], [-460, -322]].map(([wx, wz]) => `<g transform="translate(${X(wx)},${Y(wz)})"><circle r="11" fill="none" stroke="#d7e8f3" stroke-width="1.2" opacity=".8"/><path d="M0-11V0M0 0l-8-8M0 0l9 3" stroke="#f2f8fc" stroke-width="1.6"/><circle r="2.2" fill="#ff7a3d"/></g>`).join('')}
  <!-- EV charging bays + finished yard rows -->
  ${[502, 522, 542, 562, 582].map(x => rect(x - 1.2, -212, x + 1.2, -188, 'rgba(160,220,255,.25)', 'rgba(160,220,255,.5)', .6)).join('')}
  ${[618, 634, 664, 680, 712].map(x => rect(x - 2.5, -108, x + 2.5, 88, 'rgba(220,230,240,.10)', 'rgba(220,230,240,.22)', .5)).join('')}
  <!-- LABELS -->
  ${txt(-340, -72, '01', 26, '#ffb27d', 'middle', 800)}${txt(-340, -52, '冲压车间', 16, '#fff', 'middle', 700)}${txt(-340, -35, 'STAMPING SHOP · 180 × 190 m', 8.5, '#ffcfae', 'middle', 500)}
  ${txt(-109, -72, '02', 26, '#ffa57c', 'middle', 800)}${txt(-109, -52, '焊装车间', 16, '#fff', 'middle', 700)}${txt(-109, -35, 'BODY SHOP · 258 × 190 m', 8.5, '#ffcfae', 'middle', 500)}
  ${txt(127, -72, '03', 26, '#86d5ff', 'middle', 800)}${txt(127, -52, '涂装车间', 16, '#fff', 'middle', 700)}${txt(127, -35, 'PAINT SHOP · 190 × 190 m', 8.5, '#bfe6ff', 'middle', 500)}
  ${txt(354, -72, '04', 26, '#ffd486', 'middle', 800)}${txt(354, -52, '总装车间', 16, '#fff', 'middle', 700)}${txt(354, -35, 'GENERAL ASSEMBLY · 240 × 190 m', 8.5, '#ffe5b6', 'middle', 500)}
  ${txt(539, -86, '07 质量中心', 12.5, '#ffe28c', 'middle', 700)}${txt(539, 62, 'QUALITY · EOL', 8.5, '#ffeab4')}
  ${txt(-479, -222, '08 能源中心', 12.5, '#8ff0c4', 'middle', 700)}${txt(-479, -207, 'ENERGY CENTER', 8, '#a8f5d4')}
  ${txt(-263, -226, '06 物流中心 · ASRS 32 m', 13.5, '#9bcaff', 'middle', 700)}${txt(-263, -212, '6 AISLES / 22,680 PALLETS / 6 STACKER CRANES', 7.5, '#b8daff')}
  ${txt(130, -216, '05 三电车间', 12.5, '#7ff0c2', 'middle', 700)}${txt(130, -203, 'BATTERY PACK + E-DRIVE', 7.5, '#a8f5d4')}
  ${txt(-48, -218, 'AETHER R&D CENTER · 研发验证中心', 9.5, '#c9daeb', 'middle', 600)}${txt(-48, -160, '4F · LABS · ENGINEERING', 7.5, '#90a9c1')}
  ${txt(265, -216, 'SUPPLIER PARK', 10, '#c9daeb', 'middle', 600)}${txt(348, -216, 'SEATECH · VOLTAX · LUMEN', 7.5, '#90a9c1')}
  ${txt(540, -218, 'EV TRUCK CHARGE', 8.5, '#9fe8d0', 'middle', 600)}${txt(678, -117, 'FINISHED VEHICLE YARD · 整车发运', 10.5, '#d7e3ee', 'middle', 600)}
  ${txt(-239, 330, 'AETHER EXPERIENCE CENTER · 品牌体验中心', 11, '#ffe3c4', 'start', 700)}
  ${txt(-239, 344, 'VISITOR PLAZA · REFLECTING POOL · FLAG POLES', 7.5, '#d9b896', 'start', 500)}
  ${txt(-325, 318, 'AETHER COMMONS · 员工中心', 10.5, '#e8c59e', 'middle', 700)}
  ${txt(0, 160, 'EMPLOYEE PARKING + 4.4 MWp SOLAR CARPORT · 光伏车棚', 8.8, '#b6cde2', 'middle', 600)}
  ${txt(0, 236, '132 BAYS / ROW · 3 ROWS · EV CHARGERS', 7.2, '#8ea9c1')}
  ${txt(520, 296, 'HIGH-SPEED OVAL 1.1 km · 160 km/h · 0.8 g', 9.5, '#e7f1f9', 'middle', 600)}
  ${txt(520, 309, 'HANDLING & BRAKING COURSE  /  WET BRAKING  /  SKID PAD  /  COBBLESTONE', 7.2, '#bfe0ea')}
  ${txt(430, 151, '▲ START / FINISH GANTRY · AETHER PROVING GROUND', 7.5, '#ffffff', 'middle', 600)}
  ${txt(-448, 372, 'MAIN GATE · 主入口', 9.5, '#ffcfae', 'start', 700)}
  ${txt(-500, -310, 'LOGISTICS GATE', 7.5, '#ffcfae', 'start', 600)}${txt(700, -14, 'EAST GATE', 7.5, '#ffcfae', 'end', 600)}
  <!-- material flow arrows -->
  <g stroke="#ffb36b" stroke-width="3" fill="none" marker-end="url(#arr)" opacity=".9">
    <path d="M${X(-250)} ${Y(-34)}H${X(-238)}"/><path d="M${X(20)} ${Y(-34)}H${X(32)}"/><path d="M${X(222)} ${Y(-34)}H${X(234)}"/><path d="M${X(474)} ${Y(-34)}H${X(486)}"/>
  </g>
  <g stroke="#6fe0c0" stroke-width="2.2" fill="none" stroke-dasharray="6 4" marker-end="url(#arr)" opacity=".85">
    <path d="M${X(-140)} ${Y(-112)}H${X(-200)}V${Y(-100)}"/><path d="M${X(216)} ${Y(-150)}H${X(250)}V${Y(-100)}"/>
  </g>
  <!-- DIMENSION LINES -->
  <g stroke="#7fd8e6" stroke-width="1" fill="none" marker-start="url(#dim)" marker-end="url(#dim)">
    <path d="M${X(-580)} 42H${X(780)}" transform="translate(0,0)"/>
    <path d="M40 ${Y(-390)}V${Y(390)}"/>
  </g>
  <rect x="${X(-130) - 24}" y="30" width="128" height="20" fill="#07121d"/><text x="${X(-130)}" y="44" class="dimtxt" text-anchor="middle">SITE WIDTH 1,360 m</text>
  <rect x="18" y="${Y(0) - 22}" width="90" height="18" fill="#07121d" transform="rotate(-90 40 ${Y(0)})"/><text x="40" y="${Y(0)}" class="dimtxt" text-anchor="middle" transform="rotate(-90 48 ${Y(0)})">SITE DEPTH 780 m</text>
  <!-- TITLE BLOCK -->
  <g>
    <rect x="30" y="640" width="292" height="128" fill="rgba(5,12,20,.92)" stroke="#315577" stroke-width="1.2"/>
    <rect x="30" y="640" width="6" height="128" fill="#ff6a2b"/>
    <text x="50" y="666" font-size="19" fill="#ffffff" font-weight="800" class="label">AETHER MOTORS · PLANT 01</text>
    <text x="50" y="684" font-size="12" fill="#9fc4da" class="label">华东零碳旗舰工厂 · 总平面布置图 / SITE MASTERPLAN</text>
    <line x1="50" y1="694" x2="306" y2="694" stroke="#2f4f6d"/>
    <text x="50" y="711" class="small">DWG NO. AET-P01-ARC-001   REV. C</text>
    <text x="50" y="726" class="small">SCALE 1:2000 @ A3   GRID 50 m   UNITS: METRES</text>
    <text x="50" y="741" class="small">AREA 1.06 km²  /  CAPACITY 300,000 UNITS/YR</text>
    <text x="50" y="756" class="small">PROJECTION: PLAN (X EAST / Z SOUTH)  ·  2026-12</text>
  </g>
  <!-- LEGEND -->
  <g transform="translate(980,648)">
    <rect width="384" height="120" fill="rgba(5,12,20,.92)" stroke="#315577" stroke-width="1.2"/>
    <text x="14" y="21" font-size="12" fill="#ffffff" font-weight="700" class="label">LEGEND · 图例</text>
    <g class="small" font-size="9.5">
      <rect x="14" y="32" width="18" height="9" fill="rgba(255,138,61,.3)" stroke="#ff8a3d"/><text x="40" y="41">工艺车间 PRODUCTION SHOP</text>
      <rect x="14" y="48" width="18" height="9" fill="rgba(93,169,255,.3)" stroke="#5da9ff"/><text x="40" y="57">物流 / 配套 LOGISTICS / SUPPLIER</text>
      <rect x="14" y="64" width="18" height="9" fill="rgba(73,212,138,.3)" stroke="#49d48a"/><text x="40" y="73">能源 / 三电 ENERGY / E-POWERTRAIN</text>
      <rect x="14" y="80" width="18" height="9" fill="#1d2a37" stroke="#3b5672"/><text x="40" y="89">道路 / 硬质铺装 ROAD / HARDSTAND</text>
      <line x1="14" y1="100" x2="32" y2="100" stroke="#ffb36b" stroke-width="3"/><text x="40" y="104">主工艺物流 MAIN PROCESS FLOW</text>
      <line x1="196" y1="100" x2="214" y2="100" stroke="#6fe0c0" stroke-width="2.4" stroke-dasharray="5 3"/><text x="222" y="104">JIT / 电池输送廊 SKY-BRIDGE</text>
      <circle cx="202" cy="38" r="6" fill="none" stroke="#d7e8f3"/><text x="222" y="41">2 × 2.5 MW WIND TURBINES</text>
      <line x1="188" y1="55" x2="222" y2="55" stroke="#6bd2e2" stroke-width="1.2" stroke-dasharray="8 4"/><text x="228" y="58">用地红线 SITE FENCE</text>
    </g>
  </g>
  <!-- NORTH ARROW -->
  <g transform="translate(1338,64)">
    <circle r="24" fill="rgba(5,12,20,.8)" stroke="#3d6688"/>
    <path d="M0-17 7 6 0 1-7 6Z" fill="#6bd2e2"/>
    <text x="12" y="-8" font-size="12" fill="#9fdcf0" class="label" font-weight="700">N</text>
  </g>
  ${'</svg>'}`;
  fs.writeFileSync('docs/drawings/plant-layout.svg', s.replace(/&(?!amp;|lt;|gt;|quot;|#)/g,'&amp;'));
}

// ============================================================ PROCESS FLOW DIAGRAM
{
  const W = 1400, H = 860;
  const laneX = 24, laneW = 1352;
  const lanes = [
    { y: 82, h: 118, name: '01 冲压', en: 'STAMPING', color: '#ff8a3d', steps: [
      ['钢卷入库', 'COIL STORAGE', '32 t × Φ2.1 m', '5 组鞍座 · 2 × 50 t 行车'],
      ['开卷 · 矫直 · 落料', 'COIL FEED / BLANKING', '0–120 m/min', '激光测长 ±0.15 mm/m'],
      ['拆垛上料', 'DESTACK', '16 spm', '真空吸盘 · 双工位'],
      ['拉延 P1', 'DRAWING · 2500T', '25,000 kN 伺服', '4 × 380 kW 直驱'],
      ['修边 / 翻边 P2–P5', 'TRIM / FLANGE', '4 × 1200T', '横杆机器人同步传输'],
      ['成品件缓存', 'WIP BUFFER', '1,240 件', 'FIFO · 发往焊装 16 件/min'],
    ]},
    { y: 210, h: 118, name: '02 焊装', en: 'BODY SHOP · BIW', color: '#ff6a2b', steps: [
      ['地板总成', 'UNDERBODY', '128 焊点 / 车', '4 台点焊机器人 · 伺服焊钳'],
      ['侧围合拼', 'MAIN FRAMING', '28 台机器人', '64 套气动夹具 · 58 JPH'],
      ['主拼补焊', 'FRAMING B', '±0.05 mm', '中频点焊 · 100% 监测'],
      ['顶盖激光飞行焊', 'LASER ROOF', '6 条焊缝 · 4.8 m/min', '6 kW 光纤激光 · 视觉跟踪'],
      ['开闭件装配', 'CLOSURES', '4 门 2 盖', '铰链自动拧紧'],
      ['在线蓝光测量', 'METROLOGY', '1,200 测点 / 车', '±0.05 mm · 数据回传 MES'],
    ]},
    { y: 338, h: 118, name: '03 涂装', en: 'PAINT SHOP', color: '#45b8ff', steps: [
      ['锆化前处理', 'PRETREATMENT', '9 槽逆流 · 45 °C', '膜重 30–60 mg/m²'],
      ['阴极电泳 360°', 'E-COAT', '28 °C · 18–22 μm', '320 V · 360° 翻转'],
      ['电泳烘烤', 'E-COAT OVEN', '165 °C × 25 min', 'RTO 余热回用'],
      ['密封胶 + 底漆', 'SEALANT / PRIMER', 'PVC · 8 台机器人', 'ISO 7 微正压喷房'],
      ['色漆 + 清漆', 'BASE / CLEAR COAT', '6 色 · 55,000 rpm', '水性 3C1B · 膜厚 118 μm'],
      ['面漆固化 + 精检', 'CURING / INSPECT', '140 °C × 30 min', '色差 ΔE ≤ 0.8'],
    ]},
    { y: 466, h: 118, name: '04 总装', en: 'GENERAL ASSEMBLY', color: '#ffb547', steps: [
      ['内饰线', 'TRIM', '42 工位 · 线束/座椅', 'JIS 排序供给 · 线速 0.48 m/min'],
      ['仪表台合装', 'COCKPIT', '8 轴同步拧紧', '3D 视觉 ±0.3 mm'],
      ['底盘预装', 'CHASSIS PREP', '制动/冷却管路', 'AGV 线边配送'],
      ['电池合装', 'MARRIAGE', '2,600 kg 双举升', '77 / 100 kWh 兼容 · ±1.0 mm'],
      ['风挡玻璃', 'GLASS', '全景天幕 · 真空 -82 kPa', '3D 视觉涂胶 · ±0.5 mm'],
      ['轮胎 + 下线 EOL', 'TIRE / EOL', '140 N·m × 20 螺栓', '扭矩/转角上传 MES · 58 JPH'],
    ]},
    { y: 594, h: 118, name: '05 质量', en: 'QUALITY & PROVING GROUND', color: '#ffcf5a', steps: [
      ['淋雨密封', 'WATER TEST', '28 L/(min·m²) × 12 min', '64 喷嘴 · 360°'],
      ['底盘测功机', 'DYNO', '2 × 250 kW · 200 km/h', '能量回馈 ≥85%'],
      ['灯光隧道', 'LIGHT TUNNEL', '1,200 lx · 6500 K', '9 组相机 · 45 s AI 全检'],
      ['ADAS 标定', 'ADAS CAL', '13 传感器', '静态目标板 + 激光跟踪'],
      ['高速环道', 'HIGH-SPEED OVAL', '1.1 km · 160 km/h', '0.8 g 侧向加速度'],
      ['操控与制动路', 'HANDLING', '8 种附着路面', '湿滑 μ0.3 / 低附 / 比利时路'],
    ]},
  ];
  const sx = (i) => 152 + i * 199;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <pattern id="pgrid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="rgba(120,170,220,.06)" stroke-width="1"/></pattern>
    <marker id="pa" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 8 4 0 8Z" fill="#9fb9cf"/></marker>
    <marker id="pa2" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 8 4 0 8Z" fill="#49d48a"/></marker>
    <style>
      .ft{font-family:'Barlow Condensed','Microsoft YaHei',sans-serif}
      .fm{font-family:'JetBrains Mono',Consolas,monospace}
      .cn{font-family:'Microsoft YaHei','PingFang SC',sans-serif}
    </style>
  </defs>
  <rect width="${W}" height="${H}" fill="#07121d"/>
  <rect width="${W}" height="${H}" fill="url(#pgrid)"/>
  <rect x="24" y="24" width="${W - 48}" height="${H - 48}" fill="none" stroke="#2d4d6b" stroke-width="1.5"/>
  <rect x="24" y="24" width="6" height="44" fill="#ff6a2b"/>
  <text x="46" y="48" class="ft" font-size="25" font-weight="800" fill="#fff">AETHER MOTORS · END-TO-END PROCESS FLOW</text>
  <text x="46" y="64" class="ft" font-size="11.5" fill="#8fb1c9" letter-spacing=".1em">全流程工艺 / 物流 / 能源 / 数字线程总图  ·  DWG NO. AET-P01-PFD-002  ·  REV. C</text>
  <text x="${W - 44}" y="46" text-anchor="end" class="fm" font-size="10" fill="#6f90a9">1 UNIT = 1 METRE  ·  CAPACITY 300,000 UNITS/YR</text>
  <text x="${W - 44}" y="62" text-anchor="end" class="fm" font-size="10" fill="#6f90a9">TAKT 58 JPH  ·  TWO SHIFTS  ·  ZERO CARBON PLANT 01</text>
  <!-- input / output arrow markers -->
  <!-- LANES -->`;
  lanes.forEach((ln, li) => {
    const y = ln.y;
    s += `<rect x="${laneX}" y="${y}" width="${laneW}" height="${ln.h}" rx="10" fill="rgba(10,20,31,.72)" stroke="rgba(255,255,255,.07)"/>`;
    s += `<rect x="${laneX}" y="${y}" width="128" height="${ln.h}" rx="10" fill="rgba(255,255,255,.035)"/>`;
    s += `<rect x="${laneX}" y="${y}" width="4" height="${ln.h}" fill="${ln.color}"/>`;
    s += `<text x="44" y="${y + 36}" class="ft" font-size="21" font-weight="800" fill="${ln.color}">${ln.name}</text>`;
    const parts = ln.en.split(' · ');
    s += `<text x="44" y="${y + 54}" class="ft" font-size="8.8" font-weight="700" fill="#c6d8e8" letter-spacing=".05em">${parts[0]}</text>`;
    if (parts[1]) s += `<text x="44" y="${y + 68}" class="fm" font-size="8.5" fill="#7e9ab2">${parts[1]}</text>`;
    s += `<text x="44" y="${y + 94}" class="fm" font-size="8" fill="#6f8aa3">STAGE 0${li + 1} / 05</text>`;
    s += `<rect x="44" y="${y + 101}" width="88" height="2" fill="${ln.color}" opacity=".55"/>`;
    // nodes
    ln.steps.forEach((st, i) => {
      const x = sx(i), w = 172, h = 86, ny = y + 16;
      const cy = ny + h / 2;
      s += `<rect x="${x}" y="${ny}" width="${w}" height="${h}" rx="8" fill="rgba(8,16,26,.92)" stroke="${ln.color}" stroke-opacity=".45" stroke-width="1.2"/>`;
      s += `<rect x="${x}" y="${ny}" width="${w}" height="3" rx="1.5" fill="${ln.color}" opacity=".85"/>`;
      s += `<circle cx="${x + 16}" cy="${ny + 20}" r="9" fill="${ln.color}" fill-opacity=".18" stroke="${ln.color}" stroke-width="1"/>`;
      s += `<text x="${x + 16}" y="${ny + 23.5}" text-anchor="middle" class="fm" font-size="8" fill="${ln.color}">${String(i + 1).padStart(2, '0')}</text>`;
      s += `<text x="${x + 31}" y="${ny + 24}" class="cn" font-size="12.5" font-weight="700" fill="#ffffff">${st[0]}</text>`;
      s += `<text x="${x + 12}" y="${ny + 41}" class="ft" font-size="9" font-weight="600" fill="${ln.color}" letter-spacing=".07em">${st[1]}</text>`;
      s += `<line x1="${x + 12}" y1="${ny + 48}" x2="${x + w - 12}" y2="${ny + 48}" stroke="rgba(255,255,255,.08)"/>`;
      s += `<text x="${x + 12}" y="${ny + 62}" class="fm" font-size="9" fill="#e4eef7">${st[2]}</text>`;
      s += `<text x="${x + 12}" y="${ny + 76}" class="cn" font-size="8.5" fill="#8ba6bd">${st[3]}</text>`;
      if (i < ln.steps.length - 1) {
        s += `<line x1="${x + w + 2}" y1="${cy}" x2="${x + 196}" y2="${cy}" stroke="#8ea9c0" stroke-width="1.4" marker-end="url(#pa)"/>`;
      }
    });
    // output tag at lane right
  });
  // ---------- supporting lanes bottom
  const y0 = 724;
  // Logistics lane
  s += `<rect x="24" y="${y0}" width="666" height="108" rx="10" fill="rgba(10,20,314,.72)" stroke="rgba(93,169,255,.28)" fill-opacity=".9"/>
  <rect x="24" y="${y0}" width="4" height="108" fill="#5da9ff"/>
  <text x="42" y="${y0 + 24}" class="ft" font-size="15" font-weight="800" fill="#8fc4ff">JIT / JIS 物流与三电流 · LOGISTICS &amp; E-POWERTRAIN</text>`;
  // fix fill typo via replacement later
  const flowItems = [
    ['循环取货 / 到货预约', 'MILK-RUN + RFID', '6 月台 · 18 min/车'],
    ['ASRS 立体库', '6 巷道 × 12 排 × 9 层', '22,680 托位 · 240 托/h'],
    ['WMS 波次拣配', '2 h 滚动波次 · JIS 排序', '库存准确率 99.99%'],
    ['电池模组装配', '12 模组 · 涂胶 · 视觉复核', '45 s / 包 · 洁净 ISO 8'],
    ['激光焊接 + 气密 EOL', '12 台激光焊机 · 8 道检测', '泄漏 ≤ 50 Pa/min · 99.6%'],
  ];
  flowItems.forEach((it, i) => {
    const x = 142 + i * 108, w = 98;
    s += `<rect x="${x}" y="${y0 + 36}" width="${w}" height="60" rx="6" fill="rgba(8,16,26,.9)" stroke="rgba(93,169,255,.42)"/>`;
    s += `<text x="${x + 8}" y="${y0 + 52}" class="cn" font-size="10" font-weight="700" fill="#eaf3fb">${it[0]}</text>`;
    s += `<text x="${x + 8}" y="${y0 + 65}" class="fm" font-size="7" fill="#8fb8df">${it[1]}</text>`;
    s += `<text x="${x + 8}" y="${y0 + 79}" class="cn" font-size="7.5" fill="#94abc0">${it[2]}</text>`;
    if (i < flowItems.length - 1) s += `<line x1="${x + w + 1}" y1="${y0 + 66}" x2="${x + 107}" y2="${y0 + 66}" stroke="#5da9ff" stroke-width="1.2" marker-end="url(#pa)"/>`;
  });
  // Energy lane
  s += `<rect x="706" y="${y0}" width="670" height="108" rx="10" fill="rgba(10,20,31,.72)" stroke="rgba(73,212,138,.28)"/>
  <rect x="706" y="${y0}" width="4" height="108" fill="#49d48a"/>
  <text x="724" y="${y0 + 24}" class="ft" font-size="15" font-weight="800" fill="#7fe9bc">能源 · 环境 · 数字线程 · ENERGY / ENVIRONMENT / DIGITAL THREAD</text>`;
  const enItems = [
    ['绿电输入', '18.6 MWp PV · 2 × 2.5 MW 风电', '绿电占比 63.8%'],
    ['储能调峰', '6 × 2 MWh LFP · 12 MW', '削峰填谷 · AI 预测'],
    ['制冷站', '4 × 1,200 RT 磁悬浮', '7/12 °C · COP 6.42'],
    ['空压站 + 余热', '3 × 250 kW · 0.75 MPa', '露点 ≤ -40 °C · 余热 ≥72%'],
    ['废水处理 + 中水回用', '2,400 m³/d · MBR + RO', '回用率 92% · 1,800 m³/d'],
  ];
  enItems.forEach((it, i) => {
    const x = 724 + i * 128, w = 116;
    s += `<rect x="${x}" y="${y0 + 36}" width="${w}" height="60" rx="6" fill="rgba(8,16,26,.9)" stroke="rgba(73,212,138,.42)"/>`;
    s += `<text x="${x + 8}" y="${y0 + 52}" class="cn" font-size="10" font-weight="700" fill="#eaf7f1">${it[0]}</text>`;
    s += `<text x="${x + 8}" y="${y0 + 65}" class="fm" font-size="7" fill="#8fe0bd">${it[1]}</text>`;
    s += `<text x="${x + 8}" y="${y0 + 79}" class="cn" font-size="7.5" fill="#93b5a8">${it[2]}</text>`;
    if (i < enItems.length - 1) s += `<line x1="${x + w + 1}" y1="${y0 + 66}" x2="${x + 127}" y2="${y0 + 66}" stroke="#49d48a" stroke-width="1.2" marker-end="url(#pa2)"/>`;
  });
  s += `<text x="700" y="${H - 10}" text-anchor="middle" class="fm" font-size="8" fill="#5f7f98">DIGITAL THREAD: MES / SCADA / WMS / WCS / EMS / RCS  ·  VIN + BATTERY PASSPORT TRACEABILITY  ·  2026-12</text>`;
  s += `</svg>`;
  s = s.replace('rgba(10,20,314,.72)', 'rgba(10,20,31,.72)');
  fs.writeFileSync('docs/drawings/process-flow.svg', s.replace(/&(?!amp;|lt;|gt;|quot;|#)/g,'&amp;'));
}
console.log('drawings generated');
