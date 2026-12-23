import * as T from 'three';
import {overviewPlan} from '../overview-effects.mjs';
import {createTankLabels,expansionTankSpecs} from '../expansion-tanks.mjs';

export function createOverview(app,{root,drawing,camera,stage,reduced,schedule,invalidate}){
  const params=new URLSearchParams(location.search),selection=new Set(params.get('effects')==='off'?[]:['exchanger']);
  const state={busy:selection.size>0,error:'',playing:false,version:0};
  let plan=overviewPlan(selection),visible=true,pending=Promise.resolve(),dirty=true,merger=null,labels=null,generation=0;
  let presented=false,firstVisit=selection.size>0,queued=false;
  const canPrime=()=>firstVisit&&presented&&visible&&app.section()==='overview'&&!app.explosion?.active&&!app.explosion?.busy;
  function queueDefaults(){
    if(queued||!canPrime())return;queued=true;
    // This callback is a separate animation frame, after the plain CAD was
    // presented; no animation code, shader or compile blocks that first image.
    requestAnimationFrame(()=>{
      queued=false;if(!canPrime())return;firstVisit=false;
      state.playing=!reduced.matches&&params.get('paused')!=='1';
      performance.mark('cdu-default-effects-start');
      const work=api.apply(plan),ticket=generation;
      work.then(()=>{if(visible&&ticket===generation&&!state.error)performance.mark('cdu-default-effects-ready');});
    });
  }
  function sync(){
    if(!visible)return;
    const heat=app.heat,pump=app.pump,filters=app.filters;
    if(heat){heat.state.section=visible&&plan.heat;heat.state.lesson=2;heat.state.playing=state.playing;heat.setVisible(visible&&(plan.heat||plan.routes.length>0));}
    if(pump){pump.state.overviewMask=visible?plan.pumpMask:null;pump.state.lesson=2;pump.state.section=true;pump.state.playing=state.playing;pump.setVisible(visible&&!!plan.pumpMask);}
    if(filters){filters.state.overviewMask=visible?plan.filterMask:null;filters.state.lesson=2;filters.state.section=true;filters.state.playing=state.playing;filters.setVisible(visible&&!!plan.filterMask);}
    dirty=true;invalidate();
  }
  const api={state,selection,firstFrame(){if(!presented){presented=true;queueDefaults();}},get settled(){return pending;},get plan(){return plan;},get active(){return visible;},get running(){return visible&&plan.animated&&state.playing&&!state.busy;},get needed(){return visible&&dirty;},get busy(){return state.busy;},
    apply(next){
      plan=next;const ticket=++generation,current=()=>visible&&ticket===generation;
      state.error='';state.busy=visible;state.version++;if(!visible)return Promise.resolve();sync();
      pending=pending.catch(()=>{}).then(async()=>{
        if(!current())return;
        if(next.heat||next.routes.length){const effect=await app.loadHeat();if(!current())return;if(!effect)throw Error('Heat effect could not load');}
        if(next.pumpMask){const effect=await app.loadPumps();if(!current())return;if(!effect)throw Error('Pump effect could not load');}
        if(next.filterMask){const effect=await app.loadFilters();if(!current())return;if(!effect)throw Error('Filter effect could not load');if(next.filterMask&16)await effect.prepare(1);if(!current())return;}
        if(next.routes.length){await app.heat.setTrace('all');if(!current())return;app.heat.state.routeMask=next.routes.reduce((m,k)=>m|(1<<app.heat.pipes.field.routeIds.get(k)),0);}
        else if(app.heat)await app.heat.setTrace('off');
      }).catch(e=>{if(current()){state.error=String(e.message||e);state.playing=false;}}).finally(()=>{if(current()){state.busy=false;state.version++;sync();}});
      return pending;
    },
    setVisible(value){
      if(visible===value)return;visible=value;state.playing=false;
      if(!value){
        ++generation;state.busy=false;state.version++;
        if(app.pump)app.pump.state.overviewMask=null;
        if(app.filters)app.filters.state.overviewMask=null;
        if(app.heat){app.heat.state.routeMask=undefined;app.heat.state.section=true;if(plan.routes.length)void app.heat.setTrace('off');}
        if(labels?.element)labels.element.hidden=true;
      }else if(firstVisit){state.busy=true;state.version++;queueDefaults();}else api.apply(plan);
    },
    sync,
    toggle(){if(state.busy||!plan.animated)return;state.playing=!state.playing;state.version++;for(const demo of [app.heat,app.pump,app.filters])if(demo)demo.state.playing=state.playing;dirty=true;schedule();},
    render(){
      merger??=createMerge(drawing,camera);let input=merger.start();
      if(app.heat){app.heat.uniforms.uDepth.value=drawing.buffers.surface.depthTexture;app.heat.uniforms.uCadSample.value=drawing.buffers.surface.textures[1];}
      if(plan.heat&&app.heat?.active){app.heat.render(true);input=app.heat.target;}
      // Part passes draw only inside a scissor. All pixels outside it must
      // represent no ink, not the opaque page background.
      const renderer=drawing.renderer,clearColour=renderer.getClearColor(new T.Color()),clearAlpha=renderer.getClearAlpha();
      renderer.setClearColor(0x000000,0);
      try{
      for(const [demo,mask] of [[app.pump,plan.pumpMask],[app.filters,plan.filterMask]]){
        if(!demo||!mask)continue;const selected=demo.state.index;demo.uniforms.uOverviewPass.value=true;demo.uniforms.uPipeVisible.value=false;
        for(let index=0;index<(demo===app.pump?2:5);index++)if(mask&(1<<index)){
          demo.state.index=index;
          const local=demo===app.filters?demo.flows[index].box:new T.Box3(new T.Vector3(-.155,-.155,-.083),new T.Vector3(.155,.226,demo.flows[index].passage.x+.001));
          const node=demo===app.filters?demo.filters[index].node:demo.pumps[index].node;
          const box=local.clone().applyMatrix4(node.matrixWorld).applyMatrix4(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
          const size=drawing.renderer.getDrawingBufferSize(new T.Vector2()),x=Math.max(0,Math.floor((box.min.x+1)*size.x/2)-2),y=Math.max(0,Math.floor((box.min.y+1)*size.y/2)-2);
          demo.state.overviewRegion=new T.Vector4(x,y,Math.max(0,Math.min(size.x,Math.ceil((box.max.x+1)*size.x/2)+2)-x),Math.max(0,Math.min(size.y,Math.ceil((box.max.y+1)*size.y/2)+2)-y));
          demo.render();input=merger.over(input,demo.target);
        }
        demo.state.overviewRegion=null;demo.state.index=selected;demo.uniforms.uOverviewPass.value=false;demo.uniforms.uPipeVisible.value=true;
      }
      }finally{renderer.setScissorTest(false);renderer.setClearColor(clearColour,clearAlpha);}
      if(plan.routes.length&&app.heat?.pipes){
        // Refresh shared camera/temperature uniforms even when heat is off.
        if(!plan.heat){app.heat.render(true);}
        app.heat.pipes.render(input,app.heat.state.routeMask);input=app.heat.pipes.target;
      }
      api.target=input;drawing.useComposite({target:input,displayEncoded:true});dirty=false;
    },
    updateLabels(moving){
      if(!labels){const tanks=expansionTankSpecs.map((s,i)=>{const node=root.children.find(n=>n.userData.componentGroup===16+i||n.userData.solidKey===800+i);let mesh;node?.traverse(o=>{if(o.isMesh&&!mesh)mesh=o;});return {...s,index:i,mesh};});if(tanks.every(t=>t.mesh))labels=createTankLabels(T,stage,tanks,root);}
      labels?.update(camera,-1,visible&&plan.labels,moving,true);
    },snapshot(){return {...state,plan,visible,selection:[...selection]};}
  };
  reduced.addEventListener('change',()=>{state.playing=false;state.version++;sync();});return api;
}

function createMerge(drawing,camera){
  const renderer=drawing.renderer,targets=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{count:2,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter}));
  const uniforms={uBase:{value:null},uSample:{value:null},uInk:{value:null},uInkSample:{value:null},uFirst:{value:true}};
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
    varying vec2 vUv;uniform sampler2D uBase,uSample,uInk,uInkSample;uniform bool uFirst;layout(location=1) out vec4 solid;
    void main(){vec4 base=texture2D(uBase,vUv);solid=texture2D(uSample,vUv);if(uFirst){gl_FragColor=sRGBTransferOETF(base);return;}
    vec4 ink=texture2D(uInk,vUv);gl_FragColor=sRGBTransferOETF(vec4(ink.rgb+sRGBTransferEOTF(base).rgb*(1.-ink.a),1.));if(ink.a>.001)solid=texture2D(uInkSample,vUv);}
  `,depthTest:false,depthWrite:false,toneMapped:false}));mesh.frustumCulled=false;const flat=new T.Camera();let index=0;
  function draw(){const size=renderer.getDrawingBufferSize(new T.Vector2()),target=targets[index];index=1-index;target.setSize(size.x,size.y);renderer.setRenderTarget(target);renderer.clear();renderer.render(mesh,flat);return target;}
  return {start(){uniforms.uFirst.value=true;uniforms.uBase.value=drawing.buffers.ink.texture;uniforms.uSample.value=drawing.buffers.surface.textures[1];return draw();},over(base,ink){uniforms.uFirst.value=false;uniforms.uBase.value=base.texture;uniforms.uSample.value=base.textures[1];uniforms.uInk.value=ink.texture;uniforms.uInkSample.value=ink.textures[1];if(targets[index]===base)index=1-index;return draw();}};
}
