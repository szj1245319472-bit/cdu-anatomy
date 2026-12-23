import * as T from 'three';

export const sections=[
  {key:'exchangers',name:'Plate heat exchangers',groups:[4,5,6],direction:[-4.6,1.95,3.2]},
  {key:'pumps',name:'Pumps',groups:[7,8],direction:[-4,1.8,-5.1]},
  {key:'filters',name:'Angle filters',groups:[9,10,11,12],direction:[0,1,-6]},
  {key:'strainer',name:'Y-strainer',groups:[13],direction:[1.6,1,8]},
  {key:'tanks',name:'Expansion tanks',groups:[16,17,18],direction:[6,1.55,-3.6]},
  {key:'controls',name:'Controls & power',groups:[1,2,3,14,15],direction:[6,1.4,-3.6]}
];
export function componentRegistry(root){
  const nodes=new Map(root.children.map(node=>[node.userData.solidKey,node]));
  const entries=root.userData.components.map(spec=>{
    const node=nodes.get(spec.anchorKey);
    if(!node||!spec.local.every(Number.isFinite))throw Error('Invalid component datum');
    const section=sections.find(section=>section.groups.includes(spec.group));
    const box=new T.Box3();
    for(const n of root.children)if(n.userData.groupId===spec.group){
      const b=n.userData.bounds;box.union(new T.Box3(new T.Vector3().fromArray(b),new T.Vector3().fromArray(b,3)));
    }
    return {...spec,node,section,box,local:new T.Vector3().fromArray(spec.local)};
  });
  for(const [i,e] of entries.filter(e=>e.name==='Power enclosure').entries())e.name='Power enclosure '+(i+1);
  const byGroup=new Map(entries.map(e=>[e.group,e]));
  const bySolid=new Map(root.children.filter(n=>n.userData.groupId).map(n=>[n.userData.solidKey,byGroup.get(n.userData.groupId)]));
  if(entries.length!==18||byGroup.size!==18||[...bySolid.values()].some(x=>!x))throw Error('Incomplete component registry');
  return {entries,byGroup,bySolid,anchor(entry){return entry.node.localToWorld(entry.local.clone());}};
}
