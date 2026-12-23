import{a as W}from"./module-CJPA6D4R.js";var y=5,F=8,w=Object.freeze({bendRadius:.124,inletTangentY:.0215,outletTangentY:.4104,radius:.0482,angle:Math.PI/4,chamberStartInset:.006});function V(e,r,n){return new e.Vector3(r.center.x-r.radius*Math.cos(n),r.center.y+r.sign*r.radius*Math.sin(n),r.center.z)}function E(e,r,n){let c;for(let d of W[r]??[]){let t=new e.Vector3(...d.slice(0,3)),p=new e.Vector3(...d.slice(5,8)),a=p.clone().sub(t),x=e.MathUtils.clamp(n.clone().sub(t).dot(a)/a.lengthSq(),0,1),o=t.clone().lerp(p,x),S=o.distanceToSquared(n);(!c||S<c.gap)&&(c={point:o,gap:S,radius:e.MathUtils.lerp(d[3],d[8],x),phase:e.MathUtils.lerp(d[4],d[9],x)})}if(!c)throw new Error("Missing filter connection spine: "+r);return c}function N(e,r){let n=new e.Vector3,c=new e.Vector3,d=new e.Vector3(...r.profile.center),t=new e.Vector3(...r.profile.axis),p=new Map,a=new Map;r.node.traverse(C=>{if(!C.isMesh)return;let f=C.geometry.attributes.position,m=C.geometry.attributes.normal;for(let g=0;g<f.count;g++){n.fromBufferAttribute(f,g).sub(d);let b=n.dot(t);if(Math.abs(b)>.5*r.profile.length)continue;n.addScaledVector(t,-b);let l=n.length();if(l<r.profile.radius+.002||l>r.profile.radius+.035)continue;c.fromBufferAttribute(m,g);let h=n.dot(c)/l,M=Math.round(l*1e5),z=h<-.8?p:h>.8?a:null;z&&z.set(M,(z.get(M)??0)+1)}});let x=C=>[...C].sort((f,m)=>m[1]-f[1])[0]?.[0]/1e5,o=x(p),S=x(a),v=Number.isFinite(o)?o-8e-4:S-.0035;if(!Number.isFinite(v)||v<=r.profile.radius+.001)throw new Error("Cannot bound filter water inside the CAD housing");return{radius:v,method:Number.isFinite(o)?"inside CAD wall":"inset from outside CAD wall"}}function j(e,r,n){let c=new Map(r.children.map((t,p)=>[Number(t.userData.sourceNode),p+1])),d=new Map;return n.map(t=>{d.has(t.kind)||d.set(t.kind,N(e,t));let p=d.get(t.kind),a=t.profile,x=t.kind===0?328:436,o=E(e,x,t.point(t.kind===0?[0,-.18,.202]:[0,.41,0])),S=o.point.clone().applyMatrix4(t.inverse),v=t.kind===0?E(e,340,t.point([0,0,-.325])):null,C=v?.point.clone().applyMatrix4(t.inverse),f=t.kind===0?Math.min(v.radius*.86,a.radius*.98):w.radius,m=t.kind===0?Math.min(o.radius*.86,.033):Math.min(o.radius*.86,w.radius),g=[],b=[],l=(i,s,u)=>g.push({a:new e.Vector3(...i),b:new e.Vector3(...s),radius:u});if(t.kind===0){let i=a.center[2]-a.length*.5,s=a.center[2]+a.length*.5;l([0,0,i-.004],[0,0,s+.002],p.radius),l([0,0,C.z-.004],[0,0,i+.025],f),l([0,-.015,.202],[0,S.y-.004,.202],m)}else{let i=new e.Vector3(...a.axis),s=new e.Vector3(...a.center),{bendRadius:u,inletTangentY:A,outletTangentY:q,angle:P,chamberStartInset:B}=w;for(let[I,L]of[[A,1],[q,-1]])b.push({center:new e.Vector3(u,I,0),radius:u,tubeRadius:f,sign:L,angle:P});let k=s.clone().addScaledVector(i,-a.length*.5),K=V(e,b[0],P),$=V(e,b[1],P),R=new e.Vector3(-Math.SQRT1_2,Math.SQRT1_2,0),D=s.clone().addScaledVector(i,$.clone().sub(s).dot(i));l([0,-.19,0],[0,A+.001,0],f),l(K.clone().addScaledVector(i,-.001).toArray(),k.clone().addScaledVector(i,B+.002).toArray(),f),l(k.clone().addScaledVector(i,B).toArray(),s.clone().addScaledVector(i,a.length*.5+.002).toArray(),p.radius),l(D.toArray(),$.clone().addScaledVector(R,.001).toArray(),m),l([0,q-.001,0],[0,S.y+.004,0],m)}let h=new e.Box3;for(let i of g){let s=i.b.clone().sub(i.a).normalize(),u=new e.Vector3(...s.toArray().map(A=>i.radius*Math.sqrt(Math.max(0,1-A*A))));h.expandByPoint(i.a.clone().sub(u)),h.expandByPoint(i.a.clone().add(u)),h.expandByPoint(i.b.clone().sub(u)),h.expandByPoint(i.b.clone().add(u))}for(let i of b)for(let s=0;s<=F;s++){let u=V(e,i,i.angle*s/F);h.expandByPoint(u.clone().addScalar(i.tubeRadius)),h.expandByPoint(u.clone().addScalar(-i.tubeRadius))}let M=v?.phase??o.phase-.9;if(o.phase<=M)throw new Error("Filter stream must advance toward the outlet");let z=t.kind===0?[[320,322,323,324][t.index],[321,325,326,327][t.index],332+t.index,0]:[437,438,439,440];return{filter:t,cylinders:g,bends:b,box:h,bore:p,inlet:v,outlet:o,phases:new e.Vector2(M,o.phase),pipeSolids:new e.Vector2(t.kind===0?c.get(340):0,c.get(x)),connectorKeys:new e.Vector4(...z.map(i=>c.get(i)??0)),screenKey:600+t.index,inletRadius:f,outletRadius:m}})}var H=`
uniform bool uFilterFluidEnabled;
uniform mat4 uFilterWorldToLocal;
uniform int uFilterKind,uFilterCylinderCount,uFilterScreenKey;
uniform vec4 uFilterCylinderA[${y}],uFilterCylinderB[${y}];
uniform vec4 uFilterBends[2];
uniform vec3 uFilterMin,uFilterMax,uFilterScreenCenter,uFilterScreenAxis;
uniform vec2 uFilterScreenSize,uFilterPhases,uFilterPipeSolids;
uniform vec4 uFilterConnectorKeys;
float filterPipeEnvelope(vec3 p,int solid);
`,O=Array.from({length:F+1},(e,r)=>{let n=w.angle*r/F;return`vec2(${Math.cos(n).toFixed(12)},${Math.sin(n).toFixed(12)})`}).join(","),_=`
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
  const vec2 stations[${F+1}]=vec2[${F+1}](${O});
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
  float overlap=tube*${Math.tan(w.angle/F*.5).toFixed(12)}+.00002;
  for(int i=0;i<${F};i++) {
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
  float angle=clamp(atan(surface.y,surface.x),0.0,${w.angle.toFixed(12)});
  vec3 normal=normalize(surface-vec3(cos(angle)*radius,sin(angle)*radius,0.0));
  hit.normal=vec3(-normal.x,side*normal.y,normal.z);
  return hit;
}

FilterContact filterContact(vec3 origin,vec3 ray) {
  FilterContact spans[${y+2}];
  FilterContact hit=filterMiss();
  for(int i=0;i<${y};i++) {
    if(i<uFilterCylinderCount)spans[i]=filterCylinder(origin,ray,uFilterCylinderA[i].xyz,uFilterCylinderB[i].xyz,uFilterCylinderA[i].w);
    else spans[i]=filterMiss();
  }
  spans[${y}]=filterMiss();spans[${y+1}]=filterMiss();
  if(uFilterKind==1) {
    spans[${y}]=filterBend(origin,ray,uFilterBends[0],1.0);
    spans[${y+1}]=filterBend(origin,ray,uFilterBends[1],-1.0);
  }
  for(int i=0;i<${y+2};i++) {
    if(spans[i].exit>0.0 && spans[i].entry<hit.entry)hit=spans[i];
  }
  // Merge overlapping intervals so the moving liquid has no seams at ports.
  for(int pass=0;pass<2;pass++)for(int i=0;i<${y+2};i++) {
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
      float angle=clamp(atan(p.y-bend.y,bend.x-p.x),0.0,${w.angle.toFixed(12)});
      vec3 bendEnd=vec3(bend.x-bend.z*.70710678,bend.y+bend.z*.70710678,0.0);
      float straight=bend.y+.19,arc=bend.z*${w.angle.toFixed(12)};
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
`;export{y as a,w as b,j as c,H as d,_ as e};
