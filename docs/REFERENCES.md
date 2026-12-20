# 参考资料与工程依据 · REFERENCES

> 整理日期：2026-12-19  
> 适用项目：AETHER MOTORS · Plant 01「曜驰智造 · 华东零碳旗舰工厂」Three.js 数字孪生  
> 说明：本项目中的 **AETHER MOTORS** 为虚构品牌，工厂为参考现代纯电汽车工厂典型工艺与装备规格构建的 **1:1 米制合成参考工厂**。下列公开资料用于确定工艺路线、设备构成、参数范围与空间组织方式；模型中的具体数值为设计取值（Synthetic Design Values），不代表任何真实车企的专有数据。外部图片/图纸仅给出索引链接，不再分发原文件，使用请遵循各自许可。

---

## 1. 资料搜集范围

| 类别 | 主题 | 主要用途 |
|---|---|---|
| 工艺总览 | 四大工艺（冲压—焊装—涂装—总装）及三电、物流、质量、能源 | 工厂总平面与工艺流程编排 |
| 冲压 | 伺服压力机、串联压机线、开卷落料、拆垛、横杆传输、模具库、行车 | 冲压车间设备建模、节拍与规格 |
| 焊装 | 白车身（BIW）、点焊机器人、主拼夹具、顶盖激光焊、在线测量、分总成 | 焊装主拼线、子总成单元、机器人动作 |
| 涂装 | 锆化前处理、阴极电泳、烘炉、密封胶、色漆/清漆喷房、RTO | 涂装车间工艺段、槽体、喷房、RTO 与废气塔 |
| 总装 | 摩擦输送线、仪表台/底盘/电池合装、玻璃与轮胎装配、AGV、加注、EOL | 总装滑橇线、合装 AGV、机器人与工位 |
| 三电 | 电池模组/CTP 电池包、激光焊接、气密/EOL 测试、三合一电驱 | 三电车间产线与电池输送廊 |
| 物流 | 单元负载 ASRS、堆垛机、WMS/WCS、月台、JIT/JIS 排序、循环取货 | 立体库、6 巷道货架、堆垛机、月台与输送线 |
| 质量 | 淋雨密封、底盘测功机、灯光隧道、ADAS 标定、高速环道/操控路 | 质量中心 EOL 四工位、试车场 |
| 能源/环境 | 屋顶光伏、风电、储能、磁悬浮冷机、空压站、余热回收、废水回用 | 能源中心设备、校园景观与零碳指标 |
| 图纸/图片 | 总平面图、工艺平面布置图、车间照片、设备渲染图 | 总图布局、人物/比例/尺度校准；本仓库自绘 SVG 图纸 |

---

## 2. 工艺总览与总平面类来源

1. **Automotive manufacturing processes** — U.S. DOT / ROSAP（PDF）  
   https://rosap.ntl.bts.gov/view/dot/11476/dot_11476_DS1.pdf  
   摘要：传统汽车制造冲压/焊装/涂装/总装工艺与车间布置资料，提及压机线换模、模具维修与物料流组织。  
   用于：确定「卷料 → 冲压件 → 白车身 → 涂装 → 总装」主线与厂内物料流。

2. **The Automotive Body Manufacturing Systems and Processes**（出版节选 PDF）  
   https://content.e-bookshelf.de/media/reading/L-582741-e1d553ed16.pdf  
   摘要：涵盖车身制造系统与总装下线检测（底盘测功机、淋雨测试舱等）。  
   用于：白车身工艺段划分与 EOL 检测项目。

3. **Ecology of Automotive Manufacturing**（PDF）  
   https://dl.ftveti.edu.et/server/api/core/bitstreams/d5de3d79-7042-4d5e-bdbe-7f249f72995e/content  
   摘要：从钢卷/铝卷收货、材料实验室、冲压到车身与总装装配序列的系统描述。  
   用于：钢卷入库、材料缓存与厂区物流衔接。

4. **Stellantis — BYK2W Career Exploration: Manufacturing**  
   https://byk2w.stellantis.com/manufacturing.html  
   摘要：大型总装厂通常雇佣 3,500–7,000 人，如 Sterling Heights Assembly Plant 全天候运转、日产超过 1,400 辆 Ram 皮卡（约 1 辆/分钟量级）。  
   用于：确定本项目双班制、58 JPH、年产 30 万辆的产能量级与厂区尺度。

5. **Spotlight Automotive Ltd. — Plant**  
   https://en.spotlight.cn/automotive_plant.html  
   摘要：工厂占地约 930 亩、建筑面积约 280,000 m²，包含冲压、焊装、涂装、总装四大车间及分析中心、电池包装车间。  
   用于：本项目四大车间 + 三电/质量/物流/能源的园区功能构成。

6. **Automotive Manufacturing Automation: Press, Body, Paint, Final Assembly and Battery Plants** — MFG Tech Hub  
   https://mfgtechhub.com/industries/automotive-manufacturing-automation/  
   摘要：将现代汽车工厂概括为高度自动化的车间链：压机冲压板材、数百台机器人焊接白车身、涂装车间完成化学处理与烘烤、总装线变成整车。

7. **Process Design and System Layout for an Automobile Manufacturing and Assembly Plant**（PDF）  
   https://restpublisher.com/wp-content/uploads/2023/11/Process-Design-and-System-Layout-for-an-Automobile-Manufacturing-and-Assembly-Plant.pdf  
   摘要：冲压部门、焊装、涂装与总装工厂布局与系统设计方法，含冲压件图示例。  
   用于：总平面中「直线流 + 北侧配套 + 南侧园区/试车场」的布局逻辑。

8. **Automotive Body Manufacturing excerpt — Wiley**（PDF）  
   https://catalogimages.wiley.com/images/db/pdf/9780470976333.excerpt.pdf  
   摘要：典型白车身由约 300–400 个冲压件构成，只有一部分在主机厂内部冲压。  
   用于：冲压车间在产零件种类与冲压件外协/自制比例表述。

9. **吉利汽车杭州湾基地参访资料**（中文）  
   https://www.qykc.cn/12489.html  
   摘要：基地占地 1,059 亩、总建筑面积 35.9 万 m²（约 70 万 m² 级别厂区）。  
   用于：1.06 km² 厂区尺度与 30 万辆/年产能匹配的合理性校验。

10. **中文总平面 / 环评图纸资料索引**  
    - 宣城经开区：年产 100 万套汽车冲压焊接项目设计方案总平面图批后公布（含总平面图 JPG 下载）  
      https://sfj.xuancheng.gov.cn/News/show/1672773.html  
    - 闽侯县：东南汽车产线改造升级冲焊总车间改扩建项目——冲焊过街通廊规划设计方案（PDF 图纸）  
      https://www.minhou.gov.cn/xjwz/zwgk/ghjh/zxgh/202404/P020240417352808637092.pdf  
    - 广汽本田汽车有限公司三工厂新车型设备导入建设项目环境影响报告表（PDF，含冲压/焊装/涂装/污水处理等车间构成）  
      http://sthjj.gz.gov.cn/attachment/7/7218/7218674/8744118.pdf  
    - 山东唐骏欧铃汽车制造有限公司技改及产能整合提升项目环境影响报告书（PDF）  
      https://epb.zibo.gov.cn/gongkai/channel_c_5f9fa491ab327f36e4c13066_n_1605682663.2363/doc_699fb9ae1aa498f7fce049eb_5b85ae68f9b97a81c9ba3bdb3cf374c9.pdf  
    - AI 汽车网：车身焊装生产线的平面布置（主焊线、分总成线、侧围/车门/地板分总成组成）  
      https://auto.jgvogel.cn/c/2012-08-07/696935.shtml  
    用于：车间之间的过街通廊/空中连廊、四大工艺直线串联与辅助车间的空间关系。

---

## 3. 冲压车间（Stamping）

| 来源 | 关键事实（原文摘要/改写） | 本项目映射 |
|---|---|---|
| **Schuler — High-Speed in the Stamping Plant: Press line with ServoDirect technology and crossbar feeder automation**  https://www.schulergroup.com/major/us/technologien/produkte/highlight_servopressenlinie/index.html | 伺服直驱压机线 + 横杆送料自动化，面向高速冲压生产 | 冲压线：P1 2500T 伺服压力机 + P2–P5 四台机械压机 + 4 台横杆传输机器人 |
| **AIDA — Servo Presses / Two-Point Servo Presses DSF-N2**  https://www.aida-global.com/servo-presses · https://www.aida-global.com/servo-presses/two-point-unitized-frame-dsf-n2 | 伺服压力机从 80–3,500 t 系列化，DSF-N2-2500 为 250 t 级单元化机身伺服压机；串联伺服压机线用于高速冲压 | P1 吨位、四伺服电机直驱、滑块可编程运动曲线与隔音结构 |
| **MetalForming Magazine — Sheet Metal Forming Press Lines**  https://www.metalformingmagazine.com/article?/stamping-presses/mechanical/sheet-metal-forming-press-l | 大型压机线工作台可达 4500 × 2500 mm 或更大，首台压机可超过 2000 吨，配液压垫或双动滑块，后续压机吨位相近、吨位至 1000 吨 | 2500T 首台 + 4 × 1200T 吨位序列；工作台 4,800 × 2,400 mm；最大模具 42 t；线体 16 spm |
| **Tube Form Solutions — VLB Automatic Stamping Lines up to 2,500 t**  http://www.tubeformsolutions.com/vlb-stamping-lines | 钢卷到零件的自动冲压/落料线，压机能力至 2,500 吨 | 开卷—矫直—落料—拆垛—压机线全流程 |
| **HE Machine — Full Functional Coil Feed Line (1.0–12 mm high strength steel)**  https://www.he-machine.com/solutions/full-functional-high-strength-coil-feeding-line | 高强钢卷料开卷、矫直、送料整线方案 | 开卷落料线设备构成：开卷机、矫直机、伺服送料、剪切、废料坑 |

**本项目设计取值**：钢卷 ≤ 32 t / Φ2,100 mm / 宽 1,880 mm；板料 0.6–2.5 mm；P1 25,000 kN、行程 1,200 mm、4 × 380 kW 伺服电机；P2–P5 12,000 kN；线速 16 spm；AGC 换模 ≤ 3.5 min；2 × 50 t 行车；噪声 ≤ 82 dB(A)。  
**3D 对应**：`src/world/stamping.js` 五台压力机（白/灰机身、橙色伺服电机、滑块与上模运动、C 型防护围栏、HMI、安全光幕、堆叠灯）、开卷落料线、钢卷鞍座库、模具立体库（5 组货架+模具）、WIP 料架、叉车、控制室夹层、5 台机器人、2 台 50 t 双梁桥式起重机。

---

## 4. 焊装车间（Body Shop / BIW）

| 来源 | 关键事实 | 本项目映射 |
|---|---|---|
| **Comau — Welding Robots and Body-in-White Manufacturing**  https://www.comau.com/en/our-offer/systems/body-in-white-manufacturing/products/ | 白车身自动化焊接机器人系统与整线集成 | 主拼线机器人集群、点焊枪、夹具与焊装线布局 |
| **Faith Automation — Body Welding Solutions / BIW Welding Lines**  https://www.faithautomation.com/body-welding-solutions | BIW 焊装线整线交钥匙方案：机器人仿真、离线编程、主焊线、分总成线 | 主拼线 + 侧围/车门/地板三条分总成线；离线编程与数字孪生 |
| **Rhythmsoft Robotics — Body Shop Automation**  https://www.rhythmsoftglobal.com/body-shop | Porsche Macan（Leipzig）等车身车间自动化案例；标准点焊系统 | 橙色六轴点焊机器人、焊枪与主拼框架 |
| **AI 汽车网 — 白车身顶盖激光钎焊加工系统分析**  https://auto.jgvogel.cn/c/2019-05-08/957345.shtml | 顶盖激光焊工位由清洁、顶盖放件、胎膜压紧、焊接、自动打磨、目检/返修等组成；柔性工位可焊接多车型顶盖 | 顶盖激光飞行焊工位、激光龙门与蓝白色激光火花；6 条焊缝、4.8 m/min |
| **EB-System — Inline inspection of roof welds on car bodies** https://docs.eb-system.com/en/app-guide/robot-automation/robot-vision/roof-weld-inspection | 顶盖焊缝在线视觉检测/机器人集成方案 | 焊缝 100% 在线监测与蓝光测量工位 |
| **Wiley / AIChe — Optimization of cycle time of robotics resistance spot welding** https://aiche.onlinelibrary.wiley.com/doi/10.1002/amp2.10084 | 多机器人电阻点焊节拍优化：机器人移动、点焊、夹持与节拍路径规划 | 主拼线多机器人并行焊接与 58 JPH 节拍 |
| **AI 汽车网 — 车身焊装生产线的平面布置** https://auto.jgvogel.cn/c/2012-08-07/696935.shtml | 车身焊装线由主焊线、侧围/车门/地板等分总成线组；平面布置直接影响物流与质量 | 主拼线（z=+32）与北侧分总成线（z=-63）分区布置 |

**本项目设计取值**：整厂 286 台机器人（3D 中 54 台六轴关节机器人为可视主设备，其中焊装 26 台）、主拼 28 台、主拼线 58 JPH、焊点 4,860 个/车、蓝光测量 1,200 测点、±0.05 mm 机器人重复定位。  
**3D 对应**：`src/world/body.js` 5 个主拼工位（地板/侧围合拼/主拼补焊/顶盖激光/开闭件）、蓝光测量门、3 条分总成线（侧围旋转夹具、车门输送线+门板、地板夹具）、4 台顶盖激光/点焊机器人、20 台点焊机器人、气动围栏、站顶看板、焊装滑橇输送线、6 台 BIW 白车身按 58 s 节拍停走、焊点火花粒子（`SparkSystem`）与辉光精灵、工位门架与中控室说明板。

---

## 5. 涂装车间（Paint Shop）

| 来源 | 关键事实 | 本项目映射 |
|---|---|---|
| **Fluke Process Instruments — Automotive Oven Temperature Profiling**（PDF）  https://www.flukeprocessinstruments.com/sites/default/files/9290093_eng_a_w.pdf | 涂装烘炉温度曲线管理：电泳/面漆固化、密封胶与胶粘剂固化工艺挑战，炉温均匀性关键 | 电泳烘炉 165 °C × 25 min、面漆烘炉 140 °C × 30 min；保温隧道与炉温监测意象 |
| **PSSTE — Automotive Coating Film Thickness: Targets and Acceptance**  https://www.psste.com/en/automotive-coating-film-thickness-management-ecoat-primer-clearcoat | 电泳、底漆、色漆、清漆各层膜厚需分区测量与统计（面板中心、边缘、R 角、内腔等差异） | 电泳 18–22 μm + 色漆 35–45 μm + 清漆 45–55 μm = 总膜厚 118 μm；色差 ΔE ≤ 0.8；光泽度 ≥ 95 GU |
| **QSCompute — Automotive Paint Shop 2026: E-Coat, Booths and Cure Ovens**  https://qscompute.com/blog/automotive-paint-shop-ecoat-line-industrial-pc-2026 | 涂装车间工艺段划分（前处理、电泳、喷房、固化炉）与工业视觉/控制计算 | 前处理 → 电泳 → 电泳烘炉 → 密封胶 → 底漆 → 色漆 → 清漆 → 面漆烘炉工艺序列 |
| **OCD Car Care — Thin Automotive Paint Layers Explained**  https://www.ocdcarcare.com/auto-detailing-articles/automotive-paint-layers-explained-for-detailing-paint-correction | 现代汽车约 95%+ 采用电泳（E-Coat）防腐底涂，低 VOC、覆盖内腔 | 阴极电泳 360° 翻转、槽液 28 °C、320 V 软启动 |
| **Genesis of Springfield — Automotive Paint Layers**  https://www.genesisofspringfield.com/what-you-need-to-know-about-automotive-paints/ | 底漆、色漆、清漆功能：附着/防锈、颜色、光泽与 UV 保护 | 各层功能描述与三喷一烘（3C1B）水性免中涂工艺表述 |
| **JRC — Best Environmental Management Practice for the Car Manufacturing Sector**（PDF）  https://publications.jrc.ec.europa.eu/repository/bitstream/JRC109752/jrc109752_20171201_final_formatted_best_practice_report_-_car_manufacturing_-_pubsy_final.pdf | 汽车制造最佳环境管理实践：涂装 VOC 治理、余热回收、热电联产等节能技术 | 三室 RTO 蓄热焚烧（760–820 °C、热回收 ≥ 95%、净化效率 ≥ 99.2%）、沸石转轮浓缩、余热回用 |

**本项目设计取值**：43 台喷涂机器人、锆化 9 槽逆流前处理、电泳 360° 翻转、PVC 密封、24 台色漆机器人 + 16 台清漆机器人（3D 中 14 台白色喷涂机器人）、旋杯 55,000 rpm、膜厚 118 μm、RTO 180,000 m³/h、VOC ≤ 15 g/m²。  
**3D 对应**：`src/world/paint.js` 3 座前处理槽 + 电泳槽（液面、循环泵、整流柜、铜排、走道与护栏）、2 座保温烘炉（观察窗、燃烧器、排气管）、5 个无顶洁净喷房（白色围护、玻璃前墙、调色板、7 色色卡、开放顶部、14 台白色喷涂机器人、4 个色漆/清漆喷房、3 台机器人/房、色漆与清漆机器人动态雾化粒子）、11 台带吊具的漆身按 11 个工位停走（原钢→电泳→电泳烘炉→密封→底漆→色漆 A/B→清漆→面漆烘炉→精检，颜色与材质随工位变化）、调漆间 6 色漆桶与泵送管路、风淋室、RTO 蓄热焚烧炉 4 台与 2 根 36 m 红白排气筒、顶部工艺管道。

---

## 6. 总装车间（General Assembly）

| 来源 | 关键事实 | 本项目映射 |
|---|---|---|
| **Dürr — Final assembly on the NEXT.level（英文版 PDF）**  http://www.durr.com/fileadmin/durr.com/01_Products/06_Final_Assembly_Systems/durr-NEXT.assembly-brochure-en-digital-low.pdf | 模块化总装：底盘与驾驶辅助系统调整、车灯调整、动态测试、工作液加注、驱动单元（含电池）与底盘合装；ProFleet AGV 用于总装物料运输 | 总装 7 工位（内饰/仪表台/底盘预装/电池合装/玻璃/轮胎/EOL）；AGV 集群、加注与合装升降 AGV 表现 |
| **ROFA — Final assembly for an electric SUV**  https://www.rofa-group.com/en/group-references/final-assembly-for-electric-suv | 重型旋转 EMS 升降单元、menrider 皮带、地面输送、MOLL 合装/发动机排序、MLR 总装 AGV 等整线系统 | 总装线滑橇/EMS 物流、AGV 线边排序配送（JIS）、电池合装 2,600 kg 双举升 |
| **ROFA — Major project South Africa: New build and conversion Assembly Shop**  https://www.rofa-group.com/en/group-references/major-project-south-africa-new-build-and-conversion-assembly-shop | 总装车间大范围多接口物流与自动化系统集成 | 总装车间工艺分区、AGV 环线与线边货架布局 |
| **The Globe and Mail — Inside Lamborghini's high-tech factory (Urus)**  https://www.theglobeandmail.com/drive/culture/article-we-go-inside-lamborghinis-high-tech-factory-to-see-how-its-top-selling | 前后风挡/侧窗由协作或密封机器人自动涂胶并装配 | 风挡玻璃机器人：真空吸盘阵列 + 视觉对中 + 涂胶，±0.5 mm |
| **Asseco CEIT — Jaguar Land Rover Slovakia: AGV-based instrumental panel assembly line**  https://www.asseco-ceit.com/en/case-studies/jaguar-land-rover | 基于 AGV 的仪表台总成分装/配送线 | 仪表台合装站、8 轴同步拧紧、3D 视觉定位 ±0.3 mm |
| **ETEK — Automated material handling with a fleet of hundreds of AGVs at an automotive plant**  https://etek.com.vn/en/case-study/automated-material-handling-with-a-fleet-of-hundreds-of-agvs-at-an-automotive-manufacturing-and-assembly-plant.html | 汽车制造与总装工厂部署数百台 AGV 的自动化物料搬运案例 | 132 台 AGV 车队规模、SLAM+二维码导航、RCS 5.0 调度 |
| **ScienceDirect — Material handling scheduling for mixed-model automotive assembly lines based on kitting**  https://www.sciencedirect.com/science/article/abs/pii/S0360835220300024 | 混流总装线采用成套化（kitting）物料配送的调度方法 | 总装线边 kitting 货架与 JIS 排序配送、6 色/3 车型混流 |
| **Creform — Automated Kitting Cart Delivery System**  http://mfgnewsweb.com/archives/4/63887/Material-Handling-mar23/Automated-Kitting-Cart-Delivery-System.aspx | 单/双向 AGV 牵引成套小车向总装线配送 | AGV 牵引形式与线边料架、排序小车 |

**本项目设计取值**：168 工位（主线 42 工位内饰等）、58 JPH、132 台 AGV（3D 中 10 台总装 + 3 台三电 + 4 台物流 = 17 台动态/静态 AGV，其余计入车队 KPI）、合装 2,600 kg、扭矩 186 点/车、混流 3 车型 × 6 色、E7/E7L 纯电轿跑 SUV。  
**3D 对应**：`src/world/assembly.js` 8 台带完整配置的整车在 8 槽停走线（入口/内饰/仪表台/底盘预装/合装/玻璃/轮胎/EOL 出口）依次“长出”风挡、轮毂与灯组/饰件；合装工位电池 AGV 双举升台 + 扭矩臂架；4 台装配机器人（仪表台夹爪机器人、风挡吸盘机器人、双轮胎拧紧机器人，工具与工件为 3D 子装配体）；8 台环形运行 AGV（电池/座椅/料箱/电驱/托盘/空载，带蓝色 LED 与顶置激光雷达）；2 台充电位 AGV；10 名工人（反光背心、安全帽、可动手臂）；南北 kitting 货架（14 组彩色料箱）、AGV 充电区、线边排序区、托盘堆垛、工位看板、绿色人行通道与地坪文字。

---

## 7. 三电车间（Battery & E-Powertrain）

| 来源 | 关键事实 | 本项目映射 |
|---|---|---|
| **SPHERE (EU) — Production of Battery Modules & Battery Packs**（PDF）  https://sphere.pr.ac.rs/wp-content/uploads/3.-EV-HEV-Manufacturing-1.-Battery-Module-Pack-Production-ENG.pdf | 电芯堆叠、涂胶/导热填缝、模组装配、电池包产线流程 | 模组自动上料/堆叠、双组分导热结构胶、12 模组 100 kWh 电池包 |
| **JW Froehlich — Functional and leak testing of batteries**  https://www.jwf.com/en/solutions/batteries/functional-and-leak-testing-of-batteries | 电池包下线功能与泄漏测试台（多工位泄漏测试） | 气密测试（差压法 ≤ 50 Pa/min）、EOL 8 道检测 |
| **JW Froehlich — End-of-line test field for inverters / E-drive units**  https://www.jwf.com/en/solutions/electric-drive-unit-edu/end-of-line-test-field-for-inverters | 电驱/逆变器 EOL 测试工位整线集成 | 三合一电驱 EOL 加载测试台与效率 MAP/NVH 描述 |
| **Keysight — End of Line Automotive Battery Testing**（应用笔记 PDF）  https://www.keysight.com/content/dam/keysight/en/doc/gate/application-notes/End-Of-Line-Automotive-Battery-Testing.pdf | 电池 EOL 测试：安全测试（绝缘、耐压）、充放电、BMS 通讯等 | 气密/耐压 3,500 V DC/绝缘/BMS 通讯/双向回馈充放电测试 |
| **MAESTROTECH — Forsee Power Prismatic Cell Assembly Line**  https://www.maestrotech.com/case-studies/forsee-power-prismatic-cell-assembly-line-for-3-wheeler-evs/ | 方形电芯电池包自动化产线集成与追溯 | 电芯二维码→模组→电池包→VIN 的电池护照追溯 |

**本项目设计取值**：30 万套/年电池包与电驱；CTP 电池包 77/100 kWh（8/12 模组）；节拍 45 s；洁净 ISO 8、23 ± 1 °C、≤ 45% RH；激光焊机 12 台（3D 中 2 台白色激光机器人 + 龙门扫描桥）；三合一电驱 390 kW / 690 N·m。  
**3D 对应**：`src/world/battery.js` 电池包线 6 槽停走输送线（6 个带托盘/模组/铜排/橙色高压插接件/上盖的电池包，激光焊后自动上盖）、2 台蓝色模组装配机器人、2 台白色激光焊接机器人（蓝色火花粒子+激光辉光）、激光龙门扫描桥、EOL 测试龙门与 3 台柜体、3 组悬挂看板、6 组模组料架、AGV 环形物流线 3 台、电驱线 4 套电驱托盘 + 1 台橙色机器人 + EOL 测试舱（玻璃围护+台架+控制柜+标牌）；5 名工人；车间东侧 L 形全封闭玻璃 `BATTERY SKY-BRIDGE` 电池输送廊（含 3 个运行电池包）直连总装北墙。

---

## 8. 物流中心（Logistics & ASRS）

| 来源 | 关键事实 | 本项目映射 |
|---|---|---|
| **Daifuku — Mahindra & Mahindra: Unit Load ASRS as painted vehicle body buffer** https://www.daifuku.com/solution/casestudy/case018 | 2013 年 6 月在 Mahindra Nashik 工厂导入单元负载自动化立体库，作为涂装车身缓冲区 | 物流中心 ASRS 与四大工艺间的缓冲/排序逻辑 |
| **SpecForge — Stacker Crane Guide: Types, Specs, Selection** https://www.sourcebyspec.com/encyclopedia/stacker-crane.html | 单元负载堆垛机覆盖 500–1,500 kg 托盘，仓储高度可超过 40 m；提及双伸位/双托架等 | 32 m 高、9 层货架、双伸位堆垛机、水平 180 m/min、起升 45 m/min、1,000 kg 单元载荷 |
| **Muvro — AS/RS Stacker Crane System Catalogue v1.1**（PDF） https://www.muvro.com/uploads/Muvro_ASRS_Stacker_Crane_System_Catalogue_v1_1_a03650172a.pdf | 堆垛机结构组成：顶部导向、立柱、载货台、行走机构、底轨、电控 | 6 台单立柱堆垛机的 3D 结构（底架、立柱、天轨、载货台、货叉、载货托盘） |
| **Kardex — Warehouse Automation for Automotive and Transportation** https://www.kardex.com/industry-applications/storage-retrieval/automotive | 汽车行业零部件高密度存储、排序与准时化供给自动化方案 | 22,680 托位、JIT/JIS 排序、2 h 滚动波次 |
| **Muvro ASRS Stacker Cranes** https://www.muvro.com/asrs-stacker-cranes · **uMCAD Stacker Crane Design Guide** https://www.umcad.com/a58726 | 堆垛机起升/行走机构设计与选型计算资料 | 起升速度、水平速度、定位精度 ±3 mm 等参数取值依据 |
| **Automated Kitting / AGV 文献**（同上节） | 线边超市 + 成套配送 + 循环取货 | 入厂月台—收货—立体库—拣配—出库—AGV/线边配送全链路 |

**本项目设计取值**：建筑 246 × 126 × 31 m（净高 32 m 级）；6 巷道 × 12 排 × 9 层；6 台单立柱双伸位堆垛机；22,680 托位；入库 120 托/h、出库 120 托/h、总吞吐 240 托/h；月台 6 个；库存准确率 99.99%。  
**3D 对应**：`src/world/logistics.js` 12 排 8 层横梁式货架（约 12,288 根橙色横梁 + 1,560 根蓝色立柱实例、约 3,500 个彩色托盘货物 + 木托盘实例）、6 条巷道地轨/天轨与 6 台可水平行走+垂直升降的彩色堆垛机（立柱、爬梯、载货台、双货叉、载货托盘）、出库辊道输送线 + 2 组蓝光扫描门 + 10 个循环纸箱、入库月台 6 门与暂存托盘、北侧入库输送线、10 台循环取货车/电动重卡停靠、WMS 玻璃调度中心与实时看板、西侧办公/东侧 AGV 接驳、底部“物流中心”品牌立面；设备档案中“双伸位堆垛机”的相机将进入 A3 巷道形成 32 m 高货架峡谷视角。

---

## 9. 质量中心与试车场（Quality & Proving Ground）

| 来源 | 关键事实 | 本项目映射 |
|---|---|---|
| **Zoox — Ensuring quality at Zoox: A deep dive into end-of-line testing** https://zoox.com/journal/zoox-end-of-line-testing-manufacturing | EOL 测试体系：底盘测功机（dyno）自动化动力总成验证、灯光隧道、下线检测等 | 质量中心 EOL 四工位：淋雨密封—底盘测功机—灯光隧道—ADAS 标定 |
| **Delavan — Vehicle Leak Testing** https://delavan.com/vehicle-leak-testing | 汽车工厂淋雨/泄漏测试舱（spray tunnel）用于检测车身密封 | 淋雨房 360° 64 喷嘴、28 L/(min·m²) × 12 min、压差/湿度自动判定、玻璃前墙、喷淋网格与地沟格栅 |
| **CZJ Motors — End-of-Line (EOL) Test Lane Guide: sideslip, brake, shower booth** https://czjmotors.com/articles/skd-ckd-assembly-plant-end-of-line-test-lane-sideslip-brake-shower-booth | 总装下线检测线组成与通过标准概览（侧滑、制动、淋雨舱等） | EOL 四大工位设置、检测项目与判定指标 |
| **NW Services — EV End-of-Line Installation for Leading EV Manufacturer** https://nwserv.net/end-of-line-equipment-installation-for-a-leading-ev-manufacturer | 电动车 EOL 检测设备安装与集成案例 | 86 项检测、12 类项目、100% 全检、数据写入数字档案 |
| **Dewesoft — Automotive Proving Grounds and Vehicle Test Tracks Worldwide** https://dewesoft.com/blog/list-of-automotive-proving-grounds | 全球汽车试验场与试车道类型：高速环道、操控路、制动路、NVH 路等 | 1.1 km 高速环道（160 km/h、0.8 g）+ 内场操控路（湿滑制动、低附、比利时路、绕桩、Skid Pad） |
| **ATEStEO — Vehicle testing and road tests** https://atesteo.com/en/testing/vehicle-testing-road-tests/ | 整车道路试验与试验场测试服务 | 路试项目描述与综合试车道 1.8 km 设置 |

**本项目设计取值**：EOL 86 项/车；淋雨 28 L/(min·m²) × 12 min；灯光隧道 1,200 lx / 6,500 K、9 组 2,400 万像素相机、45 s；ADAS 7 摄像头 + 5 毫米波雷达 + 1 激光雷达；底盘测功机 2 × 250 kW、200 km/h、能量回馈 ≥ 85%；试车道 1.8 km（外环 1.1 km + 内场 0.7 km）。  
**3D 对应**：`src/world/quality.js` 质量中心滑橇线 5 槽停走：淋雨测试房（玻璃围护、蓝色车、喷淋管网格、水雾粒子、集水格栅、水洼反射）、底盘测功机（4 组滚筒、冷却风机、控制柜、扭矩负荷看板）、灯光隧道（9 道门式白色 LED 灯架 + 侧壁发光线，`studioLight` 高亮）、ADAS 标定工位（4 块黑白棋盘标定靶、龙门激光跟踪仪、地面黄线标定阵、角反射锥、绿色测试车）、5 名检测人员、实时检测看板；室外综合试车场：CatmullRom 高速椭圆环道（沥青纹理、白色边线、虚线中线、红白路缘石、发车龙门与四色信号灯）、内场操控路、Skid Pad 圆环、湿滑制动蓝色水膜与喷水雾、比利时石块路与凸块、交通锥、轮胎墙、照明灯杆、计时控制塔、大牌“AETHER PROVING GROUND”、静态艺术字与 9 台动态测试车辆（外环 6、内场 2、Skid Pad 1）。

---

## 10. 能源中心与零碳园区（Energy & Sustainability）

| 来源 | 关键事实 | 本项目映射 |
|---|---|---|
| **JRC — Best Environmental Management Practice for the Car Manufacturing Sector**（PDF）  https://publications.jrc.ec.europa.eu/repository/bitstream/JRC109752/jrc109752_20171201_final_formatted_best_practice_report_-_car_manufacturing_-_pubsy_final.pdf | 汽车制造环境最佳实践：热电联产、余热回收、涂装节能、废水处理与回用等 | 空压余热回收、RTO 余热回用、制冷站群控、能效管理 |
| **Aquatech — KIA: Automobile Manufacturer Recovers 99.5% Wastewater through ZLD** https://archive.aquatech.com/project/kia-automobile-manufacturer-recovers-99-5-wastewater-through-cost-effective-zld-system · **Aquatech Automotive** https://archive.aquatech.com/industries/automotive | 汽车厂废水近零排放与回用：物化预处理、生化、膜浓缩、反渗透等 | 废水处理 2,400 m³/d、物化 + 生化 + MBR + RO、中水回用率 92%、1,800 m³/d 回用 |
| **WEF — Water Reuse at an Automotive Plant in Arid Region of Mexico** https://wefevents.app.swapcard.com/event/weftec-2026/planning/UGxhbm5pbmdfNDU1MTc2MA== | 汽车厂反渗透（RO）系统实现中水回用于生活/工业用途 | 能源中心 RO 膜架、加药罐、中水储罐与泵组 |
| **CapSolar — 4.5 MW Solar EPC, Ayutthaya Automotive Factory** https://capsolar.co.th/en/projects/ayutthaya-automotive-plant | 泰国大城汽车工厂 4.5 MW 屋顶光伏，跨越冲压/焊装/涂装等车间，7,700 块单晶组件，多区组串逆变器 | 车间屋顶 + 光伏车棚 + 充电站车棚 18.6 MWp 光伏系统、组串式逆变器箱变、光伏车棚 4.4 MWp |
| **Solnet — JLR EPMC: 11 MWp expansion of UK's largest active rooftop solar deployment** https://www.solnet.group/success-stories/jlr-epmc | 捷豹路虎英国工厂 11 MWp 屋顶光伏扩建，为英国最大在运屋顶光伏项目之一 | 屋顶光伏规模量级与零碳叙事 |
| **TotalEnergies — Where the Energy Goes in Automotive Manufacturing and How Solar Can Help** https://blog.totalenergies.asia/articles/where-the-energy-goes-in-automotive-manufacturing-and-how-solar-can-help | 汽车制造能耗构成（HVAC、涂装、焊接、压缩空气等）与现场光伏对峰谷电价/稳定性的作用 | 制冷站 4 × 1,200 RT、空压站 3 × 250 kW、储能 12 MWh 削峰填谷、单車能耗 318 kWh |
| **Sun Wave — Solar for Automobile & Auto-Component Industry** https://www.sunwavetech.com/blog/solar-for-automobile-auto-components-industry-india | 汽车厂为光伏优质消纳场景：大面积厂房屋顶、稳定日间负荷 | 屋顶光伏 + 车棚 + 充电站的整体规划 |

**本项目设计取值**：光伏 18.6 MWp（屋顶 14.2 + 光伏车棚/充电站 4.4）；风电 2 × 2.5 MW；储能 6 × 2 MWh LFP、12 MW；绿电占比 63.8%；制冷 4 × 1,200 RT、7/12 °C、COP 6.42；空压 3 × 250 kW、0.75 MPa、露点 ≤ -40 °C；110/10 kV、2 × 63 MVA；废水 2,400 m³/d、回用 92%；单車能耗 318 kWh、碳排 0.41 tCO₂e。  
**3D 对应**：`src/world/energy.js` 4 格逆流冷却塔（格栅叶片、旋转风机）、3 台磁悬浮离心冷水机组（蒸发器/冷凝器筒体、压缩机、控制屏、进出水管）、冷热水管廊、110 kV 构架与 2 台主变（散热片、套管、电缆）、6 面开关柜、空压站（3 台两级压缩机、2 台冷干机、2 只立式储气罐、管路）、圆形沉淀池（旋转刮泥桥）、曝气池（白色泡沫条、走道）、3 只加药罐、RO 膜架与泵、中水储罐（爬梯/管口）、带屋顶光伏的能源控制室、6 台 2 MWh 储能集装箱（门缝、把手、百叶、顶部风扇、PCS 变流柜）、2 台 2.5 MW 风机（62 m 塔筒、机舱、24 m 级 3 叶片、红色航标、可旋转）；4 名运维人员；全厂 7 个屋顶的光伏阵列实例、员工停车场两座光伏车棚、光伏充电站车棚、公共道路。

---

## 11. 图片与图纸资料索引

> 外部图片均以链接方式索引，不再分发原图；版权归原作者/机构所有，引用请遵循其许可（Unsplash License、CC BY/CC BY-SA、机构新闻/媒体使用条款等）。本仓库 `docs/drawings/` 中的两张图纸为项目自绘原创 SVG（CC BY 4.0 随项目发布）。

### 11.1 总体规划 / 车间布置图纸（公开资料）
- 宣城经开区：年产 100 万套汽车冲压焊接项目设计方案总平面图（JPG 公示图）  
  https://sfj.xuancheng.gov.cn/News/show/1672773.html
- 闽侯县：东南汽车产线改造升级冲焊总车间改扩建项目冲焊过街通廊规划设计方案（PDF 图纸）  
  https://www.minhou.gov.cn/xjwz/zwgk/ghjh/zxgh/202404/P020240417352808637092.pdf
- 广汽本田三工厂新车型设备导入建设项目环境影响报告表（PDF，含厂区车间布置与污水站等）  
  http://sthjj.gz.gov.cn/attachment/7/7218/7218674/8744118.pdf
- 山东唐骏欧铃汽车制造有限公司技改及产能整合提升项目环境影响报告书（PDF）  
  https://epb.zibo.gov.cn/gongkai/channel_c_5f9fa491ab327f36e4c13066_n_1605682663.2363/doc_699fb9ae1aa498f7fce049eb_5b85ae68f9b97a81c9ba3bdb3cf374c9.pdf
- AI 汽车网：车身焊装生产线的平面布置（文中含主焊线/分总成线布置插图）  
  https://auto.jgvogel.cn/c/2012-08-07/696935.shtml

### 11.2 工厂 / 产线 / 设备照片与图集
- Unsplash — Lilian Do Khac：Car assembly line with robotic arms and car body（免费）  
  https://unsplash.com/photos/car-assembly-line-with-robotic-arms-and-car-body-RWwaf60fw0w
- Unsplash — Lilian Do Khac：Robotic arms assembling a car chassis on a factory line（免费）  
  https://unsplash.com/photos/robotic-arms-assembling-a-car-chassis-on-a-factory-line-EyqUxJuOb1Q
- Unsplash — Fachrizal Maulana：Robots assemble cars on an assembly line（Unsplash+）  
  https://unsplash.com/photos/dPHAWuVx1bE
- Marco Verch（CC 许可）：Roboter schweißen Karosserien in moderner Autofabrik（现代汽车工厂机器人焊接车身）  
  https://foto.wuestenigel.com/foto/530521-roboter-schweissen-karosserien-in-moderner-autofabrik
- Getty Images：Industrial Robots At The Automatic Car Manufacturing Factory Assembly Line（俯视焊装机器人产线，编辑类授权）  
  https://www.gettyimages.com/detail/photo/industrial-robots-at-the-automatic-car-royalty-free-image/1498955543
- Wikimedia Commons 共享资源分类（可按 CC 许可检索与下载原始分辨率图片）  
  - https://commons.wikimedia.org/wiki/Category:Automobile_assembly_lines  
  - https://commons.wikimedia.org/wiki/Category:Automotive_factories  
  - https://commons.wikimedia.org/wiki/Category:Industrial_robots_in_car_manufacturing  
  - https://commons.wikimedia.org/wiki/Category:Automobile_plants  
- 设备商产品图库（冲压/焊装/涂装/总装/物流/能源设备实拍与渲染图）：  
  - Schuler Servo Press Lines: https://www.schulergroup.com/major/us/technologien/produkte/highlight_servopressenlinie/index.html  
  - AIDA Servo Presses: https://www.aida-global.com/servo-presses  
  - Comau Body-in-White: https://www.comau.com/en/our-offer/systems/body-in-white-manufacturing/products/  
  - Dürr Final Assembly: http://www.durr.com/fileadmin/durr.com/01_Products/06_Final_Assembly_Systems/durr-NEXT.assembly-brochure-en-digital-low.pdf  
  - Daifuku Automotive ASRS: https://www.daifuku.com/solution/casestudy/case018  
  - Zoox End-of-Line Testing（EOL 检测现场照片/图解）: https://zoox.com/journal/zoox-end-of-line-testing-manufacturing  
  - ROFA / CapSolar / JLR EPMC 等官网项目页含工厂照片与总图示意。

### 11.3 本仓库自绘工程图纸（原创 SVG，可直接用于汇报/评审）
| 文件 | 内容 | 说明 |
|---|---|---|
| `docs/drawings/plant-layout.svg` | 总平面布置图（A3 横版 1400×800） | 1:2000 级布局示意：九大区域、1,360 × 780 m 用地、四大车间连续工艺流、物流动线、三电 L 形连廊、试车场、光伏车棚、风电、主入口、图例与图签；坐标与 3D 场景 1:1 对应 |
| `docs/drawings/process-flow.svg` | 端到端工艺流程总图（PFD） | 5 条主工艺泳道（各 6 个工序节点，共 30 个节点）+ JIT/JIS 物流与三电流 + 能源环境数字线程，标注关键节拍/规格 |
| `docs/screenshots/*.png` | 三维数字孪生实机截图 | 由 Playwright 驱动 Edge 在真实 WebGL2 环境截取，包含剖视/实景/黄昏/夜景/热点设备/移动端等 |

### 11.4 数据与引用免责声明
- 本项目所有实时数值（节拍、OEE、温度、压力、库存、功率、在线车辆等）为演示数据（Synthetic Demo Data），通过确定性算法与前端模拟生成，不来源于真实工厂 SCADA/MES 接口。
- 参考网页中的数值用于确定工程合理量级与设备组成；当参考来源彼此不一致时，优先采用主流公开资料常见范围并在 `src/data/plant.js` 中统一为自洽参考工厂设定。
- 外部页面可能更新或下线；引用链接为 2026-12-19 检索结果。

---

## 12. 活态生产实现索引（2026-12-19 升级）

以下内容为在上述资料依据基础上完成的工程化动态实现（非新增外部来源，作为资料到实现的映射索引）：

| 实现域 | 代码位置 | 对应参考依据 |
|---|---|---|
| 冲压：板料入模、横杆机器人夹持真实冲压件（机盖/翼子板/车门）、满载叉车、4 名操作/质检人员、滑块/行车 | `src/world/stamping.js` + `parts.js` | 第 3 节（Schuler / AIDA / MetalForming / HE Machine） |
| 焊装：6 主线工位渐进式 BIW（地板→侧围→顶盖→激光钎缝→开闭件→蓝光测量），22 台主线 + 10 台分总成 IK 机器人将焊钳/激光头压到真实板件焊点并产生火花；侧围/车门/地板三条分总成线 | `src/world/body.js` + `parts.js` + `robotics.js` | 第 4 节（Comau / Faith / AI 汽车网 / EB-System） |
| 涂装：11 槽程序化白车身（每车独立车漆材质，原钢→电泳→底漆→色漆→清漆按槽位切换）；14 台 IK 喷杯机器人按角色扫描真实车身侧面/车顶；送漆小车、4 名洁净室人员 | `src/world/paint.js` + `parts.js` + `robotics.js` | 第 5 节（Fluke / PSSTE / QSCompute / JRC） |
| 总装：8 槽 7 工位渐进装配（漆身→内饰→仪表台→底盘/电驱/悬架→电池→全车玻璃→车轮→最终饰件），IK 机器人搬真实仪表台/前风挡/后风挡/车轮，举升 AGV 钻入抬高主线车底将真实 100 kWh 电池包托举到位；背面 EMS 输送座椅/仪表台/保险杠 | `src/world/assembly.js` + `parts.js` | 第 6 节（Dürr / ROFA / ETEK / kitting 调度） |
| 三电：6 槽电池包线（托盘→12 模组由 2 台 IK 夹爪机器人从料架抓取装入→2 台激光机器人沿铜排焊接→上盖下降扣合→EOL）；电驱线 4 台真实三合一电驱 + 夹爪机器人；4 台 AGV 载运真实电池包 | `src/world/battery.js` + `parts.js` + `robotics.js` | 第 7 节（SPHERE / JW Froehlich / Keysight / MAESTROTECH） |
| 物流：6 台联动堆垛机、纸箱输送、WMS 穿梭 AGV、拣货步行人员、月台卡车 | `src/world/logistics.js` + `site.js` | 第 8 节（Daifuku / SpecForge / Muvro / Kardex） |
| 质量：EOL 停走、240 颗下落水滴、旋转测功滚筒、隧道扫描光带、试车场 9 车、质检步行人员 | `src/world/quality.js` + `effects.js`（RainSpray） | 第 9 节（Zoox / Delavan / CZJ / Dewesoft / ATEStEO） |
| 能源与环境：冷却塔风机与水雾、刮泥桥、曝气池水汽、2 台风机、巡检人员 | `src/world/energy.js` | 第 10 节（JRC / Aquatech / CapSolar / TotalEnergies） |
| 跨车间连廊：冲压件（真实侧围/车门/机盖）→焊装、完整阶段 BIW→涂装、真实漆后白车身→总装、完整总装下线整车→质量；质量中心 EOL 与试车场车辆统一为总装外观 | `src/world/flows.js` + `quality.js` + `parts.js` | 第 2 节（AI 汽车网：冲焊过街通廊规划、焊装线平面布置、车间物料流） |
| 园区生活：2 台电动接驳车、4 台园区行驶车辆、北环重卡、3 名步行员工、3 面布料旗帜、水景雾粒 | `src/world/site.js` | 第 2 节（园区尺度）、第 10 节（零碳园区） |
| 活态运动审计 | `src/core/motion.js`、`scripts/motion-audit.mjs`、`docs/MOTION_AUDIT.md` | 自研工程验证；**74/74 探针在 0.95 s 内全部变化** |
