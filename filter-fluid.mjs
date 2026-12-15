import spines from './pipe-spines.json' with { type: 'json' };

// Illustrative filtration passages, bounded by the installed CAD. The basket
// topology follows the standard inside-to-outside straining arrangement:
// https://www.tecmara.com/fileadmin/tecmara/PDFs/Siebkorbfilter/Englisch/Y-Strainer.pdf
// These are animation coordinates, not a pressure-loss or CFD model.
export const maxFilterCylinders = 5;
export const filterBendSegments = 8;

// Recovered from the two installed 45-degree CAD elbows. Their outside radius
// is 51 mm; the adjoining internal seat measures 49 mm. Keep the water inset
// from that seat. In particular, neither elbow is a straight vertical bore.
export const yStrainerBore = Object.freeze({
  bendRadius: .124, inletTangentY: .0215, outletTangentY: .4104,
  radius: .0482, angle: Math.PI / 4, chamberStartInset: .006
});

export function filterBendPoint(T, bend, angle) {
  return new T.Vector3(bend.center.x-bend.radius*Math.cos(angle),
    bend.center.y+bend.sign*bend.radius*Math.sin(angle),bend.center.z);
}

function nearestSpine(T, id, target) {
  let nearest;
  for (const span of spines[id] ?? []) {
    const a=new T.Vector3(...span.slice(0,3)),b=new T.Vector3(...span.slice(5,8)),axis=b.clone().sub(a);
    const t=T.MathUtils.clamp(target.clone().sub(a).dot(axis)/axis.lengthSq(),0,1);
    const point=a.clone().lerp(b,t),gap=point.distanceToSquared(target);
    if(!nearest || gap<nearest.gap)nearest={point,gap,radius:T.MathUtils.lerp(span[3],span[8],t),phase:T.MathUtils.lerp(span[4],span[9],t)};
  }
  if(!nearest)throw new Error('Missing filter connection spine: '+id);
  return nearest;
}

function casingBore(T,filter) {
  const p=new T.Vector3(),n=new T.Vector3(),center=new T.Vector3(...filter.profile.center),axis=new T.Vector3(...filter.profile.axis);
  const inside=new Map(),outside=new Map();
  filter.node.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const position=mesh.geometry.attributes.position,normal=mesh.geometry.attributes.normal;
    for(let i=0;i<position.count;i++) {
      p.fromBufferAttribute(position,i).sub(center);
      const along=p.dot(axis);
      if(Math.abs(along)>.5*filter.profile.length)continue;
      p.addScaledVector(axis,-along);
      const radius=p.length();
      if(radius<filter.profile.radius+.002 || radius>filter.profile.radius+.035)continue;
      n.fromBufferAttribute(normal,i);
      const dot=p.dot(n)/radius,bin=Math.round(radius*1e5);
      const histogram=dot<-.8?inside:dot>.8?outside:null;
      if(histogram)histogram.set(bin,(histogram.get(bin)??0)+1);
    }
  });
  const peak=histogram=>[...histogram].sort((a,b)=>b[1]-a[1])[0]?.[0]/1e5;
  const inner=peak(inside),outer=peak(outside);
  const radius=Number.isFinite(inner)?inner-.0008:outer-.0035;
  if(!Number.isFinite(radius) || radius<=filter.profile.radius+.001)throw new Error('Cannot bound filter water inside the CAD housing');
  return {radius,method:Number.isFinite(inner)?'inside CAD wall':'inset from outside CAD wall'};
}

export function describeFilterFlow(T,assembly,filters) {
  const solids=new Map(assembly.children.map((node,index)=>[Number(node.userData.sourceNode),index+1]));
  const bores=new Map();
  return filters.map(filter=>{
    if(!bores.has(filter.kind))bores.set(filter.kind,casingBore(T,filter));
    const bore=bores.get(filter.kind),profile=filter.profile;
    const outletPart=filter.kind===0?328:436;
    const outlet=nearestSpine(T,outletPart,filter.point(filter.kind===0?[0,-.18,.202]:[0,.410,0]));
    const localOut=outlet.point.clone().applyMatrix4(filter.inverse);
    const inlet=filter.kind===0?nearestSpine(T,340,filter.point([0,0,-.325])):null;
    const localIn=inlet?.point.clone().applyMatrix4(filter.inverse);
    const inletRadius=filter.kind===0?Math.min(inlet.radius*.86,profile.radius*.98):yStrainerBore.radius;
    const outletRadius=filter.kind===0?Math.min(outlet.radius*.86,.033):Math.min(outlet.radius*.86,yStrainerBore.radius);
    const cylinders=[],bends=[];
    const add=(a,b,r)=>cylinders.push({a:new T.Vector3(...a),b:new T.Vector3(...b),radius:r});
    if(filter.kind===0) {
      const lo=profile.center[2]-profile.length*.5,hi=profile.center[2]+profile.length*.5;
      add([0,0,lo-.004],[0,0,hi+.002],bore.radius);
      add([0,0,localIn.z-.004],[0,0,lo+.025],inletRadius);
      add([0,-.015,.202],[0,localOut.y-.004,.202],outletRadius);
    } else {
      const axis=new T.Vector3(...profile.axis),center=new T.Vector3(...profile.center);
      const {bendRadius,inletTangentY,outletTangentY,angle,chamberStartInset}=yStrainerBore;
      for(const [y,sign] of [[inletTangentY,1],[outletTangentY,-1]]) {
        bends.push({center:new T.Vector3(bendRadius,y,0),radius:bendRadius,tubeRadius:inletRadius,sign,angle});
      }
      const mouth=center.clone().addScaledVector(axis,-profile.length*.5);
      const inletEnd=filterBendPoint(T,bends[0],angle),outletStart=filterBendPoint(T,bends[1],angle);
      // The lower elbow joins the side of the basket chamber on the measured
      // -45-degree branch, rather than cutting diagonally through its inlet.
      const returnAxis=new T.Vector3(-Math.SQRT1_2,Math.SQRT1_2,0);
      const returnEntry=center.clone().addScaledVector(axis,outletStart.clone().sub(center).dot(axis));
      add([0,-.19,0],[0,inletTangentY+.001,0],inletRadius);
      add(inletEnd.clone().addScaledVector(axis,-.001).toArray(),mouth.clone().addScaledVector(axis,chamberStartInset+.002).toArray(),inletRadius);
      // The large annular collection chamber starts behind the actual screen
      // seat. Starting a full-radius cylinder in front of it creates a blue
      // disk/wedge across the mouth of the filter.
      add(mouth.clone().addScaledVector(axis,chamberStartInset).toArray(),center.clone().addScaledVector(axis,profile.length*.5+.002).toArray(),bore.radius);
      add(returnEntry.toArray(),outletStart.clone().addScaledVector(returnAxis,.001).toArray(),outletRadius);
      add([0,outletTangentY-.001,0],[0,localOut.y+.004,0],outletRadius);
    }
    const box=new T.Box3();
    for(const cylinder of cylinders) {
      const axis=cylinder.b.clone().sub(cylinder.a).normalize();
      const radial=new T.Vector3(...axis.toArray().map(n=>cylinder.radius*Math.sqrt(Math.max(0,1-n*n))));
      box.expandByPoint(cylinder.a.clone().sub(radial));box.expandByPoint(cylinder.a.clone().add(radial));
      box.expandByPoint(cylinder.b.clone().sub(radial));box.expandByPoint(cylinder.b.clone().add(radial));
    }
    for(const bend of bends)for(let i=0;i<=filterBendSegments;i++) {
      const point=filterBendPoint(T,bend,bend.angle*i/filterBendSegments);
      box.expandByPoint(point.clone().addScalar(bend.tubeRadius));
      box.expandByPoint(point.clone().addScalar(-bend.tubeRadius));
    }
    const inputPhase=inlet?.phase??outlet.phase-.90;
    if(outlet.phase<=inputPhase)throw new Error('Filter stream must advance toward the outlet');
    const connectors=filter.kind===0?[[320,322,323,324][filter.index],[321,325,326,327][filter.index],332+filter.index,0]:[437,438,439,440];
    return {
      filter,cylinders,bends,box,bore,inlet,outlet,
      phases:new T.Vector2(inputPhase,outlet.phase),
      pipeSolids:new T.Vector2(filter.kind===0?solids.get(340):0,solids.get(outletPart)),
      connectorKeys:new T.Vector4(...connectors.map(id=>solids.get(id)??0)),
      screenKey:600+filter.index,
      inletRadius,outletRadius
    };
  });
}

export const filterFluidUniforms = `
uniform bool uFilterFluidEnabled;
uniform mat4 uFilterWorldToLocal;
uniform int uFilterKind,uFilterCylinderCount,uFilterScreenKey;
uniform vec4 uFilterCylinderA[${maxFilterCylinders}],uFilterCylinderB[${maxFilterCylinders}];
uniform vec4 uFilterBends[2];
uniform vec3 uFilterMin,uFilterMax,uFilterScreenCenter,uFilterScreenAxis;
uniform vec2 uFilterScreenSize,uFilterPhases,uFilterPipeSolids;
uniform vec4 uFilterConnectorKeys;
float filterPipeEnvelope(vec3 p,int solid);
`;

const bendStations=Array.from({length:filterBendSegments+1},(_,i)=>{
  const angle=yStrainerBore.angle*i/filterBendSegments;
  return `vec2(${Math.cos(angle).toFixed(12)},${Math.sin(angle).toFixed(12)})`;
}).join(',');

export const filterFluidFragment = `
struct FilterContact { float entry; float exit; vec3 normal; };
FilterContact filterMiss() { return FilterContact(1e6,-1e6,vec3(0.0)); }
FilterContact filterCylinder(vec3 origin,vec3 ray,vec3 a,vec3 b,float radius) {
  vec3 axis=b-a;
  float run=length(axis);
  axis/=run;
  vec3 q=origin-a;
  float along=dot(q,axis),rate=dot(ray,axis);
  vec3 side=q-axis*along,crosswise=ray-axis*rate;
  float aa=dot(crosswise,crosswise),bb=dot(side,crosswise),cc=dot(side,side)-radius*radius;
  vec2 interval=vec2(-1e5,1e5);
  if(aa<.0000001) { if(cc>0.0)return filterMiss(); }
  else {
    float discriminant=bb*bb-aa*cc;
    if(discriminant<=0.0)return filterMiss();
    float root=sqrt(discriminant);
    interval=vec2(-bb-root,-bb+root)/aa;
  }
  if(abs(rate)<.00001) { if(along<0.0 || along>run)return filterMiss(); }
  else {
    vec2 caps=(vec2(0.0,run)-along)/rate;
    interval=vec2(max(interval.x,min(caps.x,caps.y)),min(interval.y,max(caps.x,caps.y)));
  }
  if(interval.y<=max(0.0,interval.x))return filterMiss();
  vec3 point=origin+ray*interval.x-a;
  float axial=dot(point,axis);
  vec3 normal=axial<.00005?-axis:axial>run-.00005?axis:normalize(point-axis*axial);
  return FilterContact(interval.x,interval.y,normal);
}

bool filterHalfSpace(inout vec2 interval,float distance,float rate) {
  if(abs(rate)<.000001)return distance>=0.0;
  float crossing=-distance/rate;
  if(rate>0.0)interval.x=max(interval.x,crossing);
  else interval.y=min(interval.y,crossing);
  return interval.y>max(0.0,interval.x);
}

FilterContact filterBend(vec3 origin,vec3 ray,vec4 bend,float side) {
  // Eight overlapping analytic spans follow the CAD's circular centerline.
  // The 0.15 mm chord error is below the bore inset. No extra CAD meshes,
  // particles or per-frame geometry rebuilds are involved. Cull each elbow
  // before testing its short spans; most pixels never enter this loop.
  const vec2 stations[${filterBendSegments+1}]=vec2[${filterBendSegments+1}](${bendStations});
  vec3 q=vec3(bend.x-origin.x,side*(origin.y-bend.y),origin.z);
  vec3 direction=vec3(-ray.x,side*ray.y,ray.z);
  float radius=bend.z,tube=bend.w;
  vec3 low=vec3(radius*.70710678-tube,0.0,-tube);
  vec3 high=vec3(radius+tube,radius*.70710678+tube,tube);
  vec3 safe=mix(vec3(-1.0),vec3(1.0),step(vec3(0.0),direction))*max(abs(direction),vec3(.000001));
  vec3 a=(low-q)/safe,b=(high-q)/safe;
  vec3 near=min(a,b),far=max(a,b);
  vec2 limit=vec2(max(near.x,max(near.y,near.z)),min(far.x,min(far.y,far.z)));
  if(limit.y<=max(0.0,limit.x))return filterMiss();
  if(!filterHalfSpace(limit,q.y,direction.y))return filterMiss();
  if(!filterHalfSpace(limit,(q.x-q.y)*.70710678,(direction.x-direction.y)*.70710678))return filterMiss();
  FilterContact hit=filterMiss();
  float overlap=tube*${Math.tan(yStrainerBore.angle/filterBendSegments*.5).toFixed(12)}+.00002;
  for(int i=0;i<${filterBendSegments};i++) {
    vec3 start=vec3(stations[i]*radius,0.0),finish=vec3(stations[i+1]*radius,0.0);
    vec3 tangent=normalize(finish-start);
    FilterContact span=filterCylinder(q,direction,start-tangent*overlap,finish+tangent*overlap,tube);
    span.entry=max(span.entry,limit.x);span.exit=min(span.exit,limit.y);
    if(span.exit>max(0.0,span.entry)) {
      hit.entry=min(hit.entry,span.entry);hit.exit=max(hit.exit,span.exit);
    }
  }
  if(hit.exit<=max(0.0,hit.entry))return filterMiss();
  vec3 surface=q+direction*hit.entry;
  float angle=clamp(atan(surface.y,surface.x),0.0,${yStrainerBore.angle.toFixed(12)});
  vec3 normal=normalize(surface-vec3(cos(angle)*radius,sin(angle)*radius,0.0));
  hit.normal=vec3(-normal.x,side*normal.y,normal.z);
  return hit;
}

FilterContact filterContact(vec3 origin,vec3 ray) {
  FilterContact spans[${maxFilterCylinders+2}];
  FilterContact hit=filterMiss();
  for(int i=0;i<${maxFilterCylinders};i++) {
    if(i<uFilterCylinderCount)spans[i]=filterCylinder(origin,ray,uFilterCylinderA[i].xyz,uFilterCylinderB[i].xyz,uFilterCylinderA[i].w);
    else spans[i]=filterMiss();
  }
  spans[${maxFilterCylinders}]=filterMiss();spans[${maxFilterCylinders+1}]=filterMiss();
  if(uFilterKind==1) {
    spans[${maxFilterCylinders}]=filterBend(origin,ray,uFilterBends[0],1.0);
    spans[${maxFilterCylinders+1}]=filterBend(origin,ray,uFilterBends[1],-1.0);
  }
  for(int i=0;i<${maxFilterCylinders+2};i++) {
    if(spans[i].exit>0.0 && spans[i].entry<hit.entry)hit=spans[i];
  }
  // Merge overlapping intervals so the moving liquid has no seams at ports.
  for(int pass=0;pass<2;pass++)for(int i=0;i<${maxFilterCylinders+2};i++) {
    if(spans[i].entry<=hit.exit+.0001 && spans[i].exit>=hit.entry-.0001)hit.exit=max(hit.exit,spans[i].exit);
  }
  return hit;
}

vec2 filterWaterGrain(vec3 p) {
  vec3 q=p-uFilterScreenCenter;
  float axial=dot(q,uFilterScreenAxis);
  vec3 radial=q-uFilterScreenAxis*axial;
  float radius=length(radial),screen=uFilterScreenSize.x;
  float along=clamp(axial/uFilterScreenSize.y+.5,0.0,1.0);
  float core=.15+.31*along;
  float through=.45+.17*clamp((radius/screen-.75)/.30,0.0,1.0);
  float collection=uFilterKind==0
    ? .63+.21*(1.0-clamp(abs(p.z-.202)/uFilterScreenSize.y,0.0,1.0))
    : .63+.21*(1.0-along);
  float progress=mix(core,through,smoothstep(.65,.98,radius/screen));
  progress=mix(progress,collection,smoothstep(.99,1.10,radius/screen));
  if(uFilterKind==0) {
    float entry=uFilterCylinderA[1].z;
    float mouth=uFilterScreenCenter.z-uFilterScreenSize.y*.5;
    if(p.z<mouth+.012)progress=.15*clamp((p.z-entry)/(mouth-entry),0.0,1.0);
    if(p.y<-.045 && abs(p.z-.202)<.04)progress=.84+.16*clamp((-.045-p.y)/(-uFilterCylinderB[2].y-.045),0.0,1.0);
  } else {
    if(axial<-uFilterScreenSize.y*.5+.006 && p.y<.17) {
      vec4 bend=uFilterBends[0];
      float angle=clamp(atan(p.y-bend.y,bend.x-p.x),0.0,${yStrainerBore.angle.toFixed(12)});
      vec3 bendEnd=vec3(bend.x-bend.z*.70710678,bend.y+bend.z*.70710678,0.0);
      float straight=bend.y+.19,arc=bend.z*${yStrainerBore.angle.toFixed(12)};
      float neck=dot(uFilterScreenCenter-uFilterScreenAxis*uFilterScreenSize.y*.5-bendEnd,uFilterScreenAxis);
      float travelled=p.y<bend.y?p.y+.19:straight+bend.z*angle+max(0.0,dot(p-bendEnd,uFilterScreenAxis));
      progress=.15*clamp(travelled/(straight+arc+neck),0.0,1.0);
    }
    if(p.y>.28 && p.x<.075)progress=.84+.16*clamp((p.y-.28)/(uFilterCylinderB[4].y-.28),0.0,1.0);
  }
  float crosswise=uFilterKind==0?atan(radial.y,radial.x)/3.14159265:atan(radial.z,dot(radial,vec3(-.70710678,.70710678,0.0)))/3.14159265;
  float detail=smoothstep(1.5,4.5,screen/uPixelWorld);
  return waterDetail(mix(uFilterPhases.x,uFilterPhases.y,progress),crosswise,uFilterKind==0?.74:0.0,detail);
}

vec4 filterWaterInk(vec3 origin,vec3 ray,FilterContact hit,float end,float opacity) {
  float start=max(.0002,hit.entry),finish=min(hit.exit,end),chord=finish-start;
  if(chord<.0004)return vec4(0.0);
  vec3 surface=origin+ray*start;
  vec3 normal=hit.entry<0.0?-ray:hit.normal;
  vec3 optical=refract(ray,normal,1.0/1.333);
  vec3 samplePoint=surface+optical*min(.012,chord*.35);
  vec2 waves=filterWaterGrain(samplePoint);
  waves.y=waves.y*1.6+.055*pow(clamp(1.0-abs(dot(normal,normalize(ray))),0.0,1.0),2.0);
  float wall=(1.0-smoothstep(.002,.018,chord))*.35;
  vec3 colour=shadeWater(0.0,uFilterKind==0?1.0:0.0,chord,wall,waves);
  float coverage=smoothstep(.0004,max(.0018,uPixelWorld*1.25),chord);
  return premul(colour,coverage*opacity);
}

vec4 filterWaterAt(float depth,vec3 direction,int solid) {
  vec3 worldOrigin=worldAt(0.0);
  vec3 origin=(uFilterWorldToLocal*vec4(worldOrigin,1.0)).xyz;
  vec3 ray=(uFilterWorldToLocal*vec4(direction,0.0)).xyz;
  vec3 safe=mix(vec3(-1.0),vec3(1.0),step(vec3(0.0),ray))*max(abs(ray),vec3(.00001));
  vec3 low=(uFilterMin-origin)/safe,high=(uFilterMax-origin)/safe;
  vec3 entry=min(low,high),exit=max(low,high);
  float shift=max(0.0,max(entry.x,max(entry.y,entry.z)));
  float opaque=dot(worldAt(depth)-worldOrigin,direction)-.00025;
  float end=min(opaque,min(exit.x,min(exit.y,exit.z)))-shift;
  if(end<=0.0)return vec4(0.0);
  // Shift to the local bounding box before intersecting the small bores.
  // This keeps quadratic precision stable even when the camera is metres away.
  origin+=ray*shift;
  FilterContact hit=filterContact(origin,ray);
  if(hit.exit<0.0)return vec4(0.0);
  return filterWaterInk(origin,ray,hit,end,solid==uFilterScreenKey?.32:.88);
}

float filterPipeEnvelope(vec3 p,int solid) {
  if(solid!=int(uFilterPipeSolids.x) && solid!=int(uFilterPipeSolids.y))return 0.0;
  // The bank shares these two complete manifolds. Let their actual CAD ends
  // delimit the liquid instead of fading an arbitrary patch mid-pipe.
  return 1.0;
}

vec4 filterConnectorWaterAt(float depth,vec3 direction,int solid) {
  bool connector=any(lessThan(abs(vec4(float(solid))-uFilterConnectorKeys),vec4(.1)));
  // The overview exposes shared manifolds through its independent pipe
  // controls. Only the individual lesson opens these walls automatically.
  if (!uPartPass) connector=connector || solid==int(uFilterPipeSolids.x) || solid==int(uFilterPipeSolids.y);
  if(!connector || solid<=0)return vec4(0.0);
  vec3 origin=(uFilterWorldToLocal*vec4(worldAt(depth),1.0)).xyz;
  vec3 ray=(uFilterWorldToLocal*vec4(direction,0.0)).xyz;
  FilterContact hit=filterContact(origin,ray);
  // Peek through thin pipe walls only. A valve lever or bonnet in front of
  // the bore is an opaque mechanical part, not a window into the water.
  if(hit.entry>.012 || hit.exit<.001)return vec4(0.0);
  float pipe=(solid==int(uFilterPipeSolids.x) || solid==int(uFilterPipeSolids.y))?filterPipeEnvelope(origin,solid):1.0;
  return filterWaterInk(origin,ray,hit,.15,.92*pipe);
}
`;
