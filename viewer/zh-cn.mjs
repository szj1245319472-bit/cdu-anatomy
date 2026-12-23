// Original English copy remains the canonical source for reversible, in-place translation.
const dictionary=new Map([
 [
  "Locate the exchangers",
  "定位板式换热器"
 ],
 [
  "The three exchangers sit in the upper frame. Rotate the CDU to see how they sit above the pumps and connect to the pipework.",
  "三台板式换热器位于机架上部。旋转 CDU，可以看到它们与下方水泵及周围管路的相对位置。"
 ],
 [
  "Follow the two streams",
  "观察两路水流"
 ],
 [
  "IT return starts at the upper right and primary water starts at the lower right. Each stream crosses its channel, turns at the end and continues in the opposite direction through its next channel.",
  "IT 侧回水从右上方进入，一次侧水从右下方进入。两路水各自流过通道，在端部折返，再沿下一段通道反向流动。"
 ],
 [
  "Heat crosses the plates",
  "看热量如何穿过板片"
 ],
 [
  "IT return cools from orange to gold. Primary water warms from blue to light blue. Each stream keeps its temperature colour through the turn and changes gradually along the next channel.",
  "IT 侧回水逐渐冷却，由橙色变为金色；一次侧水逐渐升温，由蓝色变为浅蓝色。水流在弯道处保持原来的颜色，进入下一段通道后随温度逐渐变色。"
 ],
 [
  "Locate the installed pumps",
  "定位机内水泵"
 ],
 [
  "Two horizontal pumps sit on the lower frame. Select a pump, then open its section to inspect the mechanism in place.",
  "两台卧式水泵安装在机架底部。选择一台泵，再打开剖面，即可从安装位置查看其内部机构。"
 ],
 [
  "Inspect the pump head",
  "查看泵头剖面"
 ],
 [
  "The opening reveals the impeller, shaft and inner passage inside the installed pump. Suction and discharge stay connected to the CDU pipework.",
  "剖面显示叶轮、泵轴和内部流道。泵的吸入口与排出口仍与 CDU 管路相连。"
 ],
 [
  "Follow water through the pump",
  "追踪泵内水流"
 ],
 [
  "Water enters along the shaft axis and moves outward between the rotating vanes. The volute collects the flow and carries it into the upward discharge.",
  "水沿泵轴方向进入，经旋转的叶片向外流动。蜗壳汇集水流，再将其导向朝上的排出口。"
 ],
 [
  "Locate the four-filter bank",
  "定位四联角式过滤器"
 ],
 [
  "Four angle filters sit below the exchangers. They share an inlet manifold from the pumps and an outlet manifold to the exchangers. Select 1–4 to inspect each installed filter.",
  "四台角式过滤器位于板换下方，共用来自水泵的进口集管和通向板换的出口集管。选择 1 至 4 可逐台查看。"
 ],
 [
  "Inspect the angle filter",
  "查看角式过滤器"
 ],
 [
  "The casing window follows your view around the cylindrical screen. The axial inlet connects to the front manifold; the side outlet turns upward toward the exchangers. The other three filters stay assembled.",
  "转动视角，壳体剖窗会跟随视线显示圆筒滤网。轴向进口连接前部集管，侧向出口朝上通往板换，其余三台过滤器保持装配状态。"
 ],
 [
  "Follow water through the screen",
  "追踪穿过滤网的水流"
 ],
 [
  "Water enters the basket axially, crosses the screen and collects in the surrounding passage. The side outlet carries it upward toward the exchangers. Orange follows the secondary circuit.",
  "水沿轴向进入滤篮，穿过滤网后汇入四周的流道，再经侧向出口向上流往板换。橙色表示二次侧回路。"
 ],
 [
  "Locate the Y-strainer",
  "定位 Y 型过滤器"
 ],
 [
  "The Y-strainer is installed on the primary circuit at the side of the CDU. Its screen occupies the diagonal branch between the upper inlet and lower outlet.",
  "Y 型过滤器安装在 CDU 侧面的一次侧回路上。滤网位于上部进口与下部出口之间的斜支管中。"
 ],
 [
  "Inspect the Y-strainer",
  "查看 Y 型过滤器"
 ],
 [
  "The opening reveals the perforated basket inside the diagonal branch. The upper and lower connections remain attached, and the end cover stays in its installed position.",
  "剖面露出斜支管内的多孔滤篮。上下接口保持连接，端盖也保留在原安装位置。"
 ],
 [
  "Follow the primary water",
  "追踪一次侧水流"
 ],
 [
  "Blue water arrives through the upper connection, enters the angled basket and passes through its screen. It collects in the surrounding passage and leaves through the lower connection. The moving highlights show the flow direction.",
  "蓝色水流从上部接口进入斜置滤篮，穿过滤网并汇入周围的流道，再从下部接口流出。移动的高光表示流向。"
 ],
 [
  "CDU system overview",
  "CDU 整机概览"
 ],
 [
  "Assembly shows the exchanger, filter bank and pump together. Switch to Rear for the Y-strainer and expansion tanks.",
  "在整机视图中可同时看到板换、过滤器组和水泵。切换到后视图，可查看 Y 型过滤器和膨胀罐。"
 ],
 [
  "Cutaways and fluid motion illustrate how the installed components work. The three expansion tanks are exterior reconstructions.",
  "剖面和流动动画用于说明各部件的工作原理。三只膨胀容器仅为外形重建模型。"
 ],
 [
  "Assembled CDU with independently selectable exchanger, pump, filter, pipe and tank label effects.",
  "整机 CDU：可分别选择板换、水泵、过滤器和管路的动态效果，以及膨胀罐标签。"
 ],
 [
  "Heat transfer inside the CDU",
  "CDU 内部如何换热"
 ],
 [
  "Select a pipe to show its flow. Select it again to hide the flow. In the Ports view, the primary connections are on the left and the secondary connections are on the right.",
  "选择一条管路可显示其水流，再选一次即可隐藏。在接口视图中，一次侧接口位于左侧，二次侧接口位于右侧。"
 ],
 [
  "The supplied CDU model defines the pipe routes and port positions. The S-shaped section and operating values illustrate the flow.",
  "管路走向与接口位置取自所提供的 CDU 模型。S 形剖面与运行数值仅用于说明流动原理。"
 ],
 [
  "Complete assembled CDU with flow and heat animation in the installed exchangers.",
  "整机 CDU：可观察机内板换中的水流和热交换动画。"
 ],
 [
  "Inside the CDU pump",
  "CDU 水泵内部结构"
 ],
 [
  "Select Flow and press Play to follow water through the installed pump. Pump detail brings the mechanism closer; Assembly restores the complete CDU.",
  "选择「水流」并点击「播放」，即可追踪机内水泵的水流。「水泵特写」拉近内部机构，「整机」可恢复整机视图。"
 ],
 [
  "The supplied CDU CAD defines the housing and installation. The internal geometry and slowed playback illustrate the pump mechanism.",
  "泵壳与安装位置来自所提供的 CDU CAD 模型。内部几何与慢速动画用于演示工作原理。"
 ],
 [
  "Complete CDU with a cutaway, rotating impeller and flowing water in the selected installed pump.",
  "整机 CDU：所选水泵的剖面中可见旋转的叶轮和水流。"
 ],
 [
  "Inside the CDU filters",
  "CDU 过滤器内部结构"
 ],
 [
  "Select Flow and press Play to follow water through the installed filter. Filter detail brings the screen closer; Assembly restores the complete CDU.",
  "选择「水流」并点击「播放」，即可追踪过滤器内的水流。「过滤器特写」拉近滤网，「整机」可恢复整机视图。"
 ],
 [
  "Filter housings and installation positions come from the supplied CDU CAD. Screens are simplified, and fluid motion illustrates the filtration path.",
  "过滤器壳体与安装位置来自所提供的 CDU CAD 模型。滤网已简化，水流动画用于演示过滤路径。"
 ],
 [
  "Complete CDU with flowing water through the screen in the selected installed angle filter or Y-strainer.",
  "整机 CDU：可观看水流穿过所选角式过滤器或 Y 型过滤器的滤网。"
 ],
 [
  "Expansion tanks in the CDU",
  "CDU 内的膨胀罐"
 ],
 [
  "Select a capacity to inspect the vessel in place. Assembly restores the complete CDU. Drag to rotate and check the installation.",
  "选择容积即可在原位查看对应容器。「整机」可恢复全貌。拖动模型以旋转并检查安装位置。"
 ],
 [
  "The three vessels are exterior reconstructions from the supplied image. Capacities follow its labels; dimensions and mounting details are approximate. The original CDU parts retain their positions.",
  "三只容器依据所提供的照片重建外形。容积沿用照片标注；尺寸和安装细节为近似值。原有 CDU 部件保持其安装位置不变。"
 ],
 [
  "Complete assembled CDU with two vertical expansion tanks on bottom trays and a horizontal cylindrical reservoir. Exterior review, paused.",
  "整机 CDU：两只立式膨胀罐安装在底部支架上，另有一只卧式圆筒储液罐。此处为外观查看，动画已暂停。"
 ],
 [
  "Core CDU components",
  "CDU 主要部件"
 ],
 [
  "CDU Anatomy home",
  "CDU 结构解析首页"
 ],
 [
  "Breadcrumb",
  "面包屑导航"
 ],
 [
  "Interactive model of the assembled CDU",
  "可交互的 CDU 整机模型"
 ],
 [
  "Animation and view controls",
  "动画与视图控制"
 ],
 [
  "Pause animation (Space)",
  "暂停动画（空格键）"
 ],
 [
  "Restore the complete CDU view (Home)",
  "恢复 CDU 整机视图（Home 键）"
 ],
 [
  "Select an installed pump",
  "选择一台已安装的水泵"
 ],
 [
  "Select an installed filter",
  "选择一台已安装的过滤器"
 ],
 [
  "Select an angle filter",
  "选择角式过滤器"
 ],
 [
  "Angle filter 1",
  "角式过滤器 1"
 ],
 [
  "Angle filter 2",
  "角式过滤器 2"
 ],
 [
  "Angle filter 3",
  "角式过滤器 3"
 ],
 [
  "Angle filter 4",
  "角式过滤器 4"
 ],
 [
  "Highlight a pipe route on the CDU",
  "高亮 CDU 上的一条管路"
 ],
 [
  "Inspect a reconstructed vessel",
  "查看重建外形的容器"
 ],
 [
  "Assembled CDU with animated heat transfer",
  "带换热动画的 CDU 整机"
 ],
 [
  "Whole CDU camera angle",
  "CDU 整机观察视角"
 ],
 [
  "Face the four exchanger connections",
  "正对板换的四个接口"
 ],
 [
  "Thermal section legend",
  "换热剖面图例"
 ],
 [
  "Explanation step",
  "讲解步骤"
 ],
 [
  "Pump inspection",
  "水泵检查"
 ],
 [
  "Filter inspection",
  "过滤器检查"
 ],
 [
  "Illustrative readings for one exchanger",
  "单台板换的示例工况读数"
 ],
 [
  "Installed pump details",
  "机内水泵详情"
 ],
 [
  "Installed filter details",
  "机内过滤器详情"
 ],
 [
  "Reference vessel details",
  "容器参考信息"
 ],
 [
  "System overview · CDU Anatomy",
  "整机概览 · CDU 结构解析"
 ],
 [
  "Skip to the demonstration",
  "跳至演示"
 ],
 [
  "Based on the official OCP model",
  "基于 OCP 官方模型"
 ],
 [
  "Developed by ATARO & GPT WITH ANATOMAY SKILL",
  "由 ATARO 与 GPT 使用 Anatomy Skill 开发"
 ],
 [
  "CDU Anatomy",
  "CDU 结构解析"
 ],
 [
  "Components",
  "部件"
 ],
 [
  "System overview",
  "整机概览"
 ],
 [
  "Plate heat exchanger",
  "板式换热器"
 ],
 [
  "Pump",
  "水泵"
 ],
 [
  "Filters",
  "过滤器"
 ],
 [
  "Expansion tanks",
  "膨胀罐"
 ],
 [
  "Pause",
  "暂停"
 ],
 [
  "Reset view",
  "重置视图"
 ],
 [
  "Explode",
  "分解"
 ],
 [
  "Thermal section",
  "换热剖面"
 ],
 [
  "Separation",
  "分离度"
 ],
 [
  "Pump 1",
  "水泵 1"
 ],
 [
  "Pump 2",
  "水泵 2"
 ],
 [
  "Angle bank",
  "角式过滤器组"
 ],
 [
  "Y-strainer",
  "Y 型过滤器"
 ],
 [
  "Filter",
  "过滤器"
 ],
 [
  "All pipes",
  "全部管路"
 ],
 [
  "Primary in",
  "一次侧进口"
 ],
 [
  "Primary out",
  "一次侧出口"
 ],
 [
  "Secondary in",
  "二次侧进口"
 ],
 [
  "Secondary out",
  "二次侧出口"
 ],
 [
  "All vessels",
  "全部容器"
 ],
 [
  "5 gal reservoir",
  "5 gal 储液罐"
 ],
 [
  "Loading the complete CDU…",
  "正在加载 CDU 整机…"
 ],
 [
  "The 3D view could not start.",
  "无法启动三维视图。"
 ],
 [
  "Open this page in a browser that supports WebGL.",
  "请使用支持 WebGL 的浏览器打开此页面。"
 ],
 [
  "Reload model",
  "重新加载模型"
 ],
 [
  "Assembly",
  "整机"
 ],
 [
  "Isometric",
  "等轴测"
 ],
 [
  "Service",
  "检修侧"
 ],
 [
  "Ports",
  "接口"
 ],
 [
  "Rear",
  "后视"
 ],
 [
  "Pump detail",
  "水泵特写"
 ],
 [
  "Filter detail",
  "过滤器特写"
 ],
 [
  "Tank detail",
  "膨胀罐特写"
 ],
 [
  "Drag to rotate · Scroll to zoom · Hover to highlight · Click for details",
  "拖动旋转 · 滚轮缩放 · 悬停高亮 · 点击查看详情"
 ],
 [
  "Drag to rotate · Pinch to zoom · Tap a part",
  "拖动旋转 · 双指缩放 · 轻点部件"
 ],
 [
  "Primary · Facility",
  "一次侧 · 设施侧"
 ],
 [
  "Secondary · IT",
  "二次侧 · IT 侧"
 ],
 [
  "Heat through steel",
  "热量穿过钢板"
 ],
 [
  "Loading",
  "正在加载"
 ],
 [
  "Assembly groups",
  "装配分组"
 ],
 [
  "Clear selection",
  "清除选择"
 ],
 [
  "Effects",
  "演示效果"
 ],
 [
  "All on",
  "全部开启"
 ],
 [
  "All off",
  "全部关闭"
 ],
 [
  "Expand a group to choose individual pumps, filters or pipe routes.",
  "展开分组可单独选择水泵、过滤器或管路。"
 ],
 [
  "Dashed lines point to tanks hidden behind other parts.",
  "虚线指向被其他部件遮住的膨胀罐。"
 ],
 [
  "Locate",
  "定位"
 ],
 [
  "Flow",
  "水流"
 ],
 [
  "Heat",
  "换热"
 ],
 [
  "Section",
  "剖面"
 ],
 [
  "Primary",
  "一次侧"
 ],
 [
  "Facility supply → return",
  "设施侧供水 → 回水"
 ],
 [
  "Secondary",
  "二次侧"
 ],
 [
  "IT return → supply",
  "IT 侧回水 → 供水"
 ],
 [
  "Heat per exchanger",
  "单台换热量"
 ],
 [
  "Selected pump",
  "所选水泵"
 ],
 [
  "Suction",
  "吸入口"
 ],
 [
  "Axial inlet",
  "轴向进口"
 ],
 [
  "Discharge",
  "排出口"
 ],
 [
  "Upward outlet",
  "向上出口"
 ],
 [
  "Selected filter",
  "所选过滤器"
 ],
 [
  "Circuit",
  "所属回路"
 ],
 [
  "Inlet",
  "进口"
 ],
 [
  "Axial connection",
  "轴向接口"
 ],
 [
  "Outlet",
  "出口"
 ],
 [
  "Upward branch",
  "向上支管"
 ],
 [
  "Reference capacity",
  "参考容积"
 ],
 [
  "Location",
  "安装位置"
 ],
 [
  "Three mounting bays",
  "三个安装位"
 ],
 [
  "Review stage",
  "查看模式"
 ],
 [
  "Exterior geometry",
  "外部结构"
 ],
 [
  "Hot inlet temperature",
  "热侧进口温度"
 ],
 [
  "Operating example at one exchanger.",
  "单台板换的示例工况。"
 ],
 [
  "Operating assumptions",
  "工况假设"
 ],
 [
  "The water flow is 3 kg/s in each circuit and the specific heat is 4.18 kJ/(kg·K). The example assumes a UA of 18 kW/K, steady counterflow and negligible heat loss.",
  "两侧回路的水流量均为 3 kg/s，比热容均为 4.18 kJ/(kg·K)。本例取 UA 为 18 kW/K，假设为稳态逆流，并忽略对外散热。"
 ],
 [
  "CB210 reference",
  "CB210 参考资料"
 ],
 [
  "Play",
  "播放"
 ],
 [
  "Playing",
  "播放中"
 ],
 [
  "Paused",
  "已暂停"
 ],
 [
  "Assemble",
  "合拢"
 ],
 [
  "Reassembling",
  "正在合拢"
 ],
 [
  "Play animation (Space)",
  "播放动画（空格键）"
 ],
 [
  "Preparing animation…",
  "正在准备动画…"
 ],
 [
  "Animation unavailable",
  "动画不可用"
 ],
 [
  "Preparing effects…",
  "正在准备演示效果…"
 ],
 [
  "Loading assembly…",
  "正在加载整机…"
 ],
 [
  "Effects unavailable · change selection to retry",
  "演示效果不可用，请更改选择后重试"
 ],
 [
  "Tank labels only",
  "仅显示膨胀罐标签"
 ],
 [
  "All effects off",
  "所有效果已关闭"
 ],
 [
  "Exterior review · paused",
  "外观查看 · 已暂停"
 ],
 [
  "Pipe flow unavailable · select again to retry",
  "管路水流不可用，请重新选择以重试"
 ],
 [
  "Exterior review",
  "外观查看"
 ],
 [
  "Pump section",
  "水泵剖面"
 ],
 [
  "Filter section",
  "过滤器剖面"
 ],
 [
  "Upper connection",
  "上部接口"
 ],
 [
  "Lower connection",
  "下部接口"
 ],
 [
  "Installed exchanger",
  "机内板换"
 ],
 [
  "Pumps",
  "水泵"
 ],
 [
  "Angle filters",
  "角式过滤器"
 ],
 [
  "Pipe flow",
  "管路水流"
 ],
 [
  "Expansion tank labels",
  "膨胀罐标签"
 ],
 [
  "Side bays and filter bay",
  "侧舱和过滤器舱"
 ],
 [
  "Upper expansion tank",
  "上部膨胀罐"
 ],
 [
  "Lower expansion tank",
  "下部膨胀罐"
 ],
 [
  "Horizontal expansion tank / reservoir",
  "卧式膨胀罐／储液罐"
 ],
 [
  "Upper side bay",
  "上部侧舱"
 ],
 [
  "Lower side bay",
  "下部侧舱"
 ],
 [
  "Above the pumps",
  "水泵上方"
 ],
 [
  "Three reference vessels",
  "三只参考容器"
 ],
 [
  "Two vertical vessels stand on bottom support trays. The 5 gal reservoir is a horizontal cylindrical tank above the pumps. Select a capacity to inspect its installed shape and supports.",
  "两只立式容器放置在底部托架上。5 gal 储液罐为卧式圆筒容器，位于水泵上方。选择容积可查看对应容器的外形及支撑件。"
 ],
 [
  "The small vertical vessel rests on a bottom support ring and an L-shaped tray beside the high-voltage enclosures. Its underside has no external pipe connection.",
  "小型立式容器位于高压电气柜旁，由底部支撑环和 L 形托架承托。容器底面没有外置管路接口。"
 ],
 [
  "The larger vertical vessel is carried by its bottom support ring and a braced tray. The base is a mechanical support, with no external pipe connection underneath.",
  "较大的立式容器由底部支撑环和带斜撑的托架承托。底座仅用于机械支撑，下方没有外置管路接口。"
 ],
 [
  "The 5 gal reservoir is a horizontal cylindrical vessel above the pumps, behind the controls enclosure. The dished head, bolted end flange and short elbow follow the supplied photographs.",
  "5 gal 储液罐为卧式圆筒容器，位于水泵上方、控制柜后方。碟形封头、螺栓端法兰和短弯头按所提供的照片重建。"
 ],
 [
  "Illustrative operating point · per exchanger",
  "单台板换示例工况"
 ],
 [
  "Equal inlet temperatures · no heat transfer",
  "两侧进口温度相同，无热量传递"
 ],
 [
  "The 3D model could not load.",
  "三维模型加载失败。"
 ],
 [
  "Reassemble the CDU",
  "恢复 CDU 整机装配"
 ],
 [
  "Inspect the 15 assembly groups",
  "查看 15 个装配分组"
 ],
 [
  "Preparing exploded view…",
  "正在准备分解视图…"
 ],
 [
  "Exploded view unavailable. Select Explode to retry.",
  "分解视图不可用，请点击「分解」重试。"
 ],
 [
  "CDU exploded view",
  "CDU 分解视图"
 ],
 [
  "The frame stays fixed while complete assemblies separate. Select a group to identify its parts. Separation distances illustrate the installation.",
  "机架保持不动，各部件组整体分离。选择分组可查看所含部件。分离距离仅用于展示安装关系。"
 ],
 [
  "This view illustrates component relationships. The spacing and movement are for inspection and do not specify a maintenance sequence. The three tank exteriors are reconstructed.",
  "本视图用于说明部件之间的关系。间距与移动方式仅用于观察，不代表实际检修顺序。三只容器均为外形重建模型。"
 ],
 [
  "Exploded CDU with fifteen selectable assembly groups. Drag to rotate, scroll to zoom, or adjust Separation.",
  "CDU 分解视图含十五个可选装配分组。可拖动旋转、滚轮缩放或调整分离度。"
 ],
 [
  "Assemble the CDU to resume fluid effects",
  "合拢 CDU 后可恢复流动效果"
 ],
 [
  "Select a group to identify its parts. Drag the model to inspect the other side.",
  "选择一个分组查看其部件。拖动模型可观察另一侧。"
 ],
 [
  "Frame and base",
  "机架与底座"
 ],
 [
  "Pipework",
  "管路总成"
 ],
 [
  "Angle filter bank",
  "角式过滤器组"
 ],
 [
  "Y-strainer and valves",
  "Y 型过滤器与阀门"
 ],
 [
  "Power enclosures",
  "配电柜"
 ],
 [
  "Variable frequency drives",
  "变频器"
 ],
 [
  "Controls enclosure",
  "控制柜"
 ],
 [
  "The chassis stays in place as the reference for every component.",
  "底架保持原位，作为各部件的位置基准。"
 ],
 [
  "Headers, branches, hoses and their fittings lift together to reveal the exchanger connections.",
  "集管、支管、软管及其接头一同上移，露出板换接口。"
 ],
 [
  "One complete plate pack separates with its mounting brackets. The supplied plate geometry stays intact.",
  "整组板片随安装支架一同分离，保留原模型的板片几何。"
 ],
 [
  "The four angle filters, handles, clamps and shared manifolds move as one assembly.",
  "四台角式过滤器及手柄、卡箍和共用集管作为一个总成移动。"
 ],
 [
  "The side strainer separates with its adjoining isolation and control valves.",
  "侧面的过滤器与相连的隔离阀和控制阀一起分离。"
 ],
 [
  "The rear pump slides out with its support rails and mating pipe ends.",
  "后方水泵连同支撑导轨及配合管端一同滑出。"
 ],
 [
  "The front pump slides out with its support rails and mating pipe ends.",
  "前方水泵连同支撑导轨及配合管端一同滑出。"
 ],
 [
  "The two high-voltage enclosures separate with their doors and mounting tabs.",
  "两只高压电气柜随柜门和安装耳板一起分离。"
 ],
 [
  "The two drives separate with their lower mounting brackets.",
  "两台变频器随底部安装支架一起分离。"
 ],
 [
  "The controls enclosure moves with its door, hinge and mounting plate.",
  "控制柜连同柜门、铰链和安装板一起移动。"
 ],
 [
  "The upper vertical tank stays with its bottom tray. Its exterior is reconstructed from the reference.",
  "上部立式罐连同底部托盘一起移动，其外形依据参考资料重建。"
 ],
 [
  "The lower vertical tank stays with its bottom tray. Its exterior is reconstructed from the reference.",
  "下部立式罐连同底部托盘一起移动，其外形依据参考资料重建。"
 ],
 [
  "The horizontal cylindrical reservoir separates with its mounting bands and support feet.",
  "卧式圆筒储液罐连同固定箍带和支脚一起分离。"
 ],
 [
  "Complete CDU assembly. Drag to rotate, scroll to zoom, click a part for details. Arrow keys rotate, Home resets, Space plays or pauses.",
  "CDU 整机。拖动旋转，滚轮缩放，点击部件查看详情。方向键旋转，Home 键复位，空格键播放或暂停。"
 ],
 [
  "Component information",
  "部件信息"
 ],
 [
  "Close component information",
  "关闭部件信息"
 ],
 [
  "Plate heat exchangers",
  "板式换热器"
 ],
 [
  "Controls & power",
  "控制与配电"
 ],
 [
  "PLC controls enclosure",
  "PLC 控制柜"
 ],
 [
  "Power enclosure",
  "配电柜"
 ],
 [
  "Reads system sensors and coordinates pumps, valves and protective controls.",
  "采集系统传感器信号，协调水泵、阀门及保护控制。"
 ],
 [
  "Adjusts motor speed to control coolant flow and reduce pumping energy.",
  "调节电机转速，从而控制冷却液流量并降低泵送能耗。"
 ],
 [
  "Transfers heat from the IT coolant to facility water through separate plate channels.",
  "通过相互隔离的板间流道，将热量从 IT 侧冷却液传至设施侧水。"
 ],
 [
  "Circulates coolant through the secondary loop and provides the pressure needed to overcome flow resistance.",
  "驱动冷却液在二次侧回路循环，提供克服流动阻力所需的压差。"
 ],
 [
  "Traps particles in a removable screen to protect the exchangers and downstream equipment.",
  "可拆卸滤网截留杂质，保护板换和下游设备。"
 ],
 [
  "Screens particles from the primary water before it reaches the heat exchangers.",
  "在一次侧水进入板换前滤除颗粒杂质。"
 ],
 [
  "Houses electrical power distribution and protection equipment for the CDU.",
  "容纳 CDU 的配电与电气保护设备。"
 ],
 [
  "Provides expansion volume to accommodate coolant temperature changes and help stabilize loop pressure.",
  "为冷却液热胀冷缩提供容积，帮助稳定回路压力。"
 ],
 [
  "From facility",
  "来自设施侧"
 ],
 [
  "To facility",
  "去往设施侧"
 ],
 [
  "From IT load",
  "来自 IT 负载"
 ],
 [
  "To IT load",
  "去往 IT 负载"
 ],
 [
  "Impeller",
  "叶轮"
 ],
 [
  "Shaft",
  "泵轴"
 ],
 [
  "Screen",
  "滤网"
 ],
 [
  "Not available",
  "不可用"
 ],
 [
  "Switch language",
  "切换语言"
 ],
 [
  "Horizontal tank",
  "卧式罐"
 ],
 [
  "Expansion tank",
  "膨胀罐"
 ],
 [
  "Inspect this part",
  "查看此部件"
 ]
]);
const numbered={'Heat exchanger':'板式换热器','Plate heat exchanger':'板式换热器','Angle filter':'角式过滤器','Filter':'过滤器','Pump':'水泵','Power enclosure':'配电柜','Variable frequency drive':'变频器'};
const modes={'flow running':'水流播放中','flow paused':'水流已暂停','assembly intact':'完整装配'};
export function translate(value){
  const s=value.trim().replace(/\s+/g,' ');if(!s)return value;
  let tr=dictionary.get(s),m;
  if(!tr){
    if(m=s.match(/^(.+) · CDU Anatomy$/))tr=translate(m[1])+' · CDU 结构解析';
    else if(m=s.match(/^(.+) options, (\d+) of (\d+) on$/))tr=translate(m[1])+'选项，已开启 '+m[2]+'/'+m[3];
    else if(m=s.match(/^(\d+) percent separated$/))tr='分离度 '+m[1]+'%';
    else if(m=s.match(/^(\d+) assembly groups · (\d+%)$/))tr=m[1]+' 个装配分组 · '+m[2];
    else if(m=s.match(/^(.+) · (flow running|flow paused|assembly intact)$/))tr=translate(m[1])+' · '+modes[m[2]];
    else if(m=s.match(/^Loading assembly… (\d+%)$/))tr='正在加载整机… '+m[1];
    else if(m=s.match(/^(\d+ gal) expansion tank$/))tr=m[1]+' 膨胀罐';
    else if((m=s.match(/^(.+) (\d+)$/))&&numbered[m[1]])tr=numbered[m[1]]+' '+m[2];
  }
  return tr?value.slice(0,value.length-value.trimStart().length)+tr+value.slice(value.trimEnd().length):value;
}
