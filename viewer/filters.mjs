import * as T from 'three';
import {describeInstalledFilters,createFilterSections,createFilterLabels} from '../filter-section.mjs';
import {describeFilterFlow,maxFilterCylinders,yStrainerBore} from '../filter-fluid.mjs';
import {createPipeFluid} from '../pipe-fluid.mjs';
import {describeInstalledCores} from '../volume-field.mjs';
import {locateCircuits} from '../hydraulic-circuits.mjs';
import {operatingPoint} from '../thermal-model.mjs';
import {liquidPalette} from '../anatomy-liquid.mjs';

const vertex='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
// The accepted GLB already excludes the original dense baskets. Bake only the
// five quantized child frames back into their part-local coordinates so the
// unchanged source screen/flow modules can use the original profiles.
function sourceLocalGeometry(filters){
  const cache=new Map(),point=new T.Vector3(),after=new T.Vector3();
  let maximumDrift=0,meshes=0;
  for(const filter of filters){
    const objects=[];filter.node.traverse(o=>{if(o.isMesh||o.isLineSegments)objects.push(o);});
    for(const object of objects){
      const local=new T.Matrix4();
      for(let n=object;n!==filter.node;n=n.parent)local.premultiply(n.matrix);
      const key=object.geometry.uuid+'|'+local.elements.join(',');
      let geometry=cache.get(key);
      if(!geometry){
        const original=object.geometry;geometry=new T.BufferGeometry();
        geometry.setIndex(original.index);
        for(const [name,attribute] of Object.entries(original.attributes)){
          const values=new Float32Array(attribute.count*attribute.itemSize);
          for(let i=0;i<attribute.count;i++)for(let j=0;j<attribute.itemSize;j++)values[i*attribute.itemSize+j]=attribute.getComponent(i,j);
          geometry.setAttribute(name,new T.BufferAttribute(values,attribute.itemSize));
        }
        geometry.applyMatrix4(local);
        geometry.computeBoundingBox();geometry.computeBoundingSphere();
        // A small fixed set checks the frame conversion without scanning CAD
        // topology or recovering any high-resolution geometry at runtime.
        for(let k=0;k<17;k++){
          const index=Math.floor((original.attributes.position.count-1)*k/16);
          point.fromBufferAttribute(original.attributes.position,index).applyMatrix4(local);
          after.fromBufferAttribute(geometry.attributes.position,index);
          maximumDrift=Math.max(maximumDrift,point.distanceTo(after));
        }
        cache.set(key,geometry);
      }
      object.geometry=geometry;
      filter.node.add(object);object.position.set(0,0,0);object.quaternion.identity();object.scale.set(1,1,1);
      object.matrix.identity();object.matrixAutoUpdate=false;
      if(object.isMesh)meshes++;
    }
    filter.node.updateMatrixWorld(true);
    filter.profile=FILTER_PROFILES[filter.id];
    let shell;filter.node.traverse(o=>{if(o.isMesh&&!shell)shell=o;});
    filter.housingTriangles=shell.geometry.index.count/3;
  }
  if(maximumDrift>1e-7)throw Error('Filter child-frame conversion changed its shape');
  return {meshes,maximumSampleDrift:maximumDrift,sourceScreensAlreadyRemoved:true};
}
function filterData(flow){
  const {filter,cylinders,bends,box}=flow,{profile}=filter;
  const ends=side=>Array.from({length:maxFilterCylinders},(_,i)=>{
    const c=cylinders[i];if(!c)return new T.Vector4();
    const p=c[side];return new T.Vector4(p.x,p.y,p.z,side==='a'?c.radius:0);
  });
  return {
    uFilterWorldToLocal:{value:filter.inverse},uFilterKind:{value:filter.kind},
    uFilterCylinderCount:{value:cylinders.length},uFilterScreenKey:{value:flow.screenKey},
    uFilterCylinderA:{value:ends('a')},uFilterCylinderB:{value:ends('b')},
    uFilterBends:{value:[0,1].map(i=>{const b=bends[i];return b?new T.Vector4(b.center.x,b.center.y,b.radius,b.tubeRadius):new T.Vector4();})},
    uFilterMin:{value:box.min},uFilterMax:{value:box.max},
    uFilterScreenCenter:{value:new T.Vector3(...profile.center)},uFilterScreenAxis:{value:new T.Vector3(...profile.axis)},
    uFilterScreenSize:{value:new T.Vector2(profile.radius,profile.length)},uFilterPhases:{value:flow.phases},
    uFilterPipeSolids:{value:flow.pipeSolids},uFilterConnectorKeys:{value:flow.connectorKeys}
  };
}
export async function createFilterDemo(app,{root,appearance,drawing,camera,stage,reduced,schedule,invalidate,ui=document}){
  const started=performance.now(),timings={};
  const filters=describeInstalledFilters(T,root),geometry=sourceLocalGeometry(filters);
  timings.geometry=performance.now()-started;
  for(const filter of filters)filter.node.traverse(o=>{
    if(o.isMesh)o.material=appearance.surface(null,filter.node.userData.solidKey,null,'#ffffff',filter);
    if(o.isLineSegments)o.material=appearance.creases(null,null,filter);
  });
  const sections=createFilterSections(T,filters,appearance),flows=describeFilterFlow(T,root,filters),values=flows.map(filterData);
  drawing.addStatic(sections.root);
  const aliases=new Map();
  for(const filter of filters){const owner=app.registry.bySolid.get(filter.node.userData.solidKey);app.registry.bySolid.set(600+filter.index,owner);aliases.set(600+filter.index,owner);}
  drawing.registerSolids(aliases);
  const {circuits,byPart}=locateCircuits(T,root,describeInstalledCores(T,root)),pipes=createPipeFluid(T,root,circuits,byPart);
  const colour=hex=>({value:new T.Color(hex)});
  const uniforms={
    uOverviewPass:{value:false},uScene:{value:drawing.buffers.ink.texture},uDepth:{value:drawing.buffers.surface.depthTexture},
    uCadSample:{value:drawing.buffers.surface.textures[1]},uPipeSpines:{value:pipes.texture},uPipeVisible:{value:true},
    uRouteMask:{value:(1<<pipes.routeIds.size)-1},uFilterFluidEnabled:{value:true},uFilterSolidKey:{value:filters[0].node.userData.solidKey},
    uInverseProjection:{value:new T.Matrix4()},uCameraWorld:{value:new T.Matrix4()},uRayDirection:{value:new T.Vector3()},
    uTemperatures:{value:new T.Vector4()},uTime:{value:0},uPixelWorld:{value:.001},
    uWarmDeep:colour(liquidPalette.secondary.inlet),uWarmLight:colour(liquidPalette.secondary.outlet),
    uCoolDeep:colour(liquidPalette.primary.inlet),uCoolLight:colour(liquidPalette.primary.outlet),
    uWarmReflection:colour(liquidPalette.secondary.reflection),uCoolReflection:colour(liquidPalette.primary.reflection),
    uSteelShade:colour('#b8bbb9'),...values[0]
  };
  const target=new T.WebGLRenderTarget(1,1,{count:2,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  const initialIndex=app.snapshot().section==='strainer'?4:0;
  const materials=new Map(),compiled=new Set(),compiling=new Map();
  function material(kind){
    if(!materials.has(kind))materials.set(kind,new T.ShaderMaterial({
      uniforms,defines:{FILTER_KIND:kind},vertexShader:vertex,fragmentShader:FILTER_SECTION,depthTest:false,depthWrite:false,toneMapped:false
    }));
    return materials.get(kind);
  }
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material(initialIndex===4?1:0));
  quad.frustumCulled=false;
  const flat=new T.OrthographicCamera(-1,1,1,-1,0,1),labels=createFilterLabels(T,stage,filters,root);
  const $=id=>ui.getElementById(id);
  const state={visible:false,index:initialIndex,lastAngle:0,lesson:2,section:true,playing:!reduced.matches,time:0};
  const lessons=[
    ['Locate the installed filter','The filter remains connected to the CDU. Use Filter detail to inspect its installed position.'],
    ['Inspect the filter screen','The opening reveals the perforated screen and the surrounding collection chamber. The housing and connections remain in place.'],
    ['Follow water through the screen','Water enters the screen, crosses its perforations and collects outside before leaving through the outlet.']
  ];
  let changed=true,mask=-1,revision=0;
  function sync(){
    $('filter-section').checked=state.section;
    $('filter-play').textContent=state.playing?'Pause':'Play';
    $('filter-play').setAttribute('aria-label',state.playing?'Pause filter animation':'Play filter animation');
    $('filter-play').setAttribute('aria-pressed',String(state.playing));
    $('filter-play').disabled=!state.section||state.lesson!==2||!compiled.has(filters[state.index].kind);
    $('filter-loading').hidden=!state.visible||compiled.has(filters[state.index].kind);
    $('filter-title').textContent=lessons[state.lesson][0];$('filter-text').textContent=lessons[state.lesson][1];
    $('selected-filter').textContent=filters[state.index].name;
    $('filter-circuit').textContent=state.index===4?'Primary · Facility':'Secondary · IT';
    $('filter-state').textContent=!compiled.has(filters[state.index].kind)?'Preparing animation':state.visible&&state.section&&state.lesson===2&&state.playing?'Flow running':'Flow paused';
    $('filter-members').hidden=state.index===4;
    for(const b of ui.querySelectorAll('[data-filter-lesson]'))b.setAttribute('aria-pressed',String(Number(b.dataset.filterLesson)===state.lesson));
    for(const b of ui.querySelectorAll('[data-filter-select]'))b.setAttribute('aria-pressed',String(Number(b.dataset.filterSelect)===state.index));
    changed=true;schedule();
  }
  $('filter-play').onclick=()=>{state.playing=!state.playing;sync();};
  $('filter-section').onchange=e=>{state.section=e.target.checked;sync();};
  for(const b of ui.querySelectorAll('[data-filter-lesson]'))b.onclick=()=>{state.lesson=Number(b.dataset.filterLesson);sync();};
  for(const b of ui.querySelectorAll('[data-filter-select]'))b.onclick=()=>{
    const index=Number(b.dataset.filterSelect);app.locate('filters',app.registry.bySolid.get(filters[index].node.userData.solidKey));
  };
  reduced.addEventListener('change',()=>{state.playing=false;sync();});
  timings.prepared=performance.now()-started;
  async function prepare(kind){
    if(compiled.has(kind))return;
    if(compiling.has(kind))return compiling.get(kind);
    const mesh=new T.Mesh(quad.geometry,material(kind));mesh.frustumCulled=false;
    const at=performance.now(),previous=drawing.renderer.getRenderTarget();
    drawing.renderer.setRenderTarget(target);
    const pending=drawing.renderer.compileAsync(mesh,flat);
    drawing.renderer.setRenderTarget(previous);
    const complete=pending.then(()=>{
      compiled.add(kind);timings[kind===0?'angleShader':'yShader']=performance.now()-at;sync();invalidate();
    });
    compiling.set(kind,complete);return complete;
  }
  await prepare(filters[state.index].kind);
  timings.ready=performance.now()-started;
  let labelKey='';
  const demo={
    prepare,state,filters,sections,flows,uniforms,target,quad,flat,geometry,labels,
    get active(){return mask>0;},
    get running(){return demo.active&&state.lesson===2&&state.playing;},
    get needed(){return changed||demo.running;},
    get revision(){return revision;},
    setVisible(value){if(state.visible!==value){state.visible=value;sync();}},
    select(index){
      if(index===state.index)return;
      state.index=index;if(index<4)state.lastAngle=index;sync();
      prepare(filters[index].kind).catch(error=>{
        console.error('Filter shader could not compile',error);$('filter-loading').hidden=true;$('filter-error').hidden=false;
        $('filter-retry').onclick=()=>prepare(filters[state.index].kind);compiling.delete(filters[index].kind);
      });
    },
    update(dt){
      const wanted=state.overviewMask??(state.visible&&state.section&&state.lesson>0&&compiled.has(filters[state.index].kind)?1<<state.index:0),base=wanted!==mask;
      if(base){mask=wanted;if(state.overviewMask!=null)sections.setMask(mask);else sections.select(state.index,mask>0);invalidate();}
      if(mask>0)sections.face(camera);
      if(demo.running)state.time+=dt;
      const fluid=changed||base||demo.running;changed=false;return {base,fluid};
    },
    render(){
      const cad=drawing.buffers.surface;
      if(state.lesson!==2){drawing.useComposite({target:cad,frame:drawing.buffers.ink.texture,displayEncoded:false});return;}
      Object.assign(uniforms,values[state.index]);
      quad.material=material(filters[state.index].kind);
      const renderer=drawing.renderer,size=renderer.getDrawingBufferSize(new T.Vector2());
      target.setSize(size.x,size.y);camera.updateMatrixWorld(true);
      uniforms.uDepth.value=cad.depthTexture;uniforms.uCadSample.value=cad.textures[1];
      uniforms.uInverseProjection.value.copy(camera.projectionMatrixInverse);uniforms.uCameraWorld.value.copy(camera.matrixWorld);
      camera.getWorldDirection(uniforms.uRayDirection.value);
      uniforms.uFilterSolidKey.value=filters[state.index].node.userData.solidKey;
      uniforms.uTime.value=state.time;uniforms.uPixelWorld.value=(camera.top-camera.bottom)/camera.zoom/size.y;
      const p=app.heat?.field.thermal||operatingPoint();uniforms.uTemperatures.value.set(p.hotIn,p.coolIn,p.hotOut,p.coolOut);
      renderer.setRenderTarget(target);renderer.setScissorTest(false);renderer.clear();
      if(state.overviewRegion){const r=state.overviewRegion;renderer.setScissor(r.x,r.y,r.z,r.w);renderer.setScissorTest(true);}
      renderer.render(quad,flat);renderer.setScissorTest(false);revision++;
      drawing.useComposite({target,displayEncoded:true});
    },
    updateLabels(moving=false){
      const section=state.section&&state.lesson>0;
      const key=[drawing.revision,state.index,state.visible,section,moving].join(',');
      if(key===labelKey)return;
      labelKey=key;labels.update(camera,state.index,state.visible,section,moving);
    },
    snapshot(){
      return {...sections.snapshot(),visible:state.visible,lesson:state.lesson,playing:demo.running,requestedPlaying:state.playing,
        time:state.time,fluidFrames:revision,geometry,timings,labels:{...labels.stats},localPipeFlowOnly:true,
        sourceModules:['filter-section.mjs','filter-fluid.mjs','filter-lod.mjs','pipe-fluid.mjs'],compiledKinds:[...compiled],
        cylinders:flows.map(f=>f.cylinders.length),elbows:flows.map(f=>f.bends.length),yStrainerBore,
        housingTriangles:filters.map(f=>f.housingTriangles),
        bores:flows.map(f=>({radius:f.bore.radius,method:f.bore.method,phases:f.phases.toArray()}))};
    }
  };
  sync();invalidate();return demo;
}
