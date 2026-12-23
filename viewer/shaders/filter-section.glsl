uniform bool uOverviewPass;

layout(location = 1) out vec4 filterSample;
uniform sampler2D uScene,uDepth;
uniform mat4 uInverseProjection,uCameraWorld;
uniform vec3 uRayDirection;
uniform vec4 uTemperatures;
uniform float uTime,uPixelWorld,uFilterSolidKey;
uniform vec3 uWarmDeep,uWarmLight,uCoolDeep,uCoolLight,uWarmReflection,uCoolReflection,uSteelShade;
varying vec2 vUv;
const float RUNS = 4.0;
const bool uPartPass = false;
const bool uPumpFluidEnabled = false;
const mat4 uPumpWorldToLocal = mat4(1.0);
const vec2 uPumpPipeSolids = vec2(0.0);

uniform bool uFilterFluidEnabled;
uniform mat4 uFilterWorldToLocal;
const int uFilterKind=FILTER_KIND;const int uFilterCylinderCount=FILTER_KIND==0?3:5;uniform int uFilterScreenKey;
uniform vec4 uFilterCylinderA[5],uFilterCylinderB[5];
uniform vec4 uFilterBends[2];
uniform vec3 uFilterMin,uFilterMax,uFilterScreenCenter,uFilterScreenAxis;
uniform vec2 uFilterScreenSize,uFilterPhases,uFilterPipeSolids;
uniform vec4 uFilterConnectorKeys;
float filterPipeEnvelope(vec3 p,int solid);


float hash12(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float streak(vec2 q) {
  float n = noise2(q) * .62 + noise2(q * 2.07 + vec2(3.1, 7.7)) * .38;
  return smoothstep(.36, .78, n) - .5;
}

float streakSoft(vec2 q) {
  float n = noise2(q) * .62 + noise2(q * 2.07 + vec2(3.1, 7.7)) * .38;
  return smoothstep(.3, .9, n) - .5;
}

vec4 absorptionInk(vec3 absorption, float depth) {
  vec3 transmission = exp(-absorption * max(depth, 0.0));
  // Process Pump takes blue as the most attenuated channel in oil.
  // Use the minimum transmittance so this also works for blue water.
  float a = 1.0 - min(transmission.r, min(transmission.g, transmission.b));
  return vec4(transmission - 1.0 + a, a);
}

vec4 premul(vec3 colour, float a) {
  return vec4(colour * a, a);
}

vec4 inkOver(vec4 front, vec4 back) {
  return front + back * (1.0 - front.a);
}

float liquidDither(float time) {
  return (
    hash12(gl_FragCoord.xy + fract(time * .61) * 91.0) +
    hash12(gl_FragCoord.yx * 1.37 + fract(time * .37) * 57.0) - 1.0
  ) / 255.0;
}
vec3 worldAt(float depth){
  vec4 p=uInverseProjection*vec4(vUv*2.0-1.0,depth*2.0-1.0,1.0);
  return (uCameraWorld*vec4(p.xyz/p.w,1.0)).xyz;
}
vec3 temperatureColour(float travel, float hot) {
  float eased = (floor(travel) + smoothstep(0.0, 1.0, fract(travel))) / RUNS;
  float load = smoothstep(0.0, 26.0, uTemperatures.x - uTemperatures.y);
  float strength = pow(max(0.0, 1.0 - eased), 1.3) * load;
  return mix(mix(uCoolLight, uCoolDeep, strength), mix(uWarmLight, uWarmDeep, strength), hot);
}

vec2 waterDetail(float travel, float across, float offset, float detail) {
  float drift = travel - uTime * .165;

  // Process Pump streaks provide the moving highlights on the temperature field.
  vec2 grain = vec2(drift * 9.8 + offset, across * 1.28 + offset * 4.1);
  float broad = streakSoft(grain);
  float fine = streak(grain * vec2(2.17, 1.55) + vec2(3.8, 7.1));
  float relief = mix(broad, fine, .29) * detail;

  // A stretched, asymmetric glint gives the slip direction at whole-unit scale.
  float leading = .64 + .077 * broad + (noise2(vec2(travel * 4.1, offset)) - .5) * .08;
  float front = fract(drift * 3.4 + offset) - leading;
  float ridge = smoothstep(-.32, -.055, front) * (1.0 - smoothstep(-.022, .033, front));
  float sheet = smoothstep(.04, .41, fine) * detail;
  return vec2(relief, .11 * ridge + .055 * sheet);
}

vec3 shadeWater(float thermalTravel, float hot, float path, float wall, vec2 detail) {
  float opticalDepth = mix(.97, 1.04, smoothstep(.001, .052, path)) + .14 * detail.x;
  vec3 absorb = -log(clamp(temperatureColour(thermalTravel, hot), vec3(.018), vec3(.999)));
  vec3 backing = mix(vec3(1.0), uSteelShade, .012 + .055 * wall);
  vec4 body = inkOver(absorptionInk(absorb, opticalDepth), premul(backing, 1.0));
  float sheen = detail.y * (1.0 - .64 * wall);
  vec3 reflection = mix(uCoolReflection, uWarmReflection, hot);
  return inkOver(premul(reflection, sheen), body).rgb;
}


uniform sampler2D uCadSample, uPipeSpines;
uniform bool uPipeVisible;
uniform int uRouteMask;

struct PipeWater {
  vec4 a;
  vec4 b;
  vec3 axis;
  float radius;
  vec2 contact;
};

vec2 inBore(vec3 hit, vec3 ray, vec3 axis, float run, float radius) {
  float lengthAt = dot(hit, axis);
  float travel = dot(ray, axis);
  vec3 offset = hit - axis * lengthAt;
  vec3 crosswise = ray - axis * travel;
  float a = max(dot(crosswise, crosswise), .0001);
  float b = dot(crosswise, offset);
  float c = dot(offset, offset) - radius * radius;
  float disc = b * b - a * c;
  if (disc <= 0.0) return vec2(1.0, 0.0);

  float root = sqrt(disc);
  vec2 contact = vec2(max(.0006, (-b - root) / a), min(.145, (-b + root) / a));
  // The extra few millimetres blend neighbouring tangent spans inside a bend.
  // The original pipe's depth and solid key still delimit the opening.
  float overlap = min(.018, radius * .43);
  if (abs(travel) < .001) {
    if (lengthAt < -overlap || lengthAt > run + overlap) return vec2(1.0, 0.0);
  } else {
    vec2 ends = (vec2(-overlap, run + overlap) - lengthAt) / travel;
    contact = vec2(max(contact.x, min(ends.x, ends.y)), min(contact.y, max(ends.x, ends.y)));
  }
  return contact;
}

vec4 pipeWaterAt(float depth, vec3 ray, int solid) {
  if (solid >= textureSize(uPipeSpines, 0).y) return vec4(0.0);
  float filterEnvelope=1.0;
  if(uFilterFluidEnabled) {
    vec3 local=(uFilterWorldToLocal*vec4(worldAt(depth),1.0)).xyz;
    filterEnvelope=filterPipeEnvelope(local,solid);
    if(filterEnvelope<.001)return vec4(0.0);
  }
  if (uPumpFluidEnabled) {
    bool suction = solid == int(uPumpPipeSolids.x), discharge = solid == int(uPumpPipeSolids.y);
    if (!suction && !discharge) return vec4(0.0);
    vec3 p = (uPumpWorldToLocal * vec4(worldAt(depth), 1.0)).xyz;
    if (discharge && (abs(p.x) > .10 || p.y > .50 || p.y < .19)) return vec4(0.0);
  }
  vec4 header = texelFetch(uPipeSpines, ivec2(0, solid), 0);
  int count = int(header.x), route = int(header.y);
  if (count == 0 || (uRouteMask & (1 << route)) == 0) return vec4(0.0);

  vec3 surface = worldAt(depth);
  PipeWater bore;
  float nearest = 1.0;
  for (int i = 0; i < 20; i++) {
    if (i >= count) break;
    int col = 1 + 3 * i;
    vec4 a = texelFetch(uPipeSpines, ivec2(col, solid), 0);
    vec4 b = texelFetch(uPipeSpines, ivec2(col + 1, solid), 0);
    vec2 radii = texelFetch(uPipeSpines, ivec2(col + 2, solid), 0).rg;
    vec3 delta = b.xyz - a.xyz;
    float run = length(delta);
    if (run < .0029) continue;
    vec3 axis = delta / run, offset = surface - a.xyz;
    float t = clamp(dot(offset, axis) / run, 0.0, 1.0);
    float radius = mix(radii.x, radii.y, t) * .86;
    if (length(offset - delta * t) > radius * 1.85) continue;
    vec2 contact = inBore(offset, ray, axis, run, radius);
    if (contact.y - contact.x < .002 || contact.x > radius * 1.3) continue;
    // The ray can hit two adjacent spans at an elbow. Prefer the one whose
    // cylindrical surface is closer to the visible shell.
    float score = contact.x - .08 * (contact.y - contact.x);
    if (score < nearest) {
      nearest = score;
      bore = PipeWater(a, b, axis, radius, contact);
    }
  }
  if (nearest == 1.0) return vec4(0.0);

  float chord = bore.contact.y - bore.contact.x;
  vec3 nearFace = surface + ray * bore.contact.x;
  vec3 across = nearFace - bore.a.xyz;
  vec3 normal = across - bore.axis * dot(across, bore.axis);
  vec3 opticalRay = refract(ray, normal / max(.0001, length(normal)), 1.0 / 1.333);
  vec3 side = cross(ray, bore.axis);
  side /= max(length(side), .12);
  vec3 samplePoint = across + opticalRay * chord * .32;
  float t = dot(samplePoint, bore.axis) / length(bore.b.xyz - bore.a.xyz);
  float travel = mix(bore.a.w, bore.b.w, clamp(t, -.12, 1.12));
  float crosswise = dot(samplePoint, side) / bore.radius;
  float thickness = clamp(chord / (2.0 * bore.radius), 0.0, 1.0);
  float centre = smoothstep(.12, .88, thickness);
  float detail = smoothstep(1.5, 4.5, bore.radius / uPixelWorld);
  vec2 waves = waterDetail(travel, crosswise, float(route) * .37, detail);
  // The pipe holds the colour at its matching end of the section's thermal ramp.
  vec3 fluid = shadeWater(header.w * RUNS, header.z, chord, 1.0 - centre, waves);
  float window = smoothstep(max(.002, .75 * uPixelWorld), max(.013, 3.5 * uPixelWorld), chord);
  return premul(fluid, window * (.84 + .16 * centre)*filterEnvelope);
}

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
  const vec2 stations[9]=vec2[9](vec2(1.000000000000,0.000000000000),vec2(0.995184726672,0.098017140330),vec2(0.980785280403,0.195090322016),vec2(0.956940335732,0.290284677254),vec2(0.923879532511,0.382683432365),vec2(0.881921264348,0.471396736826),vec2(0.831469612303,0.555570233020),vec2(0.773010453363,0.634393284164),vec2(0.707106781187,0.707106781187));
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
  float overlap=tube*0.049126849769+.00002;
  for(int i=0;i<8;i++) {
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
  float angle=clamp(atan(surface.y,surface.x),0.0,0.785398163397);
  vec3 normal=normalize(surface-vec3(cos(angle)*radius,sin(angle)*radius,0.0));
  hit.normal=vec3(-normal.x,side*normal.y,normal.z);
  return hit;
}

FilterContact filterContact(vec3 origin,vec3 ray) {
  FilterContact spans[7];
  FilterContact hit=filterMiss();
  for(int i=0;i<5;i++) {
    if(i<uFilterCylinderCount)spans[i]=filterCylinder(origin,ray,uFilterCylinderA[i].xyz,uFilterCylinderB[i].xyz,uFilterCylinderA[i].w);
    else spans[i]=filterMiss();
  }
  spans[5]=filterMiss();spans[6]=filterMiss();
  if(uFilterKind==1) {
    spans[5]=filterBend(origin,ray,uFilterBends[0],1.0);
    spans[6]=filterBend(origin,ray,uFilterBends[1],-1.0);
  }
  for(int i=0;i<7;i++) {
    if(spans[i].exit>0.0 && spans[i].entry<hit.entry)hit=spans[i];
  }
  // Merge overlapping intervals so the moving liquid has no seams at ports.
  for(int pass=0;pass<2;pass++)for(int i=0;i<7;i++) {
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
      float angle=clamp(atan(p.y-bend.y,bend.x-p.x),0.0,0.785398163397);
      vec3 bendEnd=vec3(bend.x-bend.z*.70710678,bend.y+bend.z*.70710678,0.0);
      float straight=bend.y+.19,arc=bend.z*0.785398163397;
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

void main(){
  vec3 base=texture2D(uScene,vUv).rgb;
  float depth=texture2D(uDepth,vUv).r;
  filterSample=texture2D(uCadSample,vUv);
  vec2 bytes=floor(filterSample.ba*255.0+.5);
  int solid=int(bytes.x+256.0*bytes.y);
  vec3 direction=normalize(uRayDirection);
  vec4 connector=uFilterFluidEnabled?filterConnectorWaterAt(depth,direction,solid):vec4(0.0);
  vec4 pipeWater=vec4(0.0);
  if(uPipeVisible&&connector.a<.001&&solid>0)pipeWater=pipeWaterAt(depth,direction,solid);
  vec4 filterWater=uFilterFluidEnabled?filterWaterAt(depth,direction,solid):vec4(0.0);
  vec4 mechanisms=inkOver(filterWater,connector);
  gl_FragColor=inkOver(mechanisms,inkOver(pipeWater,premul(base,1.0)));
  gl_FragColor=sRGBTransferOETF(gl_FragColor);
  float liquid=max(mechanisms.a,pipeWater.a);
  if(liquid>0.0)gl_FragColor.rgb=clamp(gl_FragColor.rgb+liquidDither(uTime)*smoothstep(0.0,1.5/255.0,liquid),0.0,1.0);
  // Liquid inside the section selects the installed filter. Its connected
  // pipework keeps the original pipe ID for accurate boundary occlusion.
  if(filterWater.a>.001)filterSample=vec4(.5,.5,mod(uFilterSolidKey,256.0)/255.0,floor(uFilterSolidKey/256.0)/255.0);
if(uOverviewPass)gl_FragColor=mechanisms;
}
