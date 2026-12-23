import * as T from 'three';
import {installLanguage} from './i18n.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {MeshoptDecoder} from 'meshoptimizer/decoder';
import {createAnatomyMaterials} from '../anatomy-materials.mjs';
import {createDrawing} from './drawing.js';
import {sections,componentRegistry} from './registry.js';
import {createInteractions} from './explorable-interactions.mjs';
import {createOverview} from './overview.mjs';
import {createStageExplosion} from './explosion.mjs';
import {createOriginalInterface} from './original-interface.mjs';

installLanguage();
const $=id=>document.getElementById(id),stage=$('stage'),canvas=document.createElement('canvas');
stage.prepend(canvas);canvas.tabIndex=0;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Complete CDU assembly. Drag to rotate, scroll to zoom, click a part for details. Arrow keys rotate, Home resets, Space plays or pauses.');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const camera=new T.OrthographicCamera(-1,1,1,-1,.01,100);
const bounds=new T.Box3(),points=[],viewButtons=[...document.querySelectorAll('[data-angle]')];
const directions={overview:[-4,1.95,-5.1],front:[0,.55,-6],rear:[3.2,2,-4.2],ports:[0,.58,5],iso:[3.4,2.3,4.2],pump:[6,2,3.3],filters:[0,1,-6],tanks:[6,1.55,-3.6]};
let controls,drawing,interactions,registry,assembly,appearance,heat=null,heatPromise=null,heatStatus='not-requested',frame=0,inFrame=false,dirty=true,draft=false,ready=false,navigating=false;
let width=1,height=1,viewHeight=4,active='overview',sectionKey='overview',transition=null,settle=0,last=0;
let pumpDemo=null,pumpPromise=null,pumpStatus='not-requested';
let filterDemo=null,filterPromise=null,filterStatus='not-requested',originalUI=null,overview=null,explosion=null;
const effectUI=kind=>originalUI.bindings[kind];
const metrics=window.metrics||{};
directions.service=[-4.6,1.95,3.2];
async function loadHeat(){
  if(heat)return heat;
  if(heatPromise)return heatPromise;
  heatStatus='loading';effectUI('heat').getElementById('heat-loading').hidden=false;
  effectUI('heat').getElementById('heat-error').hidden=true;
  heatPromise=import('./heat.mjs').then(module=>module.createHeat(app,{
    root:assembly,appearance,drawing,camera,stage,reduced,schedule,ui:effectUI('heat'),
    invalidate(){dirty=true;schedule();}
  })).then(effect=>{
    heat=effect;heatStatus='ready';effectUI('heat').getElementById('heat-loading').hidden=true;
    for(const control of effectUI('heat').querySelectorAll('[data-heat-control]'))control.disabled=false;
    heat.setVisible(sectionKey==='exchangers');dirty=true;schedule();
    originalUI.loaded('heat');
    return heat;
  }).catch(error=>{
    console.error('Heat exchanger animation could not load',error);
    heatStatus='error';heatPromise=null;effectUI('heat').getElementById('heat-loading').hidden=true;effectUI('heat').getElementById('heat-error').hidden=false;
    effectUI('heat').getElementById('heat-retry').onclick=()=>loadHeat();
    return null;
  });
  return heatPromise;
}
function syncHeat(){
  if(explosion?.active){overview?.setVisible(false);heat?.setVisible(false);pumpDemo?.setVisible(false);filterDemo?.setVisible(false);originalUI?.render();return;}
  overview?.setVisible(sectionKey==='overview');
  if(sectionKey==='overview'){overview?.sync();originalUI?.render();return;}
  const visible=sectionKey==='exchangers';heat?.setVisible(visible);
  if(visible&&ready&&!heat)loadHeat();
  const pumpVisible=sectionKey==='pumps';pumpDemo?.setVisible(pumpVisible);
  const selected=interactions?.selected;
  if(pumpDemo&&selected?.section.key==='pumps')pumpDemo.select(selected.group===8?1:0);
  if(pumpVisible&&ready&&!pumpDemo)loadPumps();
  const filterVisible=sectionKey==='filters'||sectionKey==='strainer';
  if(filterDemo){
    if(filterVisible)filterDemo.select(sectionKey==='strainer'?4:selected?.section.key==='filters'?selected.group-9:filterDemo.state.lastAngle);
    filterDemo.setVisible(filterVisible);
  }
  if(filterVisible&&ready&&!filterDemo)loadFilters();
  originalUI?.render();
}
async function loadPumps(){
  if(pumpDemo)return pumpDemo;
  if(pumpPromise)return pumpPromise;
  pumpStatus='loading';effectUI('pump').getElementById('pump-loading').hidden=false;effectUI('pump').getElementById('pump-error').hidden=true;
  pumpPromise=import('./pump.mjs').then(module=>module.createPumpDemo(app,{
    root:assembly,appearance,drawing,camera,stage,reduced,schedule,ui:effectUI('pump'),
    invalidate(){dirty=true;schedule();}
  })).then(effect=>{
    pumpDemo=effect;pumpStatus='ready';effectUI('pump').getElementById('pump-loading').hidden=true;
    for(const control of effectUI('pump').querySelectorAll('[data-pump-control]'))control.disabled=false;
    const selected=interactions.selected;
    if(selected?.section.key==='pumps')effect.select(selected.group===8?1:0);
    effect.setVisible(sectionKey==='pumps');originalUI.loaded('pump');dirty=true;schedule();return effect;
  }).catch(error=>{
    console.error('Pump animation could not load',error);
    pumpStatus='error';pumpPromise=null;effectUI('pump').getElementById('pump-loading').hidden=true;effectUI('pump').getElementById('pump-error').hidden=false;
    effectUI('pump').getElementById('pump-retry').onclick=()=>loadPumps();return null;
  });
  return pumpPromise;
}
async function loadFilters(){
  if(filterDemo)return filterDemo;
  if(filterPromise)return filterPromise;
  filterStatus='loading';effectUI('filter').getElementById('filter-loading').hidden=false;effectUI('filter').getElementById('filter-error').hidden=true;
  filterPromise=import('./filters.mjs').then(module=>module.createFilterDemo(app,{
    root:assembly,appearance,drawing,camera,stage,reduced,schedule,ui:effectUI('filter'),
    invalidate(){dirty=true;schedule();}
  })).then(effect=>{
    filterDemo=effect;filterStatus='ready';effectUI('filter').getElementById('filter-loading').hidden=true;
    for(const c of effectUI('filter').querySelectorAll('[data-filter-control]'))c.disabled=false;
    const selected=interactions.selected;
    effect.select(sectionKey==='strainer'?4:selected?.section.key==='filters'?selected.group-9:effect.state.lastAngle);
    effect.setVisible(sectionKey==='filters'||sectionKey==='strainer');originalUI.loaded('filter');dirty=true;schedule();return effect;
  }).catch(error=>{
    console.error('Filter animation could not load',error);
    filterStatus='error';filterPromise=null;effectUI('filter').getElementById('filter-loading').hidden=true;effectUI('filter').getElementById('filter-error').hidden=false;
    effectUI('filter').getElementById('filter-retry').onclick=()=>loadFilters();return null;
  });
  return filterPromise;
}
function projection(){
  camera.top=viewHeight/2;camera.bottom=-camera.top;camera.right=camera.top*width/height;camera.left=-camera.right;
  camera.updateProjectionMatrix();
}
function corners(b){return Array.from({length:8},(_,i)=>new T.Vector3(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z));}
function markView(key){for(const b of viewButtons)b.setAttribute('aria-pressed',String(b.dataset.angle===key));}
function pose(direction,focus=null,detail=false,spread=null){
  direction=new T.Vector3(...direction).normalize();
  const isPorts=false; // Published camera presets keep the complete unit in view.
  const fitBounds=spread?new T.Box3().setFromPoints(spread):detail?focus:isPorts?new T.Box3(new T.Vector3(-.45,1.86,-.26),new T.Vector3(.62,2.68,.67)):bounds;
  const target=fitBounds.getCenter(new T.Vector3()),distance=Math.max(9,bounds.getSize(new T.Vector3()).length()*3);
  const fitting=new T.OrthographicCamera(-1,1,1,-1,.01,100);
  fitting.position.copy(target).addScaledVector(direction,distance);fitting.lookAt(target);fitting.updateMatrixWorld();
  const box=new T.Box3(),tmp=new T.Vector3();
  for(const point of spread||(isPorts||detail?corners(fitBounds):points))box.expandByPoint(tmp.copy(point).applyMatrix4(fitting.matrixWorldInverse));
  const size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
  const margin=T.MathUtils.clamp(width*.035,16,26);
  let h=height*Math.max(size.x/Math.max(1,width-2*margin),size.y/Math.max(1,height-2*margin));
  if(isPorts)center.y=Math.max(...points.map(p=>tmp.copy(p).applyMatrix4(fitting.matrixWorldInverse).y))-h*.43;
  target.addScaledVector(new T.Vector3().setFromMatrixColumn(fitting.matrixWorld,0),center.x)
    .addScaledVector(new T.Vector3().setFromMatrixColumn(fitting.matrixWorld,1),center.y);
  if(focus&&!detail){
    // Locate the installed component while retaining the surrounding assembly.
    target.lerp(focus.getCenter(new T.Vector3()),.20);
    h*=.94;
  }
  return {target,position:target.clone().addScaledVector(direction,distance),height:h,zoom:1};
}
function go(to,instant=false){
  const damping=controls.enableDamping;
  controls.enableDamping=false;controls.update();controls.enableDamping=damping;
  interactions?.moving();
  if(instant||reduced.matches){
    camera.position.copy(to.position);controls.target.copy(to.target);viewHeight=to.height;camera.zoom=to.zoom;
    projection();camera.lookAt(controls.target);controls.update();transition=null;
  }else transition={at:performance.now(),from:{position:camera.position.clone(),target:controls.target.clone(),height:viewHeight,zoom:camera.zoom},to};
  dirty=true;navigating=true;schedule();
}
function setView(key='overview',instant=false){
  if(!ready)return;
  if(explosion?.active&&directions[key]){active=key;markView(key);return go(pose(directions[key],null,false,explosion.points),instant);}
  if(key==='tank-detail'){
    active=key;markView(key);
    const index=originalUI.selectedTank(),focus=new T.Box3();
    for(const entry of registry.entries)if(entry.group>=16&&(index<0||entry.group===16+index))focus.union(entry.box);
    focus.expandByScalar(.055);
    return go(pose(index===2?[-6,.55,1.1]:[6,.65,-1.4],focus,true),instant);
  }
  if(key==='pump'){
    active=key;markView(key);return go(pose([6,2,pumpDemo?.state.index===1?-3.3:3.3]),instant);
  }
  if(key==='filters'){
    active=key;markView(key);return go(pose(filterDemo?.state.index===4?[1.6,1,8]:[0,1,-6]),instant);
  }
  if(key==='filter-detail'&&filterDemo){
    active=key;markView(key);
    const filter=filterDemo.filters[filterDemo.state.index],focus=new T.Box3();
    let direction;
    if(filter.kind===0){
      const x=filter.point([0,0,0]).x;
      focus.min.set(x-.11,1.01,-.43);focus.max.set(x+.11,1.33,.30);
      direction=filter.index===0?[-6,.8,-4]:filter.index===3?[-3,1,-6]:[0,1,-6];
    }else{
      focus.min.set(.44,1.06,.12);focus.max.set(.71,1.68,.62);direction=[1.6,1,8];
    }
    return go(pose(direction,focus,true),instant);
  }
  if(key==='pump-detail'&&pumpDemo){
    active=key;markView(key);
    const z=pumpDemo.pumps[pumpDemo.state.index].point([0,0,0]).z;
    const focus=new T.Box3(new T.Vector3(-.18,.17,z-.23),new T.Vector3(.40,.77,z+.23));
    return go(pose([6,2,pumpDemo.state.index===0?3.3:-3.3],focus,true),instant);
  }
  active=key;markView(key);go(pose(directions[key]),instant);
}
function locate(key,entry=null,instant=false){
  if(!ready)return;
  if(explosion?.active||explosion?.busy)explosion.leave(false,false);
  const category=sections.find(s=>s.key===key);
  if(!category){
    sectionKey='overview';updateMenu(null);interactions.select(null);setView('overview',instant);return;
  }
  sectionKey=category.key;active=key==='pumps'?'pump':key==='filters'||key==='strainer'?'filters':key==='exchangers'?'service':key==='tanks'?'tanks':'overview';markView(active);
  const items=registry.entries.filter(e=>category.groups.includes(e.group));
  const focus=entry?.box||items.reduce((b,e)=>b.union(e.box),new T.Box3());
  const pumpIndex=entry?Number(entry.group===8):pumpDemo?.state.index||0;
  const direction=key==='pumps'?[6,2,pumpIndex===1?-3.3:3.3]:
    key==='exchangers'&&entry?.group===4?[3.2,1.8,6]:category.direction;
  go(pose(direction),instant);
  interactions.select(entry);
  updateMenu(entry);
}
function updateMenu(entry){
  syncHeat();
}
function resize(){
  width=Math.max(1,Math.floor(stage.clientWidth));height=Math.max(1,stage.clientHeight);
  drawing.resize(width,height);
  projection();if(explosion?.active)explosion.refit();
  // Fit only the initial view. Later resizes preserve the user's camera and selection.
  if(ready){dirty=true;interactions?.moving();navigating=true;schedule();}
}
function schedule(){
  if(!ready||frame||inFrame||document.hidden)return;
  frame=requestAnimationFrame(render);
}
function render(now){
  frame=0;inFrame=true;
  const dt=last?Math.min((now-last)/1000,1/30):1/60;last=now;
  if(transition){
    const a=T.MathUtils.clamp((now-transition.at)/620,0,1),t=1-Math.pow(1-a,4),{from,to}=transition;
    camera.position.lerpVectors(from.position,to.position,t);controls.target.lerpVectors(from.target,to.target,t);
    viewHeight=T.MathUtils.lerp(from.height,to.height,t);camera.zoom=T.MathUtils.lerp(from.zoom,to.zoom,t);
    projection();camera.lookAt(controls.target);dirty=true;if(a===1)transition=null;
  }
  const spreadChanged=explosion?.tick(dt)||false;if(spreadChanged)dirty=true;
  const changed=controls.update(dt),moving=changed||!!transition||now<settle||!!explosion?.moving;
  const thermal=heat?.update(dt);
  const pumping=pumpDemo?.update(dt);
  const filtering=filterDemo?.update(dt);
  dirty||=thermal?.base||pumping?.base||filtering?.base||false;
  let baseChanged=false;
  if(dirty||moving||draft!==moving){
    drawing.draw(moving);draft=moving;dirty=false;baseChanged=true;
  }
  const rotorChanged=drawing.drawDynamics(pumpDemo?.sections.version??0,baseChanged);
  if(explosion?.active){drawing.useComposite(null);}
  else if(sectionKey==='overview'&&overview){
    if(baseChanged||rotorChanged||thermal?.fluid||pumping?.fluid||filtering?.fluid||overview.needed)overview.render();
  }else if(heat?.active){
    if(baseChanged||rotorChanged||thermal.fluid){
      heat.uniforms.uDepth.value=drawing.buffers.surface.depthTexture;
      heat.uniforms.uCadSample.value=drawing.buffers.surface.textures[1];
      heat.render();
    }
  }else if(pumpDemo?.active){
    if(baseChanged||rotorChanged||pumping.fluid)pumpDemo.render();
  }else if(filterDemo?.active){
    if(baseChanged||rotorChanged||filtering.fluid)filterDemo.render();
  }else drawing.useComposite(null);
  if(navigating&&!moving){navigating=false;interactions.settled();}
  if(drawing.highlight.moving)drawing.highlight.update(now,reduced.matches);
  drawing.present();
  if(!metrics.exteriorPresented){metrics.exteriorPresented=performance.now();performance.mark('cdu-first-assembly-presented');overview.firstFrame();}
  interactions.update(camera);
  if(baseChanged)heat?.updateLabels();
  if(baseChanged)pumpDemo?.updateLabels();
  filterDemo?.updateLabels(moving);
  if(sectionKey==='overview'&&!explosion?.active)overview?.updateLabels(moving);
  originalUI?.render();
  if(window.cduCheck)window.cduCheck(app);
  inFrame=false;
  if(moving||drawing.highlight.moving||heat?.needed||pumpDemo?.needed||filterDemo?.needed||overview?.needed)schedule();
}
function zoom(factor,event){
  if(!ready)return;
  transition=null;
  const old=camera.zoom;
  camera.zoom=T.MathUtils.clamp(old*factor,controls.minZoom,controls.maxZoom);
  if(event){
    const rect=canvas.getBoundingClientRect(),u=(event.clientX-rect.left)/rect.width-.5,v=.5-(event.clientY-rect.top)/rect.height;
    const offset=new T.Vector3(u*viewHeight*width/height,v*viewHeight,0).applyQuaternion(camera.quaternion).multiplyScalar(1/old-1/camera.zoom);
    camera.position.add(offset);controls.target.add(offset);
  }
  settle=performance.now()+100;interactions.moving();navigating=true;dirty=true;projection();schedule();
}
function connect(){
  controls=new OrbitControls(camera,canvas);
  controls.enableDamping=!reduced.matches;controls.dampingFactor=.12;
  controls.minZoom=.55;controls.maxZoom=5;controls.maxPolarAngle=Math.PI*.97;controls.minPolarAngle=.03;
  controls.addEventListener('start',()=>{transition=null;interactions?.moving();navigating=true;schedule();});
  controls.addEventListener('change',()=>{dirty=true;interactions?.moving();navigating=true;schedule();});
  controls.addEventListener('end',()=>{settle=performance.now()+50;schedule();});
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();e.stopImmediatePropagation();
    zoom(Math.exp(-T.MathUtils.clamp(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?height:1),-240,240)*.0014),e);
  },{capture:true,passive:false});
  canvas.addEventListener('keydown',e=>{
    if(!ready)return;
    if(e.key===' '){
      if(!$('play').disabled)$('play').click();
    }else if(e.key==='Home')$('reset').click();
    else if(['+','=','-'].includes(e.key))zoom(e.key==='-'?1/1.2:1.2);
    else if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)){
      transition=null;interactions.moving();navigating=true;
      const spherical=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      const step=e.shiftKey?.22:.07;
      if(e.key==='ArrowRight')spherical.theta+=step;if(e.key==='ArrowLeft')spherical.theta-=step;
      if(e.key==='ArrowUp')spherical.phi-=step;if(e.key==='ArrowDown')spherical.phi+=step;
      spherical.phi=T.MathUtils.clamp(spherical.phi,.04,Math.PI-.12);
      camera.position.copy(controls.target).add(new T.Vector3().setFromSpherical(spherical));dirty=true;markView(null);schedule();
    }else return;
    e.preventDefault();
  });
  canvas.addEventListener('pointermove',e=>{if(e.buttons)markView(null);});
  for(const b of viewButtons)b.onclick=()=>setView(b.dataset.angle);
  new ResizeObserver(resize).observe(stage);
  document.addEventListener('visibilitychange',()=>{last=0;if(!document.hidden)schedule();});
  reduced.addEventListener('change',()=>{controls.enableDamping=!reduced.matches;schedule();});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;failure(new Error('WebGL context lost'));});
}
function failure(error){
  console.error(error);$('loading').hidden=false;$('loading-text').textContent='The 3D model could not load.';
  $('loading').hidden=true;$('fallback').hidden=false;$('retry').onclick=()=>location.reload();
}
const app={
  three:T,camera,canvas,bounds,points,section:()=>sectionKey,get explosion(){return explosion;},activeView:()=>active,
  status:kind=>kind==='heat'?heatStatus:kind==='pump'?pumpStatus:filterStatus,
  get overview(){return overview;},get ui(){return originalUI;},
  get controls(){return controls;},get registry(){return registry;},get drawing(){return drawing;},
  get interactions(){return interactions;},setView,locate,
  get heat(){return heat;},loadHeat,
  get pump(){return pumpDemo;},loadPumps,
  get filters(){return filterDemo;},loadFilters,
  snapshot(){
    return {ready,model:'lightweight',interface:'published',parts:assembly?.children.length||0,components:registry?.entries.length||0,
      camera:camera.position.toArray(),target:controls?.target.toArray(),zoom:camera.zoom,section:sectionKey,transition:!!transition,
      rendering:drawing?{...drawing.stats}:null,interaction:interactions?.snapshot()||null,
      heat:{status:heatStatus,...heat?.snapshot()},pump:{status:pumpStatus,...pumpDemo?.snapshot()},
      overview:overview?.snapshot(),exploded:explosion?.snapshot(),filters:{status:filterStatus,...filterDemo?.snapshot()}};
  }
};
window.pheDemo={snapshot:app.snapshot,setAngle:setView};
async function init(){
  metrics.load=performance.now();
  const pending=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./overview-lite.glb',event=>{
    if(event.loaded)$('loading-text').textContent='Loading assembly… '+Math.min(100,Math.floor(event.loaded/5787856*100))+'%';
  });
  drawing=createDrawing(canvas,camera,bounds);resize();
  const {scene}=await pending;assembly=scene;
  metrics.parsed=performance.now();
  if(scene.children.length!==473||scene.userData.components?.length!==18)throw Error('Incomplete model');
  appearance=createAnatomyMaterials(T);
  for(const node of scene.children){
    const {solidKey,bounds:b}=node.userData;
    const box=new T.Box3(new T.Vector3().fromArray(b),new T.Vector3().fromArray(b,3));
    bounds.union(box);points.push(...corners(box));
    const material=appearance.surface(null,solidKey);
    node.traverse(obj=>{if(obj.isMesh)obj.material=material;if(obj.isLineSegments)obj.material=appearance.creases();});
  }
  registry=componentRegistry(scene);drawing.attach(scene);
  overview=createOverview(app,{root:assembly,drawing,camera,stage,reduced,schedule,invalidate(){dirty=true;schedule();}});
  explosion=createStageExplosion(app,{root:assembly,reduced,schedule,mark(){dirty=true;schedule();},restoreEffects:syncHeat,
    fit(spread){const dir=camera.position.clone().sub(controls.target).normalize().toArray(),v=pose(dir,null,false,spread);camera.position.copy(v.position);controls.target.copy(v.target);viewHeight=v.height;camera.zoom=1;projection();camera.lookAt(v.target);dirty=true;},
    capture(){return {position:camera.position.clone(),target:controls.target.clone(),height:viewHeight,zoom:camera.zoom,angle:active,marked:viewButtons.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.angle||null};},
    restoreView(v){active=v.angle;markView(v.marked);go(v,true);}
  });
  originalUI=createOriginalInterface(app);
  connect();
  interactions=createInteractions(stage,camera,drawing,registry,schedule,updateMenu,reduced);
  ready=true;setView('overview',true);
  const key=originalUI.initialRoute();
  if(key!=='overview')locate(key,null,true);
  originalUI.ready();
  if(key==='overview'&&new URLSearchParams(location.search).get('view')==='exploded')void explosion.start();
  $('loading').hidden=true;stage.setAttribute('aria-busy','false');updateMenu(null);
  metrics.ready=performance.now();performance.mark('cdu-explore-ready');schedule();
}
init().catch(failure);
