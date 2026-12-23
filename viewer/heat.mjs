import * as T from 'three';
import {describeInstalledCores,createVolumeField} from '../volume-field.mjs';
import {locateCircuits} from '../hydraulic-circuits.mjs';
import {createCircuitLabels} from '../circuit-labels.mjs';
import {liquidPalette} from '../anatomy-liquid.mjs';

const vertex='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export async function createHeat(app,options){
  const {root,appearance,drawing,camera,stage,invalidate,schedule,ui=document}=options;
  const cores=describeInstalledCores(T,root);
  const {circuits,byPart}=locateCircuits(T,root,cores);
  const field=createVolumeField(T,cores),colour=hex=>({value:new T.Color(hex)});
  for(const core of cores){
    core.node.traverse(node=>{
      if(node.isMesh)node.material=appearance.surface(core,core.node.userData.solidKey);
      if(node.isLineSegments)node.material=appearance.creases(core);
    });
  }
  const uniforms={
    uScene:{value:drawing.buffers.ink.texture},uDepth:{value:drawing.buffers.surface.depthTexture},
    uCadSample:{value:drawing.buffers.surface.textures[1]},uCoreKeys:{value:new T.Vector3(...cores.map(c=>c.node.userData.solidKey))},
    uInverseProjection:{value:new T.Matrix4()},uCameraWorld:{value:new T.Matrix4()},uRayDirection:{value:new T.Vector3()},
    uMin:{value:cores.map(c=>c.volumeBox.min)},uMax:{value:cores.map(c=>c.volumeBox.max)},
    uCenter:{value:cores.map(c=>c.center)},uWindow:{value:cores.map(c=>new T.Vector3(c.windowHalf.x,c.windowHalf.y,c.corner))},
    uProfile:{value:cores.map(c=>new T.Vector3(c.size.x*.5,c.inset,c.side))},
    uAxialEnds:{value:cores.map(c=>c.axialEnds)},uPrimaryInletZ:{value:cores.map(c=>c.primaryInletZ)},
    uTemperatures:{value:new T.Vector4()},uTime:{value:0},uAmount:{value:0},uHeat:{value:0},uPixelWorld:{value:.001},
    uWarmDeep:colour(liquidPalette.secondary.inlet),uWarmLight:colour(liquidPalette.secondary.outlet),
    uCoolDeep:colour(liquidPalette.primary.inlet),uCoolLight:colour(liquidPalette.primary.outlet),
    uWarmReflection:colour(liquidPalette.secondary.reflection),uCoolReflection:colour(liquidPalette.primary.reflection),
    uSteel:colour('#eeede9'),uSteelShade:colour('#b8bbb9'),uHeatTint:colour('#ff8c26'),uHeatCore:colour('#ffdb9e')
  };
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader:HEAT_SECTION,depthTest:false,depthWrite:false,toneMapped:false
  }));
  quad.frustumCulled=false;
  const flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const target=new T.WebGLRenderTarget(1,1,{count:2,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  const labels=createCircuitLabels(T,stage,circuits,cores);labels.element.hidden=true;
  const $=id=>ui.getElementById(id);
  const state={visible:false,section:true,lesson:2,playing:!options.reduced.matches,time:0,amount:0,trace:'off',pipeReady:false};
  let pipes=null,pipePromise=null;
  let changed=true,previousHeat=field.heatMix,active=false,revision=0;
  const readout=()=>{
    const p=field.thermal;
    $('hot-temperatures').textContent=p.hotIn.toFixed(1)+' → '+p.hotOut.toFixed(1)+' °C';
    $('cool-temperatures').textContent=p.coolIn.toFixed(1)+' → '+p.coolOut.toFixed(1)+' °C';
    $('heat-value').textContent=p.heat.toFixed(1)+' kW';
    $('hot-in-value').textContent=p.hotIn.toFixed(0)+' °C';
    $('thermal-status').textContent=Math.abs(p.heat)<.01?'Equal inlet temperatures · no heat transfer':'Illustrative operating point · per exchanger';
  };
  const lessons=[
    ['Locate the exchangers','The three exchangers sit in the upper frame and remain connected to the installed pipework.'],
    ['Follow the two streams','IT return enters at the top. Facility water enters at the bottom. Each stream turns at the end of a channel and reverses along the next one.'],
    ['Heat crosses the plates','IT return cools from orange to gold. Facility water warms from blue to pale blue. The temperature continues through each S-shaped turn.']
  ];
  function sync(){
    $('thermal-section').checked=state.section;
    $('heat-play').textContent=state.playing?'Pause':'Play';
    $('heat-play').setAttribute('aria-label',state.playing?'Pause fluid animation':'Play fluid animation');
    $('heat-play').setAttribute('aria-pressed',String(state.playing));
    $('heat-play').disabled=!(state.section&&state.lesson>0||state.trace!=='off');
    for(const b of ui.querySelectorAll('[data-heat-lesson]'))b.setAttribute('aria-pressed',String(Number(b.dataset.heatLesson)===state.lesson));
    [$('heat-title').textContent,$('heat-text').textContent]=lessons[state.lesson];
    readout();changed=true;schedule();
  }
  $('thermal-section').onchange=e=>{state.section=e.target.checked;sync();};
  $('heat-play').onclick=()=>{state.playing=!state.playing;sync();};
  for(const button of ui.querySelectorAll('[data-heat-lesson]'))button.onclick=()=>{state.lesson=Number(button.dataset.heatLesson);sync();};
  $('hot-in').oninput=e=>{field.setHotIn(Number(e.target.value));invalidate();sync();};
  options.reduced.addEventListener('change',()=>{state.playing=false;sync();});
  // Compile the one thermal program after the interactive exterior has drawn.
  const previousTarget=drawing.renderer.getRenderTarget();
  drawing.renderer.setRenderTarget(target);
  const compiling=drawing.renderer.compileAsync(quad,flat);
  drawing.renderer.setRenderTarget(previousTarget);
  await compiling;
  let firstRendered=false;
  const heat={
    state,cores,field,target,quad,flat,uniforms,labels,circuits,
    get pipes(){return pipes;},
    async setTrace(trace){
      state.trace=trace;invalidate();sync();
      if(trace!=='off'&&!pipes){
        pipePromise??=import('./pipes.mjs').then(m=>m.createPipePass({root,circuits,byPart,drawing,camera,uniforms})).catch(e=>{pipePromise=null;state.pipeError=String(e);state.trace='off';sync();throw e;});
        pipes=await pipePromise;state.pipeReady=true;invalidate();sync();
      }
    },
    get needed(){return changed||state.visible&&(state.playing&&(state.section&&state.lesson>0||state.trace!=='off'))||Math.abs(state.amount-heat.targetAmount())>.0001||field.settling;},
    get running(){return state.visible&&(state.section&&state.lesson>0||state.trace!=='off')&&state.playing;},
    get active(){return active||state.visible&&state.trace!=='off'&&!!pipes;},
    get revision(){return revision;},
    get firstRendered(){return firstRendered;},
    targetAmount(){return state.visible&&state.section&&state.lesson>0?1:0;},
    setVisible(value){if(state.visible!==value){state.visible=value;if(!value)state.trace='off';sync();}},
    update(dt){
      const desired=heat.targetAmount(),before=state.amount;
      state.amount=options.reduced.matches?desired:before+(desired-before)*(1-Math.exp(-dt/.22));
      if(Math.abs(state.amount-desired)<.0002)state.amount=desired;
      if(heat.running)state.time+=dt;
      field.update(state.time,state.lesson,state.amount>.0001,state.amount,dt,options.reduced.matches);
      const base=state.amount!==before;
      const fluid=changed||heat.running||base||field.heatMix!==previousHeat;
      previousHeat=field.heatMix;
      appearance.setState(state.amount,state.visible?state.lesson:2,field.thermal.heat);
      const next=state.amount>.0001;
      if(active!==next)changed=true;
      active=next;
      labels.element.hidden=!(state.visible&&(state.amount>.9||state.trace!=='off'));
      changed=false;
      return {base,fluid};
    },
    render(skipPipes=false){
      const renderer=drawing.renderer,size=renderer.getDrawingBufferSize(new T.Vector2()),p=field.thermal;
      target.setSize(size.x,size.y);
      camera.updateMatrixWorld(true);
      uniforms.uInverseProjection.value.copy(camera.projectionMatrixInverse);
      uniforms.uCameraWorld.value.copy(camera.matrixWorld);
      camera.getWorldDirection(uniforms.uRayDirection.value);
      uniforms.uTime.value=field.time;uniforms.uAmount.value=field.strength;
      uniforms.uHeat.value=field.heatMix*(1-Math.exp(-Math.abs(p.heat)/130));
      uniforms.uTemperatures.value.set(p.hotIn,p.coolIn,p.hotOut,p.coolOut);
      uniforms.uPixelWorld.value=(camera.top-camera.bottom)/camera.zoom/size.y;
      renderer.setRenderTarget(target);renderer.clear();renderer.render(quad,flat);
      revision++;firstRendered=true;
      drawing.useComposite({target,displayEncoded:true});
      if(!skipPipes&&pipes&&state.trace!=='off')pipes.render(target,state.routeMask??state.trace);
    },
    updateLabels(){if(!labels.element.hidden)labels.update(camera,state.trace);},
    snapshot(){
      return {...field.snapshot(),visible:state.visible,section:state.section,playing:heat.running,requestedPlaying:state.playing,
        time:state.time,amount:state.amount,frames:revision,firstRendered,palette:liquidPalette,
        trace:state.trace,pipeError:state.pipeError,pipeReady:state.pipeReady,pipeFrames:pipes?.frames??0,pipeBodies:pipes?.field.bodies??0,independentModel:false,sourceFunctions:'original'};
    }
  };
  invalidate();sync();
  return heat;
}
