import * as T from 'three';
import {describeInstalledPumps,createPumpSections,createPumpLabels} from '../pump-section.mjs';
import {describePumpFlow} from '../pump-fluid.mjs';
import {createPipeFluid} from '../pipe-fluid.mjs';
import {describeInstalledCores} from '../volume-field.mjs';
import {locateCircuits} from '../hydraulic-circuits.mjs';
import {operatingPoint} from '../thermal-model.mjs';
import {liquidPalette} from '../anatomy-liquid.mjs';

const vertex='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export async function createPumpDemo(app,{root,appearance,drawing,camera,stage,reduced,schedule,invalidate,ui=document}){
  const pumps=describeInstalledPumps(T,root);
  const sections=createPumpSections(T,pumps,appearance);
  const flows=describePumpFlow(T,root,pumps);
  const {circuits,byPart}=locateCircuits(T,root,describeInstalledCores(T,root));
  const pipes=createPipeFluid(T,root,circuits,byPart);
  for(const pump of pumps){
    pump.node.traverse(node=>{
      if(node.isMesh)node.material=appearance.surface(null,pump.node.userData.solidKey,pump);
      if(node.isLineSegments)node.material=appearance.creases(null,pump);
    });
  }
  drawing.addStatic(sections.root);
  for(const [i,pump] of pumps.entries()){
    const owner=app.registry.bySolid.get(pump.node.userData.solidKey),aliases=new Map();
    for(let key=480+i*40;key<520+i*40;key++){
      app.registry.bySolid.set(key,owner);aliases.set(key,owner);
    }
    drawing.registerSolids(aliases);
  }
  const colour=hex=>({value:new T.Color(hex)});
  const uniforms={
    uOverviewPass:{value:false},uScene:{value:drawing.buffers.ink.texture},uDepth:{value:drawing.buffers.surface.depthTexture},
    uCadSample:{value:drawing.buffers.surface.textures[1]},uPipeSpines:{value:pipes.texture},uPipeVisible:{value:true},
    uRouteMask:{value:(1<<pipes.routeIds.size)-1},
    uInverseProjection:{value:new T.Matrix4()},uCameraWorld:{value:new T.Matrix4()},uRayDirection:{value:new T.Vector3()},
    uTemperatures:{value:new T.Vector4()},uTime:{value:0},uPixelWorld:{value:.001},
    uPumpFluidEnabled:{value:true},uPumpWorldToLocal:{value:pumps[0].inverse},
    uPumpPipeSolids:{value:flows[0].keys},uPumpPhases:{value:flows[0].phases},uPumpPassage:{value:flows[0].passage},
    uPumpAngle:{value:0},uPumpSolidKey:{value:pumps[0].node.userData.solidKey},
    uWarmDeep:colour(liquidPalette.secondary.inlet),uWarmLight:colour(liquidPalette.secondary.outlet),
    uCoolDeep:colour(liquidPalette.primary.inlet),uCoolLight:colour(liquidPalette.primary.outlet),
    uWarmReflection:colour(liquidPalette.secondary.reflection),uCoolReflection:colour(liquidPalette.primary.reflection),
    uSteelShade:colour('#b8bbb9')
  };
  const target=new T.WebGLRenderTarget(1,1,{count:2,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader:PUMP_SECTION,depthTest:false,depthWrite:false,toneMapped:false
  }));
  quad.frustumCulled=false;
  const flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const labels=createPumpLabels(T,stage,pumps);
  stage.querySelector('.pump-labels').hidden=true;
  const $=id=>ui.getElementById(id);
  const state={visible:false,index:0,lesson:2,section:true,playing:!reduced.matches,time:0};
  const lessons=[
    ['Locate the installed pumps','Two horizontal pumps remain attached to the lower frame. Select Pump 1 or Pump 2 to inspect the installed unit.'],
    ['Inspect the pump head','The opening exposes the impeller, shaft and volute. Suction and discharge stay connected to the CDU pipework.'],
    ['Follow water through the pump','Water enters along the shaft, moves outward between the rotating vanes and collects in the volute before leaving through the upward discharge.']
  ];
  let changed=true,mask=-1,revision=0,previousRotor=-1;
  function sync(){
    $('pump-section').checked=state.section;
    $('pump-play').textContent=state.playing?'Pause':'Play';
    $('pump-play').setAttribute('aria-label',state.playing?'Pause pump animation':'Play pump animation');
    $('pump-play').setAttribute('aria-pressed',String(state.playing));
    $('pump-play').disabled=!state.section||state.lesson!==2;
    for(const button of ui.querySelectorAll('[data-pump-lesson]'))button.setAttribute('aria-pressed',String(Number(button.dataset.pumpLesson)===state.lesson));
    for(const button of ui.querySelectorAll('[data-pump-select]'))button.setAttribute('aria-pressed',String(Number(button.dataset.pumpSelect)===state.index));
    $('pump-title').textContent=lessons[state.lesson][0];
    $('pump-text').textContent=lessons[state.lesson][1];
    $('selected-pump').textContent=pumps[state.index].name;
    $('pump-state').textContent=state.visible&&state.section&&state.lesson===2&&state.playing?'Flow running':'Flow paused';
    changed=true;schedule();
  }
  $('pump-play').onclick=()=>{state.playing=!state.playing;sync();};
  $('pump-section').onchange=e=>{state.section=e.target.checked;sync();};
  for(const button of ui.querySelectorAll('[data-pump-lesson]'))button.onclick=()=>{state.lesson=Number(button.dataset.pumpLesson);sync();};
  for(const button of ui.querySelectorAll('[data-pump-select]'))button.onclick=()=>{
    const index=Number(button.dataset.pumpSelect);
    app.locate('pumps',app.registry.bySolid.get(pumps[index].node.userData.solidKey));
  };
  reduced.addEventListener('change',()=>{state.playing=false;sync();});
  const previous=drawing.renderer.getRenderTarget();
  drawing.renderer.setRenderTarget(target);
  const compiling=drawing.renderer.compileAsync(quad,flat);
  drawing.renderer.setRenderTarget(previous);await compiling;
  const demo={
    state,pumps,sections,flows,target,quad,flat,uniforms,
    get active(){return mask>0;},
    get running(){return state.visible&&state.section&&state.lesson===2&&state.playing;},
    get needed(){return changed||demo.running;},
    get revision(){return revision;},
    setVisible(value){if(state.visible!==value){state.visible=value;sync();}},
    select(index){if(index!==state.index){state.index=index;sync();}},
    update(dt){
      const wanted=state.overviewMask??(state.visible&&state.section&&state.lesson>0?1<<state.index:0);
      const base=wanted!==mask;
      if(base){mask=wanted;if(state.overviewMask!=null)sections.setMask(mask);else sections.select(state.index,mask>0);invalidate();}
      if(demo.running)state.time+=dt;
      const rotated=sections.update(state.time);
      drawing.useDynamics(mask>0?sections.rotorScene:null);
      const fluid=changed||demo.running||base||previousRotor!==sections.version;
      previousRotor=sections.version;changed=false;
      return {base,fluid,rotated};
    },
    render(){
      const selected=flows[state.index],cad=drawing.buffers.surface;
      if(state.lesson!==2){
        drawing.useComposite({target:cad,frame:drawing.buffers.ink.texture,displayEncoded:false});return;
      }
      const renderer=drawing.renderer,size=renderer.getDrawingBufferSize(new T.Vector2());
      target.setSize(size.x,size.y);camera.updateMatrixWorld(true);
      uniforms.uDepth.value=cad.depthTexture;uniforms.uCadSample.value=cad.textures[1];
      uniforms.uInverseProjection.value.copy(camera.projectionMatrixInverse);
      uniforms.uCameraWorld.value.copy(camera.matrixWorld);camera.getWorldDirection(uniforms.uRayDirection.value);
      uniforms.uPumpWorldToLocal.value=selected.pump.inverse;
      uniforms.uPumpPipeSolids.value=selected.keys;uniforms.uPumpPhases.value=selected.phases;uniforms.uPumpPassage.value=selected.passage;
      uniforms.uPumpSolidKey.value=selected.pump.node.userData.solidKey;
      uniforms.uPumpAngle.value=sections.angle;uniforms.uTime.value=state.time;
      uniforms.uPixelWorld.value=(camera.top-camera.bottom)/camera.zoom/size.y;
      const p=app.heat?.field.thermal||operatingPoint();
      uniforms.uTemperatures.value.set(p.hotIn,p.coolIn,p.hotOut,p.coolOut);
      renderer.setRenderTarget(target);renderer.setScissorTest(false);renderer.clear();
      if(state.overviewRegion){const r=state.overviewRegion;renderer.setScissor(r.x,r.y,r.z,r.w);renderer.setScissorTest(true);}
      renderer.render(quad,flat);renderer.setScissorTest(false);revision++;
      drawing.useComposite({target,displayEncoded:true});
    },
    updateLabels(){labels.update(camera,state.index,state.visible,state.section&&state.lesson>0);},
    snapshot(){
      return {...sections.snapshot(),visible:state.visible,lesson:state.lesson,playing:demo.running,requestedPlaying:state.playing,
        time:state.time,fluidFrames:revision,sourceModules:['pump-section.mjs','pump-fluid.mjs','pipe-fluid.mjs'],
        localPipeFlowOnly:true,flows:flows.map(f=>({sourcePump:f.pump.id,inletPart:f.inletPart,outletPart:f.outletPart,
          inlet:f.inlet.position.toArray(),outlet:f.outlet.position.toArray(),phases:f.phases.toArray()}))};
    }
  };
  sync();invalidate();return demo;
}
