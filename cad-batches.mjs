// Keep the original scene as the assembly record. This parallel drawing
// merges parts that share a cutaway and a rigid explosion displacement.
export function createCadBatches(T,assembly,groups) {
  const buckets=new Map(),root=new T.Group(),drawings=[];
  const cuts=new Set([396,398,400,428,434,316,317,318,319,441]);
  const owners=new Map(groups.flatMap(group=>group.nodes.map(({node})=>[node,group])));
  assembly.updateMatrixWorld(true);
  for(const node of assembly.children){
    const group=owners.get(node),id=Number(node.userData.sourceNode);
    const key=group.key+'/'+(cuts.has(id)?id:0);
    if(!buckets.has(key))buckets.set(key,{group,parts:[]});
    node.traverse(mesh=>{
      if(mesh.isMesh)buckets.get(key).parts.push({mesh,home:mesh.geometry,world:mesh.matrixWorld.clone()});
    });
  }
  for(const {group,parts} of buckets.values()){
    const count=parts.reduce((n,p)=>n+p.home.attributes.position.count,0);
    const positions=new Float32Array(count*3),normals=new Float32Array(count*3),keys=new Uint8Array(count*2);
    const triangles=[],edges=[],normalMatrix=new T.Matrix3(),p=new T.Vector3(),n=new T.Vector3();
    let offset=0;
    for(const part of parts){
      const {mesh,home,world}=part,pos=home.attributes.position,norm=home.attributes.normal;
      part.offset=offset;
      part.flip=world.determinant()<0;
      normalMatrix.getNormalMatrix(world);
      const key=mesh.material.uniforms.uSolidKey.value;
      for(let i=0;i<pos.count;i++){
        p.fromBufferAttribute(pos,i).applyMatrix4(world).toArray(positions,(offset+i)*3);
        n.fromBufferAttribute(norm,i).applyNormalMatrix(normalMatrix).toArray(normals,(offset+i)*3);
        keys[(offset+i)*2]=Math.round(key.x*255);keys[(offset+i)*2+1]=Math.round(key.y*255);
      }
      const source=home.index.array;
      for(let i=0;i<source.length;i+=3)triangles.push(offset+source[i],
        offset+source[i+(part.flip?2:1)],offset+source[i+(part.flip?1:2)]);
      const lines=mesh.children.find(child=>child.isLineSegments);
      part.lines=lines;
      const lineIndex=lines.geometry.index;
      if(lineIndex){for(const index of lineIndex.array)edges.push(offset+index);}
      else{
        // Procedural tanks keep their own line mesh and are outside this batch.
        throw new Error('Source CAD crease indices missing');
      }
      offset+=pos.count;
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(positions,3));
    geometry.setAttribute('normal',new T.BufferAttribute(normals,3));
    geometry.setAttribute('aSolidKey',new T.BufferAttribute(keys,2,true));
    geometry.setIndex(triangles);geometry.computeBoundingBox();geometry.computeBoundingSphere();
    const lineGeometry=new T.BufferGeometry();
    lineGeometry.setAttribute('position',geometry.attributes.position);lineGeometry.setIndex(edges);
    lineGeometry.boundingBox=geometry.boundingBox;lineGeometry.boundingSphere=geometry.boundingSphere;
    const material=parts[0].mesh.material.clone();
    material.uniforms={...parts[0].mesh.material.uniforms};
    material.defines={CAD_BATCH:1};
    const body=new T.Mesh(geometry,material),line=new T.LineSegments(lineGeometry,parts[0].lines.material);
    const carrier=new T.Group();carrier.add(body,line);root.add(carrier);
    const reference=group.nodes[0].node;
    reference.updateWorldMatrix(true,false);
    drawings.push({carrier,body,line,parts,full:geometry.index,reference,
      home:new T.Vector3().setFromMatrixPosition(reference.matrixWorld)});
  }
  assembly.visible=false;
  let motion=false,revision=-1;
  return {
    root,drawings,
    setMoving(next,version=0){
      if(next===motion)return;
      motion=next;
      for(const drawing of drawings){
        const {body,line,parts,full}=drawing;
        line.visible=!next;
        if(next&&version!==revision){
          const indices=new Uint32Array(parts.reduce((n,p)=>n+p.mesh.geometry.index.count,0));
          let at=0;
          for(const part of parts){
            const source=part.mesh.geometry.index.array,base=part.offset;
            for(let i=0;i<source.length;i+=3){
              indices[at++]=base+source[i];
              indices[at++]=base+source[i+(part.flip?2:1)];
              indices[at++]=base+source[i+(part.flip?1:2)];
            }
          }
          drawing.draft=new T.BufferAttribute(indices,1);
        }
        body.geometry.setIndex(next?drawing.draft:full);
      }
      revision=version;
    },
    sync(){
      for(const d of drawings){
        d.reference.updateWorldMatrix(true,false);
        d.carrier.position.setFromMatrixPosition(d.reference.matrixWorld).sub(d.home);
      }
    }
  };
}
