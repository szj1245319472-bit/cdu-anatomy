// Bridge the published 15-group exploded assembly into the cached lightweight renderer.
// CAD solids retain their source identities; the baked tanks are registered exactly once.
export function createStageExplosion(app,{root,reduced,fit,capture,restoreView,mark,schedule,restoreEffects}){
  const byId=id=>document.getElementById(id);
  const keys=['small','large','reservoir'],homeGroups=new Map(root.children.map(n=>[n.userData.solidKey,{group:n.userData.groupId}]));
  let model=null,list=null,loadPromise=null,busy=false,active=false,closing=false,version=0,generation=0,
      home=null,wasPlaying=false,hoverKey=null,groupBySolid=null,groupByKey=null,refit=false,error='';
  const notify=()=>{version++;app.ui?.render();schedule();};
  const highlight=()=>{const key=hoverKey||model?.selected;app.drawing.highlight.select(key?groupByKey.get(key):0);schedule();};
  function ensure(){
    loadPromise??=import('../exploded-assembly.mjs').then(({createExplodedAssembly,createExplodeList})=>{
      const tanks=root.children.filter(n=>n.userData.reconstruction&&n.userData.groupId>=16&&n.userData.groupId<=18);
      if(tanks.length!==3)throw Error('Missing three installed expansion tanks');
      const originals=root.children.filter(n=>!tanks.includes(n));
      model=createExplodedAssembly(app.three,{children:originals},tanks.map(group=>({key:keys[group.userData.groupId-16],group})));
      groupBySolid=new Map();groupByKey=new Map();
      model.groups.forEach((g,i)=>{groupByKey.set(g.key,i+1);for(const {node} of g.nodes){
        const k=node.userData.solidKey;if(groupBySolid.has(k))throw Error('Duplicate exploded part');groupBySolid.set(k,{group:i+1,key:g.key});
      }});
      if(groupBySolid.size!==root.children.length||model.groups.length!==15||model.groups.some(g=>!g.nodes.length))throw Error('Incomplete exploded assembly map');
      list=createExplodeList(byId('exploded-details'),model,()=>{highlight();mark();});
      return model;
    }).catch(e=>{loadPromise=null;throw e;});
    return loadPromise;
  }
  function suspend(){
    app.overview.setVisible(false);
    for(const effect of [app.heat,app.pump,app.filters]){if(!effect)continue;effect.state.playing=false;effect.setVisible(false);}
    if(app.heat){app.heat.state.amount=0;app.heat.update(0);}
    app.pump?.update(0);app.filters?.update(0);
    app.drawing.useDynamics(null);
  }
  function setAmount(pct,close=false){
    if(!active)return;
    const p=Math.min(100,Math.max(0,Math.round(Number(pct)||0)));closing=close;
    model.setTarget(p/100,reduced.matches);refit=true;
    byId('explode-amount').value=p;byId('explode-value').textContent=p+'%';
    byId('explode-amount').setAttribute('aria-valuetext',p+' percent separated');notify();mark();
  }
  async function start(){
    if(active||busy||app.section()!=='overview')return;
    const stamp=++generation;busy=true;error='';notify();
    try{
      await ensure();
      if(stamp!==generation||app.section()!=='overview')return;
      busy=false;active=true;closing=false;home=capture();wasPlaying=app.overview.state.playing&&!reduced.matches;
      app.interactions.select(null);app.interactions.setMode(api);suspend();
      app.drawing.registerSolids(groupBySolid);list.clear();
      setAmount(100);
    }catch(e){if(generation===stamp){busy=false;error=String(e.message||e);notify();}}
  }
  function leave(restoreCamera=true,resume=true){
    ++generation;busy=false;
    if(!active){if(error){error='';}notify();return;}
    const stamp=generation,play=wasPlaying;active=false;closing=false;wasPlaying=false;hoverKey=null;refit=false;
    model.restore();root.updateMatrixWorld(true);list.clear();app.interactions.setMode(null);app.drawing.highlight.select(0);app.drawing.registerSolids(homeGroups);
    if(restoreCamera&&home)restoreView(home);
    if(resume&&app.section()==='overview'){
      restoreEffects();
      app.overview.settled.then(()=>{if(generation===stamp&&!active&&play&&!reduced.matches&&app.section()==='overview'&&app.overview.plan.animated&&!app.overview.state.playing&&!app.overview.state.error){app.overview.toggle();notify();}});
    }
    home=null;notify();mark();
  }
  const api={
    get active(){return active;},get busy(){return busy;},get moving(){return !!(active&&(model.moving||refit||closing));},get version(){return version;},get points(){return active?model.fitPoints():null;},
    start,leave,refit(){if(active){refit=true;mark();}},
    tick(dt){if(!active)return false;const moved=model.update(dt);if(moved||refit){root.updateMatrixWorld(true);fit(model.fitPoints());refit=false;}if(closing&&!model.moving)leave();return moved;},
    selectSolid(id){if(!active)return;const {key}=groupBySolid.get(id)||{};if(key)byId('explode-parts').querySelector('[data-group="'+key+'"]').click();else if(model.selected)byId('explode-clear').click();},
    hoverSolid(id){if(!active)return;const key=groupBySolid.get(id)?.key||null;if(hoverKey!==key){hoverKey=key;highlight();}},
    paint(loaded,whole){
      const btn=byId('explode');btn.hidden=!whole;btn.disabled=!loaded||busy;btn.title=active?'Reassemble the CDU':'Inspect the 15 assembly groups';
      btn.setAttribute('aria-pressed',String(active));byId('explode-label').textContent=active&&!closing?'Assemble':'Explode';
      byId('explode-controls').hidden=byId('exploded-details').hidden=!active;
      if(busy&&whole)byId('stage-readout').textContent='Preparing exploded view…';
      if(error&&whole)byId('stage-readout').textContent='Exploded view unavailable. Select Explode to retry.';
      if(!active)return;
      byId('overview-effects').hidden=true;document.querySelector('h1').textContent='CDU exploded view';
      byId('figure-description').textContent='The frame stays fixed while complete assemblies separate. Select a group to identify its parts. Separation distances illustrate the installation.';
      document.querySelector('.page-footer p').textContent='This view illustrates component relationships. The spacing and movement are for inspection and do not specify a maintenance sequence. The three tank exteriors are reconstructed.';
      byId('stage').setAttribute('aria-label','Exploded CDU with fifteen selectable assembly groups. Drag to rotate, scroll to zoom, or adjust Separation.');
      document.querySelector('.explanation').setAttribute('aria-labelledby','explode-title');
      for(const cls of ['.temperature-control','.assumptions','.legend'])document.querySelector(cls).hidden=true;
      byId('play').disabled=true;byId('play').setAttribute('aria-pressed','false');byId('play-label').textContent='Paused';byId('play').title='Assemble the CDU to resume fluid effects';
      byId('stage-readout').textContent=closing?'Reassembling':'15 assembly groups · '+byId('explode-value').textContent;
    },
    snapshot(){return {loaded:!!model,active,busy,closing,error,version,...(model?.snapshot()||{})};}
  };
  byId('explode').onclick=()=>{if(!active)void start();else setAmount(closing?100:0,!closing);};
  byId('explode-amount').oninput=e=>setAmount(e.target.value);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active){e.preventDefault();setAmount(0,true);}});
  reduced.addEventListener('change',()=>{if(active&&reduced.matches){model.setTarget(model.target,true);refit=true;notify();}});
  return api;
}
