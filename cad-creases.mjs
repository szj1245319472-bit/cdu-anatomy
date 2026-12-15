// Match EdgesGeometry's four-decimal weld and directed edge rule without
// allocating coordinate strings, Vector3s and objects for millions of edges.
export function cadCreases(T,geometry,angle=35) {
  const position=geometry.attributes.position, index=geometry.index?.array;
  const count=index?.length??position.count;
  const capacity=n=>2**Math.ceil(Math.log2(Math.max(8,n*1.5)));
  const weld=new Uint32Array(position.count), points=new Int32Array(3*position.count);
  const slots=new Uint32Array(capacity(position.count)), mask=slots.length-1;
  for(let i=0;i<position.count;i++){
    const x=Math.round(position.getX(i)*1e4),y=Math.round(position.getY(i)*1e4),z=Math.round(position.getZ(i)*1e4);
    let p=(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791))&mask;
    while(slots[p]){
      const k=3*(slots[p]-1);
      if(points[k]===x&&points[k+1]===y&&points[k+2]===z)break;
      p=(p+1)&mask;
    }
    if(!slots[p]){
      slots[p]=i+1;points[i*3]=x;points[i*3+1]=y;points[i*3+2]=z;
    }
    weld[i]=slots[p];
  }
  const table=new Uint32Array(capacity(count)), edgeMask=table.length-1;
  const matched=new Uint8Array(count), normals=new Float64Array(count);
  const threshold=Math.cos(angle*Math.PI/180), lines=[];
  const triangle=new T.Triangle(),normal=new T.Vector3();
  const vertex=i=>index?index[i]:i;
  const next=i=>i%3===2?i-2:i+1;
  function find(a,b){
    let p=(Math.imul(a,73856093)^Math.imul(b,19349663))&edgeMask;
    while(table[p]){
      const e=table[p]-1;
      if(weld[vertex(e)]===a&&weld[vertex(next(e))]===b)break;
      p=(p+1)&edgeMask;
    }
    return p;
  }
  for(let i=0;i<count;i+=3){
    const a=vertex(i),b=vertex(i+1),c=vertex(i+2);
    if(weld[a]===weld[b]||weld[b]===weld[c]||weld[c]===weld[a])continue;
    triangle.a.fromBufferAttribute(position,a);triangle.b.fromBufferAttribute(position,b);triangle.c.fromBufferAttribute(position,c);
    triangle.getNormal(normal).toArray(normals,i);
    for(let e=i;e<i+3;e++){
      const v=vertex(e),w=vertex(next(e)),u=weld[v],t=weld[w];
      const reverse=table[find(t,u)]-1;
      if(reverse>=0&&!matched[reverse]){
        const k=reverse-reverse%3;
        if(normal.x*normals[k]+normal.y*normals[k+1]+normal.z*normals[k+2]<=threshold)lines.push(v,w);
        matched[reverse]=1;
      }else{
        const p=find(u,t);
        if(!table[p])table[p]=e+1;
      }
    }
  }
  for(const slot of table)if(slot&&!matched[slot-1])lines.push(vertex(slot-1),vertex(next(slot-1)));
  const result=new T.BufferGeometry();
  result.setAttribute('position',position);
  result.setIndex(lines);
  return result;
}
