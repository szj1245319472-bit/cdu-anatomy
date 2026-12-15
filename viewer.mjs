import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { describeInstalledCores, createVolumeField } from './volume-field.mjs';
import { createAnatomyMaterials, createContactShadow } from './anatomy-materials.mjs';
import { createVolumeCompositor } from './volume-compositor.mjs';
import { operatingPoint } from './thermal-model.mjs';
import { createCircuitLabels } from './circuit-labels.mjs';
import { locateCircuits } from './hydraulic-circuits.mjs';
import { createPipeFluid } from './pipe-fluid.mjs';
import { describeInstalledPumps, createPumpSections, createPumpLabels } from './pump-section.mjs';
import { describePumpFlow } from './pump-fluid.mjs';
import { describeInstalledFilters, createFilterSections, createFilterLabels } from './filter-section.mjs';
import { prepareFilterGeometry } from './filter-lod.mjs';
import { describeFilterFlow } from './filter-fluid.mjs';
import { createExpansionTanks,createTankLabels,expansionTankSpecs } from './expansion-tanks.mjs';
import { initialEffects, overviewPlan, createEffectControls } from './overview-effects.mjs';
import { createExplodedAssembly, createExplodeList } from './exploded-assembly.mjs';
import { createComponentInfo } from './component-info.mjs';
import { cadCreases } from './cad-creases.mjs';
import { motionDetail } from './motion-detail.mjs';
import { createCadBatches } from './cad-batches.mjs';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

const $=id=>document.getElementById(id),stage=$('stage'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const collectionToggle = $('collection-toggle');
collectionToggle.addEventListener('click', () => {
  const expanded = collectionToggle.getAttribute('aria-expanded') === 'true';
  collectionToggle.setAttribute('aria-expanded', String(!expanded));
});
$('breadcrumb-collection').addEventListener('click', () => {
  collectionToggle.setAttribute('aria-expanded', 'true');
});
for (const link of document.querySelectorAll('[data-component]')) {
  link.addEventListener('click', () => {
    collectionToggle.setAttribute('aria-expanded', 'false');
    setComponent(link.dataset.component);
  });
}
const componentRoutes = new Map([...document.querySelectorAll('[data-component]')].map(link => [link.hash, link.dataset.component]));
componentRoutes.set('', 'overview');
window.addEventListener('hashchange', () => {
  const next = componentRoutes.get(location.hash);
  if (next) setComponent(next);
});

const initialComponent = componentRoutes.get(location.hash) ?? 'overview';
const defaultAngles = { overview: 'overview', exchanger: 'service', pump: 'pump', filters: 'filters', tanks: 'tanks' };
let defaultAngle = defaultAngles[initialComponent];
const cameraDirections = { service: [-4.6, 1.95, 3.2], ports: [0, .58, 5], rear: [3.2, 2, -4.2], iso: [3.4, 2.3, 4.2], pump: [6, 2, 3.3], 'pump-detail': [6, 2, 3.3], filters: [0, 1, -6], 'filter-detail': [3, 1, -6] };
Object.assign(cameraDirections,{overview:[-4,1.95,-5.1],tanks:[6,1.55,-3.6],'tank-detail':[6,.65,-1.4]});
const traceButtons = [...document.querySelectorAll('[data-trace]')];
const startPaused = new URLSearchParams(window.location.search).get('paused') === '1';
const state={view:'assembly',component:initialComponent,tank:-1,pump:0,pumpLesson:2,pumpSection:true,filter:0,filterBank:0,filterLesson:2,filterSection:true,angle:defaultAngle,trace:'off',playing:!['pump','tanks'].includes(initialComponent)&&!reduced.matches&&!startPaused,loaded:false,loading:true,visible:true,lesson:2,xray:true,flowMix:0,simTime:0};
const selection = initialEffects();
let overview = overviewPlan(selection), overviewPlaying = !startPaused && !reduced.matches;
const effectControls = createEffectControls($('overview-effects'), selection, plan => {
  const cutsChanged = overview.heat !== plan.heat || overview.pumpMask !== plan.pumpMask || overview.filterMask !== plan.filterMask;
  overview = plan;
  if (state.component !== 'overview') return;
  setMaterials();
  syncPlay();
  // Pipe ink uses the existing depth pass. Tank leaders are a DOM overlay.
  dirty ||= cutsChanged;
  run();
});
function thermalSection() {
  if (isExploded()) return false;
  return state.component === 'overview' ? overview.heat : state.component === 'exchanger' && state.xray && state.lesson > 0;
}
function thermalStep() {
  return state.component === 'exchanger' ? state.lesson : 2;
}
function turningPumps() {
  if (isExploded()) return false;
  return state.component === 'overview' ? overview.pumpMask !== 0
    : state.component === 'pump' && state.pumpSection && state.pumpLesson === 2;
}
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,100),bounds=new T.Box3(),sourceMatrices=new Map();
const fitPoints=[];
let renderer,controls,assembly,flows,compositor,appearance,circuitLabels,pumps,pumpSections,pumpLabels,filters,filterSections,filterLabels,expansionTanks,tankLabels,frame=0,last=0,ticking=false,dirty=true,settleFrames=2,transition=null,thermal=operatingPoint();
let explodedAssembly,explodeList,assembledCamera,explosionClosing=false,explosionNeedsFit=false;
let componentInfo,detail,cadBatches,softwareRenderer=false;
function isExploded() { return state.view === 'exploded'; }
scene.background=new T.Color('#fbfbfa');
function scheduleFrame(){if(renderer&&!frame&&!ticking&&state.visible&&!document.hidden){last=0;frame=requestAnimationFrame(tick);}}
function run(){settleFrames=Math.max(2,settleFrames);scheduleFrame();}
function busy(value,text){state.loading=value;effectControls.setBusy(value||isExploded());stage.setAttribute('aria-busy',String(value));$('loading').classList.toggle('done',!value);if(text)$('loading-text').textContent=text;document.querySelectorAll('#explode,#xray,#hot-in,[data-lesson],[data-angle],[data-trace],[data-pump],[data-pump-lesson],[data-filter],[data-filter-kind],[data-filter-lesson],[data-tank]').forEach(e=>e.disabled=value);syncPlay();}
function fail(error){console.error(error);state.loading=false;state.loaded=false;$('loading').classList.add('done');$('fallback').hidden=false;$('fallback').querySelector('span').textContent='The complete CDU could not load. Reload this page to try again.';syncPlay();}
$('retry').onclick=()=>location.reload();
try{
  renderer=new T.WebGLRenderer({alpha:true,powerPreference:'high-performance',preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xffffff,0);
  const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'';
  softwareRenderer=/Basic Render|SwiftShader|llvmpipe|Software Rasterizer/i.test(gpu);
  stage.append(renderer.domElement);renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('role','img');renderer.domElement.setAttribute('aria-label','Complete assembled CDU with flow and heat animation in the installed exchangers. Drag to rotate, scroll to zoom. Arrow keys rotate, Home restores the complete view, Space pauses or plays.');
  controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.09;controls.enablePan=false;controls.minZoom=.55;controls.maxZoom=3;controls.maxPolarAngle=Math.PI*.93;
  controls.addEventListener('start',()=>{transition=null;run();});controls.addEventListener('change',()=>{dirty=true;run();});controls.addEventListener('end',run);
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();fail(new Error('WebGL context lost'));});
}catch(error){fail(error);}
function projection(){const h=camera.userData.height||4,aspect=stage.clientWidth/stage.clientHeight;camera.left=-h*aspect/2;camera.right=h*aspect/2;camera.top=h/2;camera.bottom=-h/2;camera.updateProjectionMatrix();}
function pose(angle,keepDirection=false){
  const explodedPoints = isExploded() ? explodedAssembly.fitPoints() : null;
  const focus = explodedPoints ? new T.Box3().setFromPoints(explodedPoints) : bounds.clone();
  if (angle === 'pump-detail' && pumps) {
    const z = pumps[state.pump].point([0, 0, 0]).z;
    focus.min.set(-.18, .17, z - .23);
    focus.max.set(.40, .77, z + .23);
  }
  if (angle === 'filter-detail' && filters) {
    const filter = filters[state.filter];
    if (filter.kind === 0) {
      const x = filter.point([0,0,0]).x;
      focus.min.set(x-.11, 1.01, -.43);
      focus.max.set(x+.11, 1.33, .30);
    } else {
      focus.min.set(.44, 1.06, .12);
      focus.max.set(.71, 1.68, .62);
    }
  }
  if(angle==='tank-detail'&&expansionTanks) {
    focus.makeEmpty();
    for(const tank of expansionTanks.tanks)if(state.tank<0||tank.index===state.tank)focus.union(tank.box);
    focus.expandByScalar(.055);
  }
  const center = focus.getCenter(new T.Vector3());
  const direction = new T.Vector3(...(cameraDirections[angle] ?? cameraDirections.iso)).normalize();
  if (keepDirection) direction.copy(camera.position).sub(controls.target).normalize();
  if (angle === 'filter-detail' && state.filter < 4) {
    if (state.filter === 0) direction.set(-6, .8, -4).normalize();
    else if (state.filter === 3) direction.set(-3, 1, -6).normalize();
    else direction.set(0, 1, -6).normalize();
  }
  if ((angle === 'filters' || angle === 'filter-detail') && state.filter === 4) direction.set(1.6, 1, 8).normalize();
  if ((angle === 'pump' || angle === 'pump-detail') && state.pump === 1) direction.z *= -1;
  if(angle==='tank-detail'&&state.tank===2)direction.set(-6,.55,1.1).normalize();
  const fittingCamera = new T.OrthographicCamera(-1, 1, 1, -1, .01, 100);
  fittingCamera.position.copy(center).addScaledVector(direction, 9);
  fittingCamera.lookAt(center);
  fittingCamera.updateMatrixWorld();

  const projected = new T.Box3();
  const sample = new T.Vector3();
  const points = angle.endsWith('-detail')
    ? [0,1,2,3,4,5,6,7].map(i => new T.Vector3(i & 1 ? focus.max.x : focus.min.x, i & 2 ? focus.max.y : focus.min.y, i & 4 ? focus.max.z : focus.min.z))
    : explodedPoints ?? fitPoints;
  for (const point of points) {
    projected.expandByPoint(sample.copy(point).applyMatrix4(fittingCamera.matrixWorldInverse));
  }

  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const margin = T.MathUtils.clamp(width * .035, 16, 26);
  const projectedSize = projected.getSize(new T.Vector3());
  const scale = Math.max(projectedSize.x / Math.max(1, width - 2 * margin), projectedSize.y / Math.max(1, height - 2 * margin));
  const projectedCenter = projected.getCenter(new T.Vector3());
  const target = center.clone()
    .addScaledVector(new T.Vector3().setFromMatrixColumn(fittingCamera.matrixWorld, 0), projectedCenter.x)
    .addScaledVector(new T.Vector3().setFromMatrixColumn(fittingCamera.matrixWorld, 1), projectedCenter.y);
  const distance = Math.max(9, bounds.getSize(new T.Vector3()).length() * 3);
  return {target, position: target.clone().addScaledVector(direction, distance), height: scale * height};
}
function setAngle(angle,instant=false){
  // Exterior review is deliberately still, including inspection presets.
  // Jump straight to the installed vessel instead of orbiting through CAD.
  instant=instant||state.component==='tanks';
  state.angle=angle;document.querySelectorAll('[data-angle]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.angle===angle)));if(bounds.isEmpty())return;
  const p=pose(angle);if(instant||reduced.matches){camera.position.copy(p.position);controls.target.copy(p.target);camera.userData.height=p.height;camera.zoom=1;projection();camera.lookAt(p.target);controls.update();transition=null;}
  else transition={at:performance.now(),from:{position:camera.position.clone(),target:controls.target.clone(),height:camera.userData.height||p.height,zoom:camera.zoom},to:p};dirty=true;run();
}
function setMaterials(){
  if (filterSections) filterSections.root.visible = !isExploded();
  if (isExploded()) {
    pumpSections?.setMask(0);
    filterSections?.setMask(0);
    compositor?.overview(null);
    return;
  }
  if (state.component === 'overview') {
    pumpSections?.setMask(overview.pumpMask);
    filterSections?.setMask(overview.filterMask);
    compositor?.overview(overview);
    return;
  }
  pumpSections?.select(state.pump, state.component === 'pump' && state.pumpSection);
  filterSections?.select(state.filter, state.component === 'filters' && state.filterSection);
  compositor?.pump(state.pump, state.component === 'pump' && state.pumpSection && state.pumpLesson === 2);
  compositor?.filter(state.filter,state.component==='filters'&&state.filterSection&&state.filterLesson===2);
}
function syncThermal(){const p=thermal;$('hot-temperatures').textContent=p.hotIn.toFixed(1)+' → '+p.hotOut.toFixed(1)+' °C';$('cool-temperatures').textContent=p.coolIn.toFixed(1)+' → '+p.coolOut.toFixed(1)+' °C';$('heat-value').textContent=p.heat.toFixed(1)+' kW';$('hot-in-value').textContent=p.hotIn.toFixed(0)+' °C';$('thermal-status').textContent=Math.abs(p.heat)<.01?'Equal inlet temperatures: no heat transfer.':'Operating example at one exchanger.';}
const lessons=[
  {title:'Locate the exchangers',text:'The three exchangers sit in the upper frame. Rotate the CDU to see how they sit above the pumps and connect to the pipework.'},
  {title:'Follow the two streams',text:'IT return starts at the upper right and primary water starts at the lower right. Each stream crosses its channel, turns at the end and continues in the opposite direction through its next channel.'},
  {title:'Heat crosses the plates',text:'IT return cools from orange to gold. Primary water warms from blue to light blue. Each stream keeps its temperature colour through the turn and changes gradually along the next channel.'}
];
const pumpLessons=[
  {title:'Locate the installed pumps',text:'Two horizontal pumps sit on the lower frame. Select a pump, then open its section to inspect the mechanism in place.'},
  {title:'Inspect the pump head',text:'The opening reveals the impeller, shaft and inner passage inside the installed pump. Suction and discharge stay connected to the CDU pipework.'},
  {title:'Follow water through the pump',text:'Water enters along the shaft axis and moves outward between the rotating vanes. The volute collects the flow and carries it into the upward discharge.'}
];
const filterLessons = {
  bank: [
    {title:'Locate the four-filter bank',text:'Four angle filters sit below the exchangers. They share an inlet manifold from the pumps and an outlet manifold to the exchangers. Select 1–4 to inspect each installed filter.'},
    {title:'Inspect the angle filter',text:'The casing window follows your view around the cylindrical screen. The axial inlet connects to the front manifold; the side outlet turns upward toward the exchangers. The other three filters stay assembled.'},
    {title:'Follow water through the screen',text:'Water enters the basket axially, crosses the screen and collects in the surrounding passage. The side outlet carries it upward toward the exchangers. Orange follows the secondary circuit.'}
  ],
  y: [
    {title:'Locate the Y-strainer',text:'The Y-strainer is installed on the primary circuit at the side of the CDU. Its screen occupies the diagonal branch between the upper inlet and lower outlet.'},
    {title:'Inspect the Y-strainer',text:'The opening reveals the perforated basket inside the diagonal branch. The upper and lower connections remain attached, and the end cover stays in its installed position.'},
    {title:'Follow the primary water',text:'Blue water arrives through the upper connection, enters the angled basket and passes through its screen. It collects in the surrounding passage and leaves through the lower connection. The moving highlights show the flow direction.'}
  ]
};
function filterName() { return state.filter === 4 ? 'Y-strainer' : 'Angle filter '+(state.filter+1); }
function syncText(){
  const tank=expansionTankSpecs[state.tank];
  const lesson = state.component === 'overview' ? { title:'', text:'' }
    : state.component === 'pump' ? pumpLessons[state.pumpLesson]
    : state.component === 'filters' ? filterLessons[state.filter===4?'y':'bank'][state.filterLesson]
    : state.component === 'tanks' ? {title:tank?.name??'Three reference vessels',text:tank?.text??'Two vertical vessels stand on bottom support trays. The 5 gal reservoir is a horizontal cylindrical tank above the pumps. Select a capacity to inspect its installed shape and supports.'} : lessons[state.lesson];
  $('detail-title').textContent=lesson.title;
  $('detail-text').textContent=lesson.text;
  document.querySelectorAll('[data-lesson]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.lesson)===state.lesson)));
  document.querySelectorAll('[data-pump-lesson]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.pumpLesson)===state.pumpLesson)));
  document.querySelectorAll('[data-pump]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.pump)===state.pump)));
  $('selected-pump-name').textContent='Pump '+(state.pump+1);
  document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.filter)===state.filter)));
  document.querySelectorAll('[data-filter-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filterKind===(state.filter===4?'y':'bank'))));
  document.querySelectorAll('[data-filter-lesson]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.filterLesson)===state.filterLesson)));
  $('filter-members').hidden=state.filter===4;
  $('selected-filter-name').textContent=filterName();
  $('filter-circuit').textContent=state.filter===4?'Primary · Facility':'Secondary · IT';
  $('filter-inlet').textContent=state.filter===4?'Upper connection':'Axial connection';
  $('filter-outlet').textContent=state.filter===4?'Lower connection':'Upward branch';
  document.querySelectorAll('[data-tank]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.tank)===state.tank)));
  $('tank-capacity').textContent=tank?.capacity??'2 / 13 / 5 gal';
  $('tank-location').textContent=tank?.location??'Side bays and filter bay';
  syncThermal();
  syncPlay();
}
function syncComponent(){
  const component = {
    overview: { name:'System overview', title:'CDU system overview', id:'overview', section:'', checked:false, angles:['overview','service','ports','rear'],
      description:'Assembly shows the exchanger, filter bank and pump together. Switch to Rear for the Y-strainer and expansion tanks.',
      footer:'Cutaways and fluid motion illustrate how the installed components work. The three expansion tanks are exterior reconstructions.',
      aria:'Assembled CDU with independently selectable exchanger, pump, filter, pipe and tank label effects.' },
    exchanger: {name:'Plate heat exchanger',title:'Heat transfer inside the CDU',id:'plate-heat-exchanger',section:'Thermal section',checked:state.xray,angles:['iso','service','ports','rear'],
      description:'Select a pipe to show its flow. Select it again to hide the flow. In the Ports view, the primary connections are on the left and the secondary connections are on the right.',
      footer:'The supplied CDU model defines the pipe routes and port positions. The S-shaped section and operating values illustrate the flow.',
      aria:'Complete assembled CDU with flow and heat animation in the installed exchangers.'},
    pump: {name:'Pump',title:'Inside the CDU pump',id:'pump',section:'Pump section',checked:state.pumpSection,angles:['pump','pump-detail','iso','rear'],
      description:'Select Flow and press Play to follow water through the installed pump. Pump detail brings the mechanism closer; Assembly restores the complete CDU.',
      footer:'The supplied CDU CAD defines the housing and installation. The internal geometry and slowed playback illustrate the pump mechanism.',
      aria:'Complete CDU with a cutaway, rotating impeller and flowing water in the selected installed pump.'},
    filters: {name:'Filters',title:'Inside the CDU filters',id:'filters',section:'Filter section',checked:state.filterSection,angles:['filters','filter-detail','iso','rear'],
      description:'Select Flow and press Play to follow water through the installed filter. Filter detail brings the screen closer; Assembly restores the complete CDU.',
      footer:'Filter housings and installation positions come from the supplied CDU CAD. Screens are simplified, and fluid motion illustrates the filtration path.',
      aria:'Complete CDU with flowing water through the screen in the selected installed angle filter or Y-strainer.'},
    tanks: {name:'Expansion tanks',title:'Expansion tanks in the CDU',id:'expansion-tanks',section:'Exterior review',checked:false,angles:['tanks','tank-detail','iso','rear'],
      description:'Select a capacity to inspect the vessel in place. Assembly restores the complete CDU. Drag to rotate and check the installation.',
      footer:'The three vessels are exterior reconstructions from the supplied image. Capacities follow its labels; dimensions and mounting details are approximate. The original CDU parts retain their positions.',
      aria:'Complete assembled CDU with two vertical expansion tanks on bottom trays and a horizontal cylindrical reservoir. Exterior review, paused.'}
  }[state.component];
  if (isExploded()) Object.assign(component,{
    title:'CDU exploded view',
    description:'The frame stays fixed while complete assemblies separate. Select a group to identify its parts. Separation distances illustrate the installation.',
    footer:'This view illustrates component relationships. The spacing and movement are for inspection and do not specify a maintenance sequence. The three tank exteriors are reconstructed.',
    aria:'Exploded CDU with fifteen selectable assembly groups. Drag to rotate, scroll to zoom, or adjust Separation.'
  });
  document.title=component.name+' · CDU Anatomy';
  $('component-name').textContent=component.name;
  document.querySelector('h1').textContent=component.title;
  document.querySelector('main').id=component.id;
  document.querySelector('.skip-link').href='#'+component.id;
  $('section-label').textContent=component.section;
  $('xray').checked=component.checked;
  const whole = state.component === 'overview';
  $('overview-effects').hidden = !whole || isExploded();
  $('exploded-details').hidden = !isExploded();
  $('explode-controls').hidden = !isExploded();
  $('explode').hidden = !whole;
  $('explode').setAttribute('aria-pressed',String(isExploded()));
  $('explode-label').textContent = isExploded() && !explosionClosing ? 'Assemble' : 'Explode';
  effectControls.setBusy(state.loading || isExploded());
  document.querySelector('.lesson-copy').hidden = whole;
  document.querySelector('.explanation').setAttribute('aria-labelledby', isExploded() ? 'explode-title' : whole ? 'effects-title' : 'detail-title');
  document.querySelector('.section-toggle').hidden=whole||state.component==='tanks';
  $('tank-selector').hidden=state.component!=='tanks';$('tank-facts').hidden=state.component!=='tanks';
  for(const link of document.querySelectorAll('[data-component]')){
    if(link.dataset.component===state.component)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  for(const selector of ['#pipe-controls','#exchanger-lessons','#exchanger-facts','.reference-link'])document.querySelector(selector).hidden=state.component!=='exchanger';
  for(const selector of ['.temperature-control','.assumptions','.legend'])document.querySelector(selector).hidden=isExploded() || !whole&&state.component!=='exchanger';
  for(const name of ['pump','filter'])for(const suffix of ['selector','lessons','facts'])$(name+'-'+suffix).hidden=state.component!==(name==='filter'?'filters':'pump');
  for(const button of document.querySelectorAll('[data-angle]'))button.hidden=!component.angles.includes(button.dataset.angle);
  document.querySelector('.figure-description').textContent=component.description;
  document.querySelector('.page-footer p').textContent=component.footer;
  stage.setAttribute('aria-label',component.aria);
  renderer?.domElement.setAttribute('aria-label',component.aria+' Drag to rotate, scroll to zoom. Arrow keys rotate, Home restores the complete view.');
  if(circuitLabels)circuitLabels.element.hidden=state.component!=='exchanger';
  syncText();
}
function setComponent(component){
  componentInfo?.clear();
  if(state.component===component){if(isExploded())setExplosion(0,true);return;}
  if(isExploded()) {
    explodedAssembly.restore();
    state.view='assembly';
    explosionClosing=false;
    explodeList.clear();
  }
  if (state.component === 'overview') {
    overviewPlaying = state.playing;
    compositor?.overview(null);
  }
  state.component=component;
  defaultAngle=defaultAngles[component];
  state.playing=component==='overview' && overviewPlaying && !reduced.matches;
  state.trace='off';
  traceButtons.forEach(button=>button.setAttribute('aria-pressed','false'));
  compositor?.trace('off');
  state.flowMix=thermalSection()?1:0;
  syncComponent();
  setMaterials();
  if(state.loaded)setAngle(defaultAngle,true);
  dirty=true;
  run();
}
function canAnimate() {
  if(!state.loaded || reduced.matches || isExploded())return false;
  if(state.component==='overview')return overview.animated;
  if(state.component==='tanks')return false;
  if(state.component==='filters')return state.filterSection&&state.filterLesson===2;
  return state.component==='pump' ? state.pumpSection && state.pumpLesson===2 : state.trace !== 'off' || state.xray && state.lesson > 0;
}
function syncPlay(){
  const button = $('play');
  const enabled = canAnimate();
  const playing = state.playing && enabled;
  button.disabled = !enabled;
  button.setAttribute('aria-pressed', String(playing));
  $('play-label').textContent = isExploded() || reduced.matches || state.component==='tanks' || state.component==='filters'&&state.filterLesson!==2 || state.component==='pump' && state.pumpLesson!==2 ? 'Paused' : playing ? 'Pause' : 'Play';
  if (isExploded()) {
    button.title = 'Assemble the CDU to resume fluid effects';
  } else if (reduced.matches) {
    button.title = 'Reduced motion is enabled';
  } else if (!state.loaded) {
    button.title = 'Wait for the CDU to load';
  } else if (!enabled) {
    button.title = state.component==='overview'?'Enable a cutaway or pipe flow to animate':state.component==='tanks'?'Paused for exterior review':state.component==='filters'?'Select Flow to animate the installed filter':state.component==='pump'?'Select Flow to animate the installed pump':'Show pipe flow or the thermal section to animate';
  } else {
    button.title = playing ? 'Pause animation (Space)' : 'Play animation (Space)';
  }
  $('pause-icon').innerHTML = playing ? '<path d="M7 5v10M13 5v10"/>' : '<path d="M7 4l9 6-9 6z"/>';
  $('stage-readout').textContent=state.component==='overview'
    ? overview.animated ? (playing?'Playing':'Paused') : overview.labels?'Tank labels only':'All effects off'
    : state.component==='tanks' ? (expansionTankSpecs[state.tank]?.capacity??'Three reconstructed vessels')+' · exterior review · paused' : state.component==='filters'
    ? filterName()+' · '+(state.filterLesson===2&&state.filterSection?(playing?'flow running':'flow paused'):state.filterSection?'static section':'installed assembly')
    : state.component==='pump'
    ? 'Pump '+(state.pump+1)+' · '+(state.pumpLesson===2 && state.pumpSection ? (playing?'flow running':'flow paused') : state.pumpSection?'static section':'installed assembly')
    : state.xray&&state.lesson>0?'Installed exchanger · S-shaped flow':'Complete CDU · assembly intact';
  if(isExploded()) $('stage-readout').textContent=explosionClosing ? 'Reassembling' : '15 assembly groups · '+$('explode-value').textContent;
}
function togglePlay(){if(!canAnimate())return;state.playing=!state.playing;syncPlay();run();}
function cameraState() {
  return {position:camera.position.clone(),target:controls.target.clone(),height:camera.userData.height,zoom:camera.zoom,angle:state.angle};
}
function setExplosion(value,close=false) {
  if(!state.loaded)return;
  if(!isExploded()) {
    if(value===0)return;
    assembledCamera=cameraState();
    state.view='exploded';
    state.flowMix=0;
    explodeList.clear();
  }
  transition=null;
  explosionClosing=close;
  explodedAssembly.setTarget(value/100,reduced.matches);
  explosionNeedsFit=true;
  $('explode-amount').value=value;
  $('explode-value').textContent=value+'%';
  $('explode-amount').setAttribute('aria-valuetext',value+' percent separated');
  syncComponent();setMaterials();dirty=true;run();
}
$('explode').onclick=()=>setExplosion(isExploded() && !explosionClosing ? 0 : 100,isExploded() && !explosionClosing);
$('explode-amount').oninput=e=>setExplosion(Number(e.target.value));
document.addEventListener('keydown',e=>{if(e.key==='Escape' && isExploded()){e.preventDefault();setExplosion(0,true);}});
async function loadAssembly(){
  busy(true,'Loading the complete CDU…');
  try{
    const modelBytes=Number(document.querySelector('meta[name="cdu-model-bytes"]')?.content);
    const gltf=await new GLTFLoader().loadAsync('./overview.glb?v=restored-drives',e=>{
      // Fetch streams report decoded bytes, while Content-Length can describe compressed bytes.
      const total=modelBytes||e.total;
      if(total){
        const progress=Math.min(100,Math.floor(e.loaded/total*100));
        $('loading-text').textContent=progress>=100?'Preparing the complete CDU…':'Loading the complete CDU… '+progress+'%';
      }
    });assembly=gltf.scene;assembly.name='Original assembled CDU';assembly.updateMatrixWorld(true);
    const cores=describeInstalledCores(T,assembly),coreByID=new Map(cores.map(c=>[c.id,c]));
    pumps=describeInstalledPumps(T,assembly);
    const pumpByID=new Map(pumps.map(pump=>[pump.id,pump]));
    filters=describeInstalledFilters(T,assembly);
    prepareFilterGeometry(T,filters);
    const filterByID=new Map(filters.map(filter=>[filter.id,filter]));
    const { circuits, byPart } = locateCircuits(T, assembly, cores);
    appearance = createAnatomyMaterials(T);
    const pipes = createPipeFluid(T, assembly, circuits, byPart);
    for (const circuit of circuits) {
      const button = traceButtons.find(button => button.dataset.trace === circuit.key);
      button.style.setProperty('--pipe-colour', circuit.pipeColor);
      button.style.setProperty('--route-ink', circuit.ink);
      button.title = circuit.route + ' · ' + (circuit.row === 'upper' ? 'upper' : 'lower') + ' exchanger port';
    }
    const creases=new WeakMap();
    let yieldAt=performance.now()+14;
    for (const [index, node] of assembly.children.entries()) {
      const id = Number(node.userData.sourceNode), core = coreByID.get(id);
      const pump = pumpByID.get(id);
      const filter = filterByID.get(id);
      const material = appearance.surface(core, index + 1, pump, '#ffffff', filter);
      const meshes = [];
      node.traverse(object => { if (object.isMesh) meshes.push(object); });
      for (const mesh of meshes) {
        const original = mesh.material;
        mesh.material = material;
        if (Array.isArray(original)) original.forEach(m => m.dispose());
        else original?.dispose();
        if(!creases.has(mesh.geometry))creases.set(mesh.geometry,cadCreases(T,mesh.geometry));
        const lines = new T.LineSegments(creases.get(mesh.geometry), appearance.creases(core, pump, filter));
        lines.name = 'Source mechanical creases';
        mesh.add(lines);
        if (performance.now()>yieldAt) {
          $('loading-text').textContent = 'Preparing the assembled model…';
          await new Promise(requestAnimationFrame);
          yieldAt=performance.now()+14;
        }
      }
      const box=new T.Box3().setFromObject(node);for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])fitPoints.push(new T.Vector3(x,y,z));
    }
    scene.add(assembly);assembly.updateMatrixWorld(true);for(const n of assembly.children)sourceMatrices.set(Number(n.userData.sourceNode),n.matrixWorld.toArray());bounds.setFromObject(assembly);
    expansionTanks=createExpansionTanks(T,appearance);scene.add(expansionTanks.root);expansionTanks.root.updateMatrixWorld(true);
    for(const tank of expansionTanks.tanks) {
      bounds.union(tank.box);
      for(const x of [tank.box.min.x,tank.box.max.x])for(const y of [tank.box.min.y,tank.box.max.y])for(const z of [tank.box.min.z,tank.box.max.z])fitPoints.push(new T.Vector3(x,y,z));
    }
    flows=createVolumeField(T,cores);flows.setHotIn(thermal.hotIn);scene.add(flows.root);
    scene.add(createContactShadow(T,bounds));
    pumpSections=createPumpSections(T,pumps,appearance);scene.add(pumpSections.root);
    filterSections=createFilterSections(T,filters,appearance);scene.add(filterSections.root);
    const pumpFlows=describePumpFlow(T,assembly,pumps);
    const filterFlows=describeFilterFlow(T,assembly,filters);
    compositor=createVolumeCompositor(T,renderer,scene,camera,flows,pipes,pumpSections,pumpFlows,filterFlows);
    circuitLabels=createCircuitLabels(T,stage,circuits,cores);
    pumpLabels=createPumpLabels(T,stage,pumps);
    filterLabels=createFilterLabels(T,stage,filters,assembly,expansionTanks.root);
    tankLabels=createTankLabels(T,stage,expansionTanks.tanks,assembly);
    explodedAssembly=createExplodedAssembly(T,assembly,expansionTanks.tanks);
    if(softwareRenderer){
      cadBatches=createCadBatches(T,assembly,explodedAssembly.groups);
      scene.add(cadBatches.root);
      compositor.setSoftwareMode();
    }
    explodeList=createExplodeList($('exploded-details'),explodedAssembly,()=>{dirty=true;run();});
    componentInfo=createComponentInfo(T,stage,assembly,expansionTanks.tanks,compositor,scheduleFrame,reduced);
    if(MeshoptSimplifier.supported)MeshoptSimplifier.ready.then(()=>{
      detail=motionDetail(T,assembly,MeshoptSimplifier,softwareRenderer);
      detail.schedule();
    }).catch(error=>console.warn('Using full CAD during motion',error));
    state.loaded=true;state.flowMix=thermalSection()&&(state.component==='overview'||reduced.matches)?1:0;busy(false);syncComponent();setMaterials();setAngle(defaultAngle,true);dirty=true;run();
  }catch(error){fail(error);}
}
document.querySelectorAll('[data-angle]').forEach(b=>b.onclick=()=>setAngle(b.dataset.angle));document.querySelectorAll('[data-lesson]').forEach(b=>b.onclick=()=>{state.lesson=Number(b.dataset.lesson);syncText();dirty=true;run();});
for(const button of document.querySelectorAll('[data-pump]'))button.onclick=()=>{
  state.pump=Number(button.dataset.pump);syncText();setMaterials();setAngle(state.angle,true);dirty=true;run();
};
for(const button of document.querySelectorAll('[data-pump-lesson]'))button.onclick=()=>{
  state.pumpLesson=Number(button.dataset.pumpLesson);state.pumpSection=state.pumpLesson>0;
  state.playing=false;$('xray').checked=state.pumpSection;syncText();setMaterials();dirty=true;run();
};
function selectFilter(index) {
  state.filter=index;
  if(index<4)state.filterBank=index;
  syncText();setMaterials();setAngle(state.angle,true);dirty=true;run();
}
for(const button of document.querySelectorAll('[data-filter]'))button.onclick=()=>selectFilter(Number(button.dataset.filter));
for(const button of document.querySelectorAll('[data-filter-kind]'))button.onclick=()=>selectFilter(button.dataset.filterKind==='y'?4:state.filterBank);
for(const button of document.querySelectorAll('[data-filter-lesson]'))button.onclick=()=>{
  state.filterLesson=Number(button.dataset.filterLesson);state.filterSection=state.filterLesson>0;
  state.playing=state.filterLesson===2&&!reduced.matches;
  $('xray').checked=state.filterSection;syncText();setMaterials();dirty=true;run();
};
for(const button of document.querySelectorAll('[data-tank]'))button.onclick=()=>{
  state.tank=Number(button.dataset.tank);state.playing=false;syncText();setAngle(state.tank<0?'tanks':'tank-detail');dirty=true;run();
};
for (const button of traceButtons) {
  button.addEventListener('click', () => {
    const route = button.dataset.trace;
    state.trace = state.trace === route ? 'off' : route;
    for (const item of traceButtons) item.setAttribute('aria-pressed', String(item.dataset.trace === state.trace));
    compositor.trace(state.trace);
    syncPlay();
    dirty = true;
    run();
  });
}
$('xray').onchange=e=>{if(state.component==='pump'){state.pumpSection=e.target.checked;state.pumpLesson=e.target.checked?Math.max(1,state.pumpLesson):0;state.playing=false;}else if(state.component==='filters'){state.filterSection=e.target.checked;state.filterLesson=e.target.checked?Math.max(1,state.filterLesson):0;state.playing=false;}else state.xray=e.target.checked;syncText();setMaterials();dirty=true;run();};$('hot-in').oninput=e=>{thermal=operatingPoint({hotIn:Number(e.target.value)});flows?.setHotIn(thermal.hotIn);syncThermal();dirty=true;run();};$('play').onclick=togglePlay;$('reset').onclick=()=>setAngle(defaultAngle);
renderer?.domElement.addEventListener('keydown',e=>{
  if(!state.loaded||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home',' ','+','=','-'].includes(e.key))return;e.preventDefault();transition=null;if(e.key===' '){togglePlay();return;}if(e.key==='Home'){setAngle(defaultAngle);return;}
  const s=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target)),step=e.shiftKey?.22:.07;if(e.key==='ArrowLeft')s.theta-=step;if(e.key==='ArrowRight')s.theta+=step;if(e.key==='ArrowUp')s.phi-=step;if(e.key==='ArrowDown')s.phi+=step;s.phi=T.MathUtils.clamp(s.phi,.08,Math.PI-.12);camera.position.copy(controls.target).add(new T.Vector3().setFromSpherical(s));if(e.key==='+'||e.key==='=')camera.zoom=Math.min(3,camera.zoom*1.15);if(e.key==='-')camera.zoom=Math.max(.55,camera.zoom/1.15);projection();dirty=true;run();
});
new ResizeObserver(()=>{if(!renderer)return;renderer.setSize(stage.clientWidth,stage.clientHeight);if(state.loaded)setAngle(state.angle,true);else projection();dirty=true;run();}).observe(stage);
new IntersectionObserver(entries=>{state.visible=entries.at(-1).isIntersecting;if(state.visible)run();},{rootMargin:'100px'}).observe(stage);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)run();});reduced.addEventListener('change',()=>{state.playing=false;if(isExploded()&&reduced.matches){explodedAssembly.setTarget(explodedAssembly.target,true);explosionNeedsFit=true;}syncPlay();dirty=true;run();});
function tick(now){
  frame=0;ticking=true;const dt=last?Math.min((now-last)/1000,1/30):1/60;last=now;let moving=false;const cameraTransition=!!transition;
  if(transition){const a=T.MathUtils.clamp((now-transition.at)/1000,0,1),t=1-Math.pow(1-a,4);camera.position.lerpVectors(transition.from.position,transition.to.position,t);controls.target.lerpVectors(transition.from.target,transition.to.target,t);camera.userData.height=T.MathUtils.lerp(transition.from.height,transition.to.height,t);camera.zoom=T.MathUtils.lerp(transition.from.zoom,transition.to.zoom??1,t);projection();camera.lookAt(controls.target);moving=true;if(a===1)transition=null;}
  if(isExploded()) {
    const moved=explodedAssembly.update(dt);
    if(moved || explosionNeedsFit) {
      const p=pose(state.angle,true);
      camera.position.copy(p.position);controls.target.copy(p.target);
      camera.userData.height=p.height;camera.zoom=1;projection();camera.lookAt(p.target);
      dirty=true;moving=true;explosionNeedsFit=false;
    }
    if(explosionClosing && !explodedAssembly.moving) {
      explodedAssembly.restore();
      state.view='assembly';explosionClosing=false;
      state.angle=assembledCamera.angle;
      document.querySelectorAll('[data-angle]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.angle===state.angle)));
      state.flowMix=thermalSection()?1:0;
      syncComponent();setMaterials();
      transition={at:now,from:cameraState(),to:assembledCamera};
      dirty=true;moving=true;
    }
  }
  const target=thermalSection()?1:0,old=state.flowMix;state.flowMix=reduced.matches||softwareRenderer||state.component==='overview'?target:old+(target-old)*(1-Math.exp(-dt/.22));if(Math.abs(state.flowMix-target)<.0002)state.flowMix=target;const fading=state.flowMix!==old;
  const animating=canAnimate()&&state.playing;if(animating)state.simTime+=dt;
  if(flows){
    flows.update(state.simTime,thermalStep(),state.flowMix>.002,state.flowMix,dt,reduced.matches);
    appearance.setState(state.flowMix,thermalStep(),thermal.heat);
  }
  moving=moving||fading||animating||!!flows?.settling;
  if(turningPumps())moving=!!pumpSections?.update(state.simTime)||moving;
  const hoverChanged=compositor?.highlight.moving;
  if(hoverChanged)compositor.highlight.update(now,reduced.matches);
  const changed=controls?.update(dt)||false;
  const navigating=changed||!!transition||(isExploded()&&explodedAssembly.moving);
  if(detail?.setMoving(navigating))dirty=true;
  cadBatches?.setMoving(navigating,detail?.revision??0);
  cadBatches?.sync();
  if(dirty||moving||changed||settleFrames>0){
    const baseDirty=dirty||fading||changed||cameraTransition;
    if(baseDirty)filterSections?.face(camera);
    if(compositor)compositor.render(baseDirty,navigating);else renderer.render(scene,camera);
    if(baseDirty){
      componentInfo?.refreshHover();
      if(circuitLabels){circuitLabels.element.hidden=state.component!=='exchanger';if(state.component==='exchanger')circuitLabels.update(camera,state.trace);}
      pumpLabels?.update(camera,state.pump,state.component==='pump',state.pumpSection);
    }
    dirty=false;settleFrames=Math.max(0,settleFrames-1);
  }else if(hoverChanged)compositor.present();
  filterLabels?.update(camera,state.filter,state.component==='filters',state.filterSection,cameraTransition||changed);
  componentInfo?.update(camera);
  const showTankLabels = !isExploded() && (state.component === 'tanks' || state.component === 'overview' && overview.labels);
  tankLabels?.update(camera,state.component === 'overview' ? -1 : state.tank,showTankLabels,cameraTransition||changed,state.component==='overview');
  ticking=false;if(state.visible&&!document.hidden&&(transition||moving||changed||dirty||settleFrames>0||compositor?.highlight.moving)){frame=requestAnimationFrame(tick);}else last=0;
}
function fullAssemblyInFrame(){if(bounds.isEmpty())return false;camera.updateMatrixWorld(true);return (isExploded()?explodedAssembly.fitPoints():fitPoints).every(point=>{const p=point.clone().project(camera);return Math.abs(p.x)<=1.00001&&Math.abs(p.y)<=1.00001;});}
window.pheDemo = {
  state, setAngle,
  pause() { state.playing=false; syncPlay(); run(); },
  snapshot() {
    assembly?.updateMatrixWorld(true);
    return {
      view:state.view, component:state.component, loaded:state.loaded, loading:state.loading, playing:state.playing && canAnimate(),
      overview:state.component === 'overview' ? overviewPlan(selection) : null,
      pump:pumpSections?.snapshot(), filters:filterSections?.snapshot(), exploded:explodedAssembly?.snapshot(),
      xray:state.component === 'overview' ? overview.heat : state.xray, flowMix:state.flowMix, lesson:thermalStep(), time:state.simTime,
      camera:camera.position.toArray(), target:controls?.target.toArray(), zoom:camera.zoom,
      sourceNodes:assembly?.children.length||0, visibleSourceNodes:assembly?.children.filter(n=>n.visible).length||0,
      sourceTransformsUnchanged:assembly ? assembly.children.every(n=>n.matrixWorld.toArray().every((v,i)=>Math.abs(v-sourceMatrices.get(Number(n.userData.sourceNode))[i])<1e-12)) : null,
      fullAssemblyInFrame:fullAssemblyInFrame(), isolatedViewsAvailable:false, flows:flows?.snapshot(),
      rendering:{mode:'four-tone-CAD-and-counterflow-section',palette:appearance?.palette,...compositor?.stats},
      drawCalls:renderer?.info.render.calls, triangles:renderer?.info.render.triangles
    };
  }
};
syncComponent();if(renderer){renderer.setSize(stage.clientWidth,stage.clientHeight);camera.position.set(5,4,7);loadAssembly();run();}
