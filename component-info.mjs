const specs = [
  {ids:[82,83,84],name:'PLC controls enclosure',text:'Reads system sensors and coordinates pumps, valves and protective controls.'},
  ...[195,196].map((id,i)=>({ids:[id],name:'Variable frequency drive '+(i+1),text:'Adjusts motor speed to control coolant flow and reduce pumping energy.'})),
  // The two outside packs expose opposite side faces. The middle pack
  // has no cutaway, so its datum stays on the visible front plate.
  ...[396,398,400].map((id,i)=>({ids:[id],anchor:[[1,.5,.5],[.5,.5,0],[0,.5,.5]][i],name:'Plate heat exchanger '+(i+1),text:'Transfers heat from the IT coolant to facility water through separate plate channels.'})),
  ...[428,434].map((id,i)=>({ids:[id],anchor:[.83,.46,.5],name:'Pump '+(i+1),text:'Circulates coolant through the secondary loop and provides the pressure needed to overcome flow resistance.'})),
  ...[316,317,318,319].map((id,i)=>({ids:[id],name:'Angle filter '+(i+1),text:'Traps particles in a removable screen to protect the exchangers and downstream equipment.'})),
  {ids:[441],anchor:[.5,.46,.5],name:'Y-strainer',text:'Screens particles from the primary water before it reaches the heat exchangers.'},
  ...[[9,11,12,13,14,15],[46,48,49,50,51,52]].map(ids=>({ids,name:'Power enclosure',text:'Houses electrical power distribution and protection equipment for the CDU.'}))
];

// The first CAD node owns the datum, including for multi-piece enclosures.
// Store it once in part space so the exploded transform moves it with the part.
export function componentRegistry(T,assembly,tanks) {
  const nodes=new Map(assembly.children.map((node,i)=>[Number(node.userData.sourceNode),{node,key:i+1}]));
  const descriptors=new Map(),solids=new Map();
  specs.forEach((spec,i)=>{
    const {node}=nodes.get(spec.ids[0]);
    const box=new T.Box3().setFromObject(node);
    const point=box.getSize(new T.Vector3()).multiply(new T.Vector3(...(spec.anchor??[.5,.5,0]))).add(box.min);
    const entry={...spec,group:i+1,node,local:node.worldToLocal(point)};
    for(const id of spec.ids){
      descriptors.set(id,entry);
      solids.set(nodes.get(id).key,entry);
    }
  });
  for(let i=0;i<2;i++)for(let key=480+i*40;key<520+i*40;key++)solids.set(key,descriptors.get(i===0?428:434));
  [316,317,318,319,441].forEach((id,i)=>solids.set(600+i,descriptors.get(id)));
  for(const tank of tanks)solids.set(800+tank.index,{
    group:specs.length+1+tank.index,node:tank.group,local:new T.Vector3(0,0,-tank.radius),
    name:tank.capacity+(tank.kind==='horizontal'?' reservoir':' expansion tank'),
    text:'Provides expansion volume to accommodate coolant temperature changes and help stabilize loop pressure.'
  });
  return solids;
}

function createCallout(T,stage,selected,clear,reduced) {
  const overlay=document.createElement('div');overlay.className='circuit-labels component-info';overlay.hidden=true;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path'),dot=document.createElementNS(svg.namespaceURI,'circle');
  path.setAttribute('pathLength','1');
  const underlay=path.cloneNode();
  underlay.classList.add('leader-underlay');
  dot.setAttribute('r','3');svg.append(underlay,path,dot);
  const label=document.createElement('div');label.className='component-callout';label.setAttribute('role','status');label.setAttribute('aria-live','polite');
  const title=document.createElement('strong'),text=document.createElement('p'),close=document.createElement('button');
  close.type='button';close.setAttribute('aria-label','Close component info');
  close.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg>';
  label.append(title,close,text);overlay.append(svg,label);stage.append(overlay);
  let last='',entered=false;
  const point=new T.Vector3();
  title.textContent=selected.name;text.textContent=selected.text;
  close.onclick=clear;
  const easing='cubic-bezier(.22,.68,.26,1)';
  function enter(){
    entered=true;
    if(reduced.matches)return;
    dot.animate([{opacity:0,transform:'scale(.45)'},{opacity:1,transform:'scale(1)'}],
      {duration:180,easing});
    for(const stroke of [path,underlay]){
      stroke.animate([{strokeDashoffset:'1',opacity:0},{strokeDashoffset:'0',opacity:1}],
        {duration:270,delay:35,fill:'backwards',easing});
    }
    label.animate([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],
      {duration:215,delay:115,fill:'backwards',easing});
  }
  function dismiss(){
    overlay.inert=true;
    if(!entered||overlay.hidden||reduced.matches){overlay.remove();return;}
    // Freeze a partial reveal before fading it out. A new selection can
    // already start at its own anchor without moving this outgoing line.
    for(const animation of overlay.getAnimations({subtree:true}))animation.pause();
    const fade=overlay.animate({opacity:[1,0]},{duration:165,easing:'ease-out',fill:'forwards'});
    fade.onfinish=()=>overlay.remove();
  }
  return {selected,dismiss,update(camera){
    selected.node.updateWorldMatrix(true,false);
    point.copy(selected.local).applyMatrix4(selected.node.matrixWorld).project(camera);
    if(Math.abs(point.x)>1||Math.abs(point.y)>1||Math.abs(point.z)>1){overlay.hidden=true;return;}
    overlay.hidden=false;
    const w=stage.clientWidth,h=stage.clientHeight,x=(point.x+1)*w/2,y=(1-point.y)*h/2;
    const width=Math.min(184,Math.max(x,w-x)-26),left=x<w*.5?w-width-8:8;
    label.style.width=width+'px';
    const top=T.MathUtils.clamp(y-88,8,Math.max(8,h-label.offsetHeight-8));
    const key=[w,h,x.toFixed(1),y.toFixed(1),left,top].join(',');
    if(key===last)return;last=key;
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
    label.style.left=left+'px';label.style.top=top+'px';
    const end=left+(x<w*.5?0:width),lineY=top+17;
    const d=`M${x},${y} L${end+(x<w*.5?-14:14)},${lineY} H${end}`;
    path.setAttribute('d',d);underlay.setAttribute('d',d);
    dot.setAttribute('cx',x);dot.setAttribute('cy',y);
    if(!entered)enter();
  }};
}

export function createComponentInfo(T,stage,assembly,tanks,compositor,onChange,reduced) {
  const solids=componentRegistry(T,assembly,tanks);
  compositor.registerComponents(solids);
  let callout=null,down=null;
  function clear(){callout?.dismiss();callout=null;}
  const canvas=stage.querySelector('canvas');
  let hovered=null,pointer=null,pending=0,refresh=0,reading=false,generation=0;
  function pick({clientX,clientY},asyncRead=false){
    const rect=canvas.getBoundingClientRect(),u=(clientX-rect.left)/rect.width,v=(clientY-rect.top)/rect.height;
    if(!(u>=0&&u<1&&v>=0&&v<1))return null;
    const key=compositor.pickSolid(u,v,asyncRead);
    return asyncRead?Promise.resolve(key).then(k=>solids.get(k)??null):solids.get(key)??null;
  }
  function highlight(item){
    if(hovered===item)return;
    hovered=item;
    canvas.classList.toggle('over-component',!!item);
    compositor.highlight.select(item?.group??0);
    onChange();
  }
  function leave(){
    generation++;
    pointer=null;
    clearTimeout(refresh);
    refresh=0;
    if(pending)cancelAnimationFrame(pending);
    pending=0;
    highlight(null);
  }
  // Never wait for the GPU on a move. Limit to one in-flight read and retain
  // only the latest coordinates. A click or camera change retires older hits.
  async function sampleHover(){
    pending=0;
    if(!pointer||down||reading||refresh)return;
    const sample=pointer,version=generation;
    reading=true;
    try{
      const item=await pick(sample,true);
      if(version===generation&&pointer&&!down)highlight(item);
    }catch{
      if(version===generation)highlight(null);
    }finally{
      reading=false;
      if(pointer&&pointer!==sample&&!down&&!refresh&&!pending)pending=requestAnimationFrame(sampleHover);
    }
  }
  function queueHover(e){
    if(e.pointerType==='touch'||e.buttons)return;
    pointer={clientX:e.clientX,clientY:e.clientY};
    if(!pending&&!reading&&!refresh)pending=requestAnimationFrame(sampleHover);
  }
  canvas.addEventListener('pointerenter',queueHover);
  canvas.addEventListener('pointerleave',leave);
  window.addEventListener('blur',()=>{down=null;leave();});
  canvas.addEventListener('pointerdown',e=>{
    generation++;
    if(!e.isPrimary){down=null;leave();return;}
    if(e.button===0)down={x:e.clientX,y:e.clientY,id:e.pointerId};
  });
  canvas.addEventListener('pointercancel',()=>{down=null;leave();});
  canvas.addEventListener('pointermove',e=>{
    if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>5){down.moved=true;leave();}
    if(!down)queueHover(e);
  });
  canvas.addEventListener('pointerup',e=>{
    const start=down;down=null;
    if(!start||start.moved||start.id!==e.pointerId||Math.hypot(e.clientX-start.x,e.clientY-start.y)>5){
      queueHover(e);return;
    }
    const item=pick(e);
    if(e.pointerType!=='touch'){
      pointer={clientX:e.clientX,clientY:e.clientY};
      highlight(item);
    }
    const previous=callout?.selected;
    clear();
    if(!item||previous===item)return;
    callout=createCallout(T,stage,item,clear,reduced);
    onChange();
  });
  // Let camera damping settle before reading back a stationary pointer.
  function refreshHover(){
    generation++;
    clearTimeout(refresh);
    refresh=0;
    if(!pointer||down)return;
    highlight(null);
    refresh=setTimeout(()=>{refresh=0;if(pointer&&!down)queueHover(pointer);},65);
  }
  return {clear,refreshHover,update(camera){callout?.update(camera);}};
}
