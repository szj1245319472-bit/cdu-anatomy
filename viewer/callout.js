import * as T from 'three';

// A new click reads the same part-local datum, independent of the hit pixel.
export function createCallout(stage,entry,anchor,clear,reduced){
  const overlay=document.createElement('div');
  overlay.className='component-info';overlay.dataset.group=entry.group;overlay.hidden=true;
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(ns,'path'),underlay=document.createElementNS(ns,'path'),dot=document.createElementNS(ns,'circle');
  for(const p of [path,underlay])p.setAttribute('pathLength','1');
  underlay.classList.add('leader-underlay');dot.setAttribute('r','3');
  svg.append(underlay,path,dot);
  const label=document.createElement('section');
  label.className='component-callout';label.setAttribute('aria-label','Component information');label.setAttribute('role','status');label.setAttribute('aria-live','polite');
  const eyebrow=document.createElement('p');eyebrow.className='component-kind';eyebrow.textContent=entry.section.name;
  const title=document.createElement('h2');title.textContent=entry.name;
  const text=document.createElement('p');text.className='component-description';text.textContent=entry.text;
  const close=document.createElement('button');close.type='button';close.setAttribute('aria-label','Close component information');
  close.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg>';close.onclick=clear;
  label.append(eyebrow,title,text,close);overlay.append(svg,label);stage.append(overlay);
  let entered=false,retired=false,last='',mobile=false,onscreen=false;
  const point=new T.Vector3();
  function enter(){
    entered=true;
    if(reduced.matches)return;
    const ease='cubic-bezier(.22,.68,.26,1)';
    dot.animate([{opacity:0,transform:'scale(.45)'},{opacity:1,transform:'scale(1)'}],{duration:180,easing:ease});
    for(const stroke of [path,underlay])stroke.animate([{strokeDashoffset:1,opacity:0},{strokeDashoffset:0,opacity:1}],{duration:270,delay:35,fill:'backwards',easing:ease});
    label.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:215,delay:115,fill:'backwards',easing:ease});
  }
  return {entry,element:overlay,label,close,
    dismiss(){
      if(retired)return;retired=true;
      overlay.inert=true;overlay.classList.add('retiring');
      if(reduced.matches||!entered||overlay.hidden){overlay.remove();return;}
      for(const animation of overlay.getAnimations({subtree:true}))animation.pause();
      const fade=overlay.animate({opacity:[1,0]},{duration:170,easing:'ease-out',fill:'forwards'});
      fade.onfinish=()=>overlay.remove();
    },
    update(camera){
      if(retired)return;
      point.copy(anchor).project(camera);
      const w=stage.clientWidth,h=stage.clientHeight,x=(point.x+1)*w/2,y=(1-point.y)*h/2;
      const visible=Math.abs(point.x)<1&&Math.abs(point.y)<1&&Math.abs(point.z)<1;
      // Keep the text readable while a selected part is moved out of view.
      dot.style.display=path.style.display=underlay.style.display=visible?'':'none';
      overlay.hidden=false;onscreen=visible;mobile=w<620;
      const labelWidth=mobile?Math.min(w-32,310):Math.min(226,w*.32);
      const left=mobile?16:x<w*.5?w-labelWidth-16:16;
      label.style.width=labelWidth+'px';
      const top=mobile?Math.max(16,h-label.offsetHeight-16):T.MathUtils.clamp(y-88,16,Math.max(16,h-label.offsetHeight-16));
      const key=[w,h,x.toFixed(2),y.toFixed(2),left,top,labelWidth,visible].join(',');
      if(key!==last){
        last=key;svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
        label.style.left=left+'px';label.style.top=top+'px';
        const end=left+(x<w*.5&&!mobile?0:labelWidth);
        const lineY=top+34;
        const d=`M${x},${y} L${end+(x<w*.5&&!mobile?-18:18)},${lineY} H${end}`;
        for(const p of [path,underlay])p.setAttribute('d',d);
        dot.setAttribute('cx',x);dot.setAttribute('cy',y);
      }
      if(!entered)enter();
    },
    snapshot(){return {group:entry.group,anchor:anchor.toArray(),visible:onscreen,mobile};}
  };
}
