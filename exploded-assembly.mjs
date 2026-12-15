import { routes } from './hydraulic-circuits.mjs';

const between = (id, a, b) => id >= a && id <= b;
const pipeIds = new Set(routes.flatMap(route => route.parts));
const specifications = [
  { key:'frame', name:'Frame and base', move:[0,0,0], start:0,
    text:'The chassis stays in place as the reference for every component.' },
  { key:'pipework', name:'Pipework', move:[0,1.30,.12], start:.03,
    text:'Headers, branches, hoses and their fittings lift together to reveal the exchanger connections.' },
  ...[396,398,400].map((id,i)=>({ key:'hx-'+id, name:'Heat exchanger '+(i+1),
    move:[[.40,.90,.36],[-.15,.90,.55],[-.70,.90,.72]][i], start:.16,
    text:'One complete plate pack separates with its mounting brackets. The supplied plate geometry stays intact.' })),
  { key:'filters', name:'Angle filter bank', move:[-.05,.15,-.88], start:.06,
    text:'The four angle filters, handles, clamps and shared manifolds move as one assembly.' },
  { key:'strainer', name:'Y-strainer and valves', move:[.95,.05,.45], start:.02,
    text:'The side strainer separates with its adjoining isolation and control valves.' },
  { key:'pump-1', name:'Pump 1', move:[0,0,.90], start:.08,
    text:'The rear pump slides out with its support rails and mating pipe ends.' },
  { key:'pump-2', name:'Pump 2', move:[-.15,0,-.80], start:.08,
    text:'The front pump slides out with its support rails and mating pipe ends.' },
  { key:'power', name:'Power enclosures', move:[1.05,.10,-.10], start:0,
    text:'The two high-voltage enclosures separate with their doors and mounting tabs.' },
  { key:'drives', name:'Variable frequency drives', move:[1.25,.02,-.10], start:0,
    text:'The two drives separate with their lower mounting brackets.' },
  { key:'controls', name:'Controls enclosure', move:[-1.10,-.03,-.25], start:0,
    text:'The controls enclosure moves with its door, hinge and mounting plate.' },
  { key:'small', name:'2 gal expansion tank', move:[1.50,.12,.45], start:0,
    text:'The upper vertical tank stays with its bottom tray. Its exterior is reconstructed from the reference.' },
  { key:'large', name:'13 gal expansion tank', move:[1.55,0,.50], start:0,
    text:'The lower vertical tank stays with its bottom tray. Its exterior is reconstructed from the reference.' },
  { key:'reservoir', name:'5 gal reservoir', move:[-.15,-.05,-1.10], start:.02,
    text:'The horizontal cylindrical reservoir separates with its mounting bands and support feet.' }
];

function groupFor(id) {
  if (between(id,9,52)) return 'power';
  if (id===195 || id===196 || between(id,574,580)) return 'drives';
  if (between(id,82,84) || between(id,664,666)) return 'controls';
  if (id===396 || id===632 || id===634) return 'hx-396';
  if (id===398 || id===633 || id===635) return 'hx-398';
  if (id===400 || id===630 || id===631) return 'hx-400';
  if (between(id,294,340)) return 'filters';
  if (between(id,436,443) || id===447) return 'strainer';
  if (between(id,424,428) || id===668 || id===274 || id===275 || id===446 || id===449) return 'pump-1';
  if (between(id,430,434) || id===667 || id===271 || id===272 || id===445 || id===448) return 'pump-2';
  if (pipeIds.has(id) || id===248) return 'pipework';
  return 'frame';
}

// Work on the original instances. No reparenting, mesh copies or decomposition
// of stored affine matrices, so returning to zero restores the exact assembly.
export function createExplodedAssembly(T, assembly, tanks) {
  const groups = specifications.map(spec => ({...spec, move:new T.Vector3(...spec.move), box:new T.Box3(), nodes:[]}));
  const byKey = new Map(groups.map(group=>[group.key,group]));
  const originals = [];
  function register(node, key) {
    if (node.matrixAutoUpdate) node.updateMatrix();
    node.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(node);
    const group = byKey.get(key);
    const entry = {node, matrix:node.matrix.clone(), auto:node.matrixAutoUpdate, box};
    group.box.union(box);
    group.nodes.push(entry);
    originals.push(entry);
  }
  for (const node of assembly.children) register(node, groupFor(Number(node.userData.sourceNode)));
  for (const tank of tanks) register(tank.group, tank.key);
  let amount=0, target=0, selected=null;
  const accent = new T.Color('#c6dfed'), tints = new Map();
  for (const group of groups) for (const {node} of group.nodes) node.traverse(mesh=>{
    const uniform = mesh.material?.uniforms?.uPartTint;
    if (uniform) tints.set(uniform,{home:uniform.value.clone(),key:group.key});
  });
  const share = (group, value) => T.MathUtils.smoothstep(value, group.start, 1);
  function place(value) {
    amount = value;
    for (const group of groups) {
      const step = share(group,amount);
      for (const {node,matrix,auto} of group.nodes) {
        node.matrixAutoUpdate = amount === 0 ? auto : false;
        node.matrix.copy(matrix);
        node.matrix.elements[12] += group.move.x*step;
        node.matrix.elements[13] += group.move.y*step;
        node.matrix.elements[14] += group.move.z*step;
        node.matrixWorldNeedsUpdate = true;
      }
    }
  }
  const points = originals.flatMap(()=>Array.from({length:8},()=>new T.Vector3()));
  return {
    groups,
    get amount() { return amount; },
    get target() { return target; },
    get moving() { return amount !== target; },
    get selected() { return selected; },
    setTarget(value, instant=false) {
      target = T.MathUtils.clamp(value,0,1);
      if (instant) place(target);
    },
    update(dt) {
      if (amount===target) return false;
      const next = amount+(target-amount)*(1-Math.exp(-dt/.115));
      place(Math.abs(next-target)<.0005 ? target : next);
      return true;
    },
    fitPoints(value=amount) {
      let index=0;
      for (const group of groups) {
        const step=share(group,value);
        for (const {box} of group.nodes) for (let i=0;i<8;i++) points[index++].set(
          i&1?box.max.x:box.min.x,
          i&2?box.max.y:box.min.y,
          i&4?box.max.z:box.min.z
        ).addScaledVector(group.move,step);
      }
      return points;
    },
    select(key) {
      selected = key===selected ? null : key;
      for (const [uniform,{home,key:owner}] of tints) {
        uniform.value.copy(home);
        if (owner===selected) uniform.value.multiply(accent);
      }
      return byKey.get(selected) ?? null;
    },
    restore() {
      target=0; place(0);
      selected=null;
      for (const [uniform,{home}] of tints) uniform.value.copy(home);
    },
    snapshot() {
      return {amount,target,selected,groups:groups.map(group=>({key:group.key,name:group.name,
        parts:group.nodes.length,offset:group.move.clone().multiplyScalar(share(group,amount)).toArray()})),
        totalParts:originals.length,homeRestored:amount===0 && originals.every(({node,matrix,auto})=>
          node.matrixAutoUpdate===auto && node.matrix.equals(matrix))};
    }
  };
}

export function createExplodeList(panel, model, onChange) {
  const list=panel.querySelector('#explode-parts'), detail=panel.querySelector('#explode-detail');
  const clear=panel.querySelector('#explode-clear'), buttons=[];
  const hint='Select a group to identify its parts. Drag the model to inspect the other side.';
  function select(key) {
    const selected=model.select(key);
    for (const button of buttons) button.setAttribute('aria-pressed',String(button.dataset.group===selected?.key));
    clear.disabled=!selected;
    detail.textContent=selected?.text??hint;
    onChange();
  }
  for (const [index,group] of model.groups.entries()) {
    const item=document.createElement('li'),button=document.createElement('button');
    button.type='button';button.dataset.group=group.key;
    button.setAttribute('aria-pressed','false');
    const number=document.createElement('span');number.textContent=String(index+1).padStart(2,'0');
    number.setAttribute('aria-hidden','true');
    button.append(number,group.name);button.addEventListener('click',()=>select(group.key));
    item.append(button);list.append(item);buttons.push(button);
  }
  detail.textContent=hint;clear.disabled=true;clear.onclick=()=>select(model.selected);
  return {clear(){select(null);}};
}
