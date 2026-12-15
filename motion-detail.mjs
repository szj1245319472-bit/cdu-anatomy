// Use a smaller index buffer only while the camera or the assembly moves.
// The original positions, normals, transforms, material and solid IDs stay shared.
export function motionDetail(T,assembly,simplifier,software=false){
  const pending=new Map(),pairs=[];
  assembly.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.geometry.index||mesh.geometry.index.count<(software?300:4000))return;
    const full=mesh.geometry;
    if(!pending.has(full))pending.set(full,[]);
    pending.get(full).push(mesh);
  });
  const jobs=[...pending].sort(([a],[b])=>a.index.count-b.index.count);
  let moving=false,revision=0;
  function prepare(){
    if(!jobs.length)return;
    const [full,meshes]=jobs.pop();
    const indices=full.index.array,p=full.attributes.position.array;
    const scale=simplifier.getScale(p,3);
    if(scale<=0)return;
    const [short]=simplifier.simplify(indices,p,3,
      3*Math.floor(indices.length/(software?180:36)),(software?.003:.00065)/scale,
      software?['Permissive']:[]);
    if(!short.length||short.length>=indices.length*.9)return;
    const draft=new T.BufferGeometry();
    draft.setAttribute('position',full.attributes.position);
    draft.setAttribute('normal',full.attributes.normal);
    draft.setIndex(new T.BufferAttribute(short,1));
    draft.boundingBox=full.boundingBox;
    draft.boundingSphere=full.boundingSphere;
    for(const mesh of meshes)pairs.push({mesh,full,draft});
    revision++;
  }
  function schedule(){
    if(!jobs.length)return;
    const work=()=>{
      if(!moving){
        const stop=performance.now()+5;
        do{prepare();}while(jobs.length&&performance.now()<stop);
      }
      schedule();
    };
    if(window.requestIdleCallback)window.requestIdleCallback(work,{timeout:150});
    else setTimeout(work,32);
  }
  return {
    get revision(){return revision;},
    schedule,
    prepareAll(){while(jobs.length)prepare();},
    setMoving(next){
      if(moving===next)return false;
      moving=next;
      for(const pair of pairs)pair.mesh.geometry=next?pair.draft:pair.full;
      return pairs.length>0;
    }
  };
}
