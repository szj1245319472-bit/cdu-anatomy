import {createCallout} from './callout.js';

// One async pixel read is shared by hover and click. Camera changes retire
// stale results before they can change the displayed selection.
export function createInteractions(stage,camera,drawing,registry,schedule,onSelection,reduced){
  const canvas=stage.querySelector('canvas');
  let selected=null,hovered=null,callout=null,pointer=null,down=null,pending=null,reading=false,queued=0,generation=0,settleTimer=0,locked=false;
  let clickRevision=0,mode=null;
  const hold=point=>{
    const rect=canvas.getBoundingClientRect();
    return {u:(point.clientX-rect.left)/rect.width,v:(point.clientY-rect.top)/rect.height};
  };
  function hover(entry){
    if(mode){mode.hoverSolid(entry?.node?.userData.solidKey||0);return;}
    if(hovered===entry)return;
    hovered=entry;canvas.classList.toggle('over-component',!!entry);
    drawing.highlight.select(entry?.group||0);schedule();
  }
  function select(entry,toggle=false){
    if(toggle&&selected===entry)entry=null;
    callout?.dismiss();callout=null;selected=entry;
    if(entry)callout=createCallout(stage,entry,registry.anchor(entry),()=>select(null),reduced);
    onSelection(entry);schedule();
  }
  async function sample(){
    queued=0;
    if(reading||locked||!pending)return;
    const job=pending;pending=null;
    const token=generation,revision=drawing.revision;
    reading=true;
    try{
      const key=await drawing.pick(job.u,job.v);
      if(generation!==token||locked||revision!==drawing.revision)return;
      if(mode){
        if(job.click){if(job.click===clickRevision){mode.selectSolid(key);mode.hoverSolid(job.touch?0:key);}}
        else if(!down)mode.hoverSolid(key);
        return;
      }
      const entry=registry.bySolid.get(key)||null;
      if(job.click){
        if(job.click===clickRevision){select(entry,true);if(job.touch)hover(null);else hover(entry);}
      }else if(!down)hover(entry);
    }catch(error){console.warn('Component sample could not complete',error.message);}
    finally{
      reading=false;
      if(pending&&!locked&&!queued)queued=requestAnimationFrame(sample);
    }
  }
  function queue(job){
    if(pending?.click&&!job.click)return;
    pending=job;
    if(!reading&&!locked&&!queued)queued=requestAnimationFrame(sample);
  }
  function cancelHover(){
    generation++;pointer=null;
    if(!pending?.click)pending=null;
    clearTimeout(settleTimer);hover(null);
  }
  function moving(){
    locked=true;generation++;pending=null;clearTimeout(settleTimer);hover(null);
  }
  function settled(){
    locked=false;
    clearTimeout(settleTimer);
    if(pointer&&!down)settleTimer=setTimeout(()=>queue(hold(pointer)),65);
  }
  canvas.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'&&!e.buttons){pointer={clientX:e.clientX,clientY:e.clientY};queue(hold(e));}});
  canvas.addEventListener('pointermove',e=>{
    if(down){
      if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>5){down.moved=true;cancelHover();}
      return;
    }
    if(e.pointerType==='touch'||e.buttons)return;
    pointer={clientX:e.clientX,clientY:e.clientY};
    queue(hold(e));
  });
  canvas.addEventListener('pointerdown',e=>{
    generation++;pending=null;
    if(e.isPrimary&&e.button===0)down={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
    else {down=null;cancelHover();}
  },{capture:true});
  canvas.addEventListener('pointerup',e=>{
    const start=down;down=null;
    if(!start||start.id!==e.pointerId||start.moved||Math.hypot(e.clientX-start.x,e.clientY-start.y)>5)return;
    // OrbitControls' start/end events also fire for a stationary click.
    locked=false;generation++;clickRevision++;
    pointer=e.pointerType==='touch'?null:{clientX:e.clientX,clientY:e.clientY};
    queue({...hold(e),click:clickRevision,touch:e.pointerType==='touch'});
  });
  canvas.addEventListener('pointerleave',()=>{if(!down)cancelHover();});
  canvas.addEventListener('pointercancel',()=>{down=null;cancelHover();});
  window.addEventListener('blur',()=>{down=null;cancelHover();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelHover();});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&selected){select(null);canvas.focus({preventScroll:true});}
  });
  return {select,moving,settled,cancelHover,setMode(next){cancelHover();mode=next;hovered=null;},
    update(){callout?.update(camera);},
    get selected(){return selected;},
    snapshot(){return {selected:selected?.group||0,hovered:hovered?.group||0,reading,locked,pending:!!pending,callout:callout?.snapshot()||null};}
  };
}
