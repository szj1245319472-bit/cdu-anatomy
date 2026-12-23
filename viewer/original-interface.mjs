import {componentView,lessonView} from './copy.mjs';
import {createEffectControls} from '../overview-effects.mjs';
import {expansionTankSpecs} from '../expansion-tanks.mjs';

// Keep the public DOM identical to the published page. Effect modules receive
// small detached view roots, so their existing state/handlers stay reusable.
function effectView(kind){
  const root=document.createDocumentFragment(),nodes=new Map();
  const getElementById=id=>{
    if(nodes.has(id))return nodes.get(id);
    const input=/section$/.test(id)||id==='hot-in';
    const element=document.createElement(input?'input':/-play$|-retry$/.test(id)?'button':'span');
    element.id=id;
    if(input){element.type=id==='hot-in'?'range':'checkbox';if(id==='hot-in'){element.min='22';element.max='60';element.value='48';}else element.checked=true;}
    root.append(element);nodes.set(id,element);return element;
  };
  for(const suffix of ['play','section','loading','error','retry','title','text','state','controls','lessons'])getElementById(kind+'-'+suffix);
  if(kind==='heat')getElementById('thermal-section');
  for(let i=0;i<3;i++){
    const b=document.createElement('button');b.dataset[kind+'Lesson']=i;b.type='button';root.append(b);
  }
  const count=kind==='pump'?2:kind==='filter'?4:0;
  for(let i=0;i<count;i++){
    const b=document.createElement('button');b.dataset[kind+'Select']=i;b.type='button';root.append(b);
  }
  return {getElementById,querySelectorAll:selector=>root.querySelectorAll(selector),
    lesson:i=>root.querySelector('[data-'+kind+'-lesson="'+i+'"]'),
    member:i=>root.querySelector('[data-'+kind+'-select="'+i+'"]')};
}
const publicKinds={exchangers:'exchanger',pumps:'pump',filters:'filters',strainer:'filters',tanks:'tanks'};
const internalKinds={overview:'overview',exchanger:'exchangers',pump:'pumps',filters:'filters',tanks:'tanks'};
const routes={overview:'overview',exchanger:'plate-heat-exchanger',pump:'pump',filters:'filters',tanks:'expansion-tanks'};
const defaults={overview:'overview',exchanger:'service',pump:'pump',filters:'filters',tanks:'tanks'};
export function createOriginalInterface(app){
  const $=id=>document.getElementById(id),bindings={heat:effectView('heat'),pump:effectView('pump'),filter:effectView('filter')};
  let selectedTank=-1,revision='',loaded=false,categoryChanged=false;
  const paused=new URLSearchParams(location.search).get('paused')==='1',reduced=matchMedia('(prefers-reduced-motion: reduce)');
  // Reuse the published effect tree and checkbox order.
  // A selected effect initializes only when it is requested in the lightweight viewer.
  const effectControls=createEffectControls($('overview-effects'),app.overview.selection,plan=>{app.overview.apply(plan).then(()=>render());render();});
  effectControls.setBusy(true);
  function publicState(){
    const key=app.section(),component=publicKinds[key]||'overview';
    const heat=app.heat?.state,pump=app.pump?.state,filter=app.filters?.state;
    return {component,tank:selectedTank,pump:pump?.index??0,pumpLesson:pump?.lesson??2,pumpSection:pump?.section??true,
      filter:filter?.index??(key==='strainer'?4:0),filterLesson:filter?.lesson??2,filterSection:filter?.section??true,
      lesson:heat?.lesson??2,xray:heat?.section??true};
  }
  const active=()=>{
    const s=publicState();
    if(s.component==='exchanger')return {kind:'heat',effect:app.heat,status:app.status('heat')};
    if(s.component==='pump')return {kind:'pump',effect:app.pump,status:app.status('pump')};
    if(s.component==='filters')return {kind:'filter',effect:app.filters,status:app.status('filter')};
    return null;
  };
  function pause(effect,kind){if(effect?.state.playing)bindings[kind].getElementById(kind+'-play').click();}
  function navigate(key,entry=null){
    categoryChanged=true;
    const current=active();if(current)pause(current.effect,current.kind);
    app.locate(key,entry,true);
    const next=active();if(next)pause(next.effect,next.kind);
    app.interactions?.select(null);
    const component=publicKinds[key]||'overview';
    history.replaceState(null,'','#'+routes[component]);render();
  }
  for(const link of document.querySelectorAll('[data-component]'))link.onclick=e=>{
    e.preventDefault();selectedTank=-1;navigate(internalKinds[link.dataset.component]);
    $('collection-toggle').setAttribute('aria-expanded','false');
  };
  $('collection-toggle').onclick=()=>{const b=$('collection-toggle');b.setAttribute('aria-expanded',String(b.getAttribute('aria-expanded')!=='true'));};
  $('breadcrumb-collection').onclick=e=>{e.preventDefault();$('collection-toggle').setAttribute('aria-expanded','true');};
  $('play').onclick=()=>{
    if(app.section()==='overview'){app.overview.toggle();render();return;}
    const current=active();if(!current||$('play').disabled)return;
    bindings[current.kind].getElementById(current.kind+'-play').click();render();
  };
  $('xray').onchange=e=>{
    const current=active();if(!current?.effect)return;
    const input=bindings[current.kind].getElementById(current.kind==='heat'?'thermal-section':current.kind+'-section');
    input.checked=e.target.checked;input.dispatchEvent(new Event('change'));render();
  };
  for(const b of document.querySelectorAll('[data-lesson],[data-pump-lesson],[data-filter-lesson]'))b.onclick=()=>{
    const current=active();if(!current?.effect)return;
    const value=b.dataset.lesson??b.dataset.pumpLesson??b.dataset.filterLesson;
    bindings[current.kind].lesson(Number(value)).click();render();
  };
  for(const b of document.querySelectorAll('[data-pump]'))b.onclick=()=>navigate('pumps',app.registry.byGroup.get(7+Number(b.dataset.pump)));
  for(const b of document.querySelectorAll('[data-filter]'))b.onclick=()=>navigate('filters',app.registry.byGroup.get(9+Number(b.dataset.filter)));
  for(const b of document.querySelectorAll('[data-filter-kind]'))b.onclick=()=>{
    const y=b.dataset.filterKind==='y';
    navigate(y?'strainer':'filters',app.registry.byGroup.get(y?13:9+(app.filters?.state.lastAngle||0)));
  };
  for(const b of document.querySelectorAll('[data-tank]'))b.onclick=()=>{
    selectedTank=Number(b.dataset.tank);navigate('tanks',selectedTank<0?null:app.registry.byGroup.get(16+selectedTank));
  };
  for(const b of document.querySelectorAll('[data-trace]'))b.onclick=()=>{
    if(!app.heat)return;const trace=app.heat.state.trace===b.dataset.trace?'off':b.dataset.trace;
    app.heat.setTrace(trace).then(()=>{revision='';render();}).catch(e=>{console.error('Pipe flow unavailable',e);$('stage-readout').textContent='Pipe flow unavailable · select again to retry';});render();
  };
  $('hot-in').oninput=e=>{
    const input=bindings.heat.getElementById('hot-in');input.value=e.target.value;input.dispatchEvent(new Event('input'));render();
  };
  $('reset').onclick=()=>{app.interactions.select(null);app.setView(defaults[publicState().component]);};
  addEventListener('hashchange',()=>{
    const map={'plate-heat-exchanger':'exchangers',pump:'pumps','expansion-tanks':'tanks',overview:'overview',filters:'filters',strainer:'strainer',tanks:'tanks',pumps:'pumps',exchangers:'exchangers'};
    const key=map[location.hash.slice(1)];if(key)navigate(key);
  });
  function render(){
    const s=publicState(),current=active(),view=componentView(s),effect=current?.effect,kind=current?.kind;
    const local=kind?bindings[kind]:null;
    const preparing=!!current&&(current.status==='loading'||local.getElementById(kind+'-loading').hidden===false);
    const status=current?.status||'not-requested';
    const p=app.heat?.field.thermal;
    const signature=[app.explosion?.version,app.overview.state.version,app.overview.busy,loaded,s.component,app.activeView(),s.tank,s.pump,s.pumpLesson,s.pumpSection,s.filter,s.filterLesson,s.filterSection,s.lesson,s.xray,
      status,preparing,app.heat?.state.trace,app.heat?.state.pipeReady,effect?.state.playing,effect?.running,effect?.active,p?.hotIn].join('|');
    if(signature===revision)return;revision=signature;
    document.title=view.name+' · CDU Anatomy';$('component-name').textContent=view.name;
    document.querySelector('h1').textContent=view.title;document.querySelector('main').id=view.id;
    document.querySelector('.skip-link').href='#'+view.id;
    document.querySelector('.section-toggle').hidden=s.component==='overview'||s.component==='tanks';
    $('section-label').textContent=view.section;$('xray').checked=view.checked;
    $('xray').disabled=!effect||preparing;
    for(const link of document.querySelectorAll('[data-component]')){
      if(link.dataset.component===s.component)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
    }
    const whole=s.component==='overview';
    $('overview-effects').hidden=!whole;$('explode').hidden=!whole;
    $('explode').disabled=!loaded;
    document.querySelector('.lesson-copy').hidden=whole;
    document.querySelector('.explanation').setAttribute('aria-labelledby',whole?'effects-title':'detail-title');
    const visible={'#pipe-controls':'exchanger','#exchanger-lessons':'exchanger','#exchanger-facts':'exchanger',
      '#pump-selector':'pump','#pump-lessons':'pump','#pump-facts':'pump','#filter-selector':'filters','#filter-lessons':'filters','#filter-facts':'filters',
      '#tank-selector':'tanks','#tank-facts':'tanks','.reference-link':'exchanger'};
    for(const [selector,component] of Object.entries(visible))document.querySelector(selector).hidden=s.component!==component;
    for(const selector of ['.temperature-control','.assumptions','.legend'])document.querySelector(selector).hidden=!whole&&s.component!=='exchanger';
    for(const button of document.querySelectorAll('[data-angle]')){
      button.hidden=!view.angles.includes(button.dataset.angle);
      button.setAttribute('aria-pressed',String(button.dataset.angle===app.activeView()));button.disabled=!loaded;
    }
    for(const button of document.querySelectorAll('[data-lesson],[data-pump-lesson],[data-filter-lesson],[data-pump],[data-filter],[data-filter-kind],[data-tank]')){
      const isTank=button.dataset.tank!==undefined;button.disabled=!loaded||(!isTank&&(!effect||preparing));
    }
    for(const button of document.querySelectorAll('[data-trace]')){
      button.disabled=!loaded||!app.heat||preparing;
      button.setAttribute('aria-pressed',String(button.dataset.trace===app.heat?.state.trace));
    }
    const lesson=lessonView(s);
    $('detail-title').textContent=lesson.title;$('detail-text').textContent=lesson.text;
    for(const [attribute,value] of [['lesson',s.lesson],['pump-lesson',s.pumpLesson],['pump',s.pump],['filter-lesson',s.filterLesson],['filter',s.filter],['tank',s.tank]]){
      for(const b of document.querySelectorAll('[data-'+attribute+']'))b.setAttribute('aria-pressed',String(Number(b.getAttribute('data-'+attribute))===value));
    }
    for(const b of document.querySelectorAll('[data-filter-kind]'))b.setAttribute('aria-pressed',String(b.dataset.filterKind===(s.filter===4?'y':'bank')));
    $('filter-members').hidden=s.filter===4;
    $('selected-pump-name').textContent='Pump '+(s.pump+1);
    $('selected-filter-name').textContent=s.filter===4?'Y-strainer':'Angle filter '+(s.filter+1);
    $('filter-circuit').textContent=s.filter===4?'Primary · Facility':'Secondary · IT';
    $('filter-inlet').textContent=s.filter===4?'Upper connection':'Axial connection';
    $('filter-outlet').textContent=s.filter===4?'Lower connection':'Upward branch';
    const tank=expansionTankSpecs[s.tank];$('tank-capacity').textContent=tank?.capacity??'2 / 13 / 5 gal';$('tank-location').textContent=tank?.location??'Side bays and filter bay';
    for(const id of ['cool-temperatures','hot-temperatures','heat-value','hot-in-value','thermal-status']){
      const text=bindings.heat.getElementById(id).textContent;if(text)$(id).textContent=text;
    }
    const play=local?.getElementById(kind+'-play');let playing=!!effect?.running;
    $('play').disabled=!loaded||!effect||!!play?.disabled||preparing;
    effectControls.setBusy(!loaded||app.overview.busy||!!app.explosion?.active);
    if(whole){
      const global=app.overview;playing=global.running;
      $('play').disabled=!loaded||global.busy||!global.plan.animated;
    }
    $('play').setAttribute('aria-pressed',String(playing));$('play-label').textContent=playing?'Pause':'Play';
    $('pause-icon').innerHTML=playing?'<path d="M7 5v10M13 5v10"/>':'<path d="M7 4l9 6-9 6z"/>';
    $('play').title=playing?'Pause animation (Space)':'Play animation (Space)';
    $('stage-readout').textContent=!loaded?'Loading':preparing?'Preparing animation…':status==='error'?'Animation unavailable':
      whole?(app.overview.busy?'Preparing effects…':app.overview.state.error?'Effects unavailable · change selection to retry':app.overview.plan.animated?(playing?'Playing':'Paused'):app.overview.plan.labels?'Tank labels only':'All effects off'):s.component==='tanks'?'Exterior review · paused':(s.component==='pump'?'Pump '+(s.pump+1):s.component==='filters'?(s.filter===4?'Y-strainer':'Angle filter '+(s.filter+1)):'Installed exchanger')+' · '+(playing?'flow running':effect?.active?'flow paused':'assembly intact');
    $('figure-description').textContent=view.description;
    document.querySelector('.page-footer p').textContent=view.footer;
    $('hot-in').disabled=!app.heat;
    $('reset').disabled=!loaded;
    stage.setAttribute('aria-label',view.aria);app.explosion?.paint(loaded,whole);
  }
  const stage=$('stage');
  return {
    bindings,render,defaults,
    ready(){loaded=true;revision='';render();},
    loaded(kind){
      const effect=kind==='heat'?app.heat:kind==='pump'?app.pump:app.filters;
      if(paused||reduced.matches||categoryChanged||kind==='pump')pause(effect,kind);
      revision='';render();
    },
    sectionChanged(){render();},
    selectedTank:()=>selectedTank,
    initialRoute(){
      const map={'plate-heat-exchanger':'exchangers',pump:'pumps','expansion-tanks':'tanks',overview:'overview',filters:'filters',strainer:'strainer',tanks:'tanks',pumps:'pumps',exchangers:'exchangers'};
      return map[location.hash.slice(1)]||'overview';
    }
  };
}
