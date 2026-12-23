import{a as d}from"./module-CJPA6D4R.js";function y(r,f,g){let l=new Map(f.children.map((a,e)=>[Number(a.userData.sourceNode),e+1]));function c(a,e){let o=d[a].flatMap(p=>[p.slice(0,5),p.slice(5,10)]);o.sort((p,n)=>e.distanceToSquared(new r.Vector3(p[0],p[1],p[2]))-e.distanceToSquared(new r.Vector3(n[0],n[1],n[2])));let[i,t,s,u,P]=o[0],m=new r.Vector3(i,t,s);if(m.distanceTo(e)>.025)throw new Error("Pump flow does not meet source pipe "+a);return{position:m,radius:u*.86,phase:P}}return g.map((a,e)=>{let o=e===0?274:271,i=340,t=c(o,a.point([0,0,.1])),s=c(i,a.point([0,.225,0])),u=t.position.clone().applyMatrix4(a.inverse);if(s.phase<=t.phase)throw new Error("Pump flow must advance from suction to discharge");return{pump:a,inletPart:o,outletPart:i,inlet:t,outlet:s,keys:new r.Vector2(l.get(o),l.get(i)),passage:new r.Vector4(u.z,t.radius,s.radius,.225),phases:new r.Vector2(t.phase,s.phase)}})}var h=`
uniform bool uPumpFluidEnabled;
uniform mat4 uPumpWorldToLocal;
uniform vec2 uPumpPipeSolids, uPumpPhases;
uniform vec4 uPumpPassage;
uniform float uPumpAngle;
`,w=`
float pumpCylinder(vec2 radial, float axial, float radius, float halfLength) {
  vec2 d = vec2(length(radial) - radius, abs(axial) - halfLength);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}

float pumpElbow(vec3 p, vec3 a, vec3 b, float radius) {
  vec3 axis = b - a;
  float along = clamp(dot(p - a, axis) / dot(axis, axis), 0.0, 1.0);
  return length(p - a - axis * along) - radius;
}

float pumpAngleAt(vec3 p) {
  return mod(atan(p.y, p.x + .00000001) - 1.5707963 + 6.2831853, 6.2831853) / 6.2831853;
}

float pumpPassageAt(vec3 p) {
  float entry = uPumpPassage.x;
  float inlet = pumpCylinder(p.xy, p.z - (entry - .043) * .5, uPumpPassage.y, (entry + .043) * .5);
  float radius = length(p.xy);
  float impeller = max(max(radius - .118, .021 - radius), abs(p.z + .0495) - .0125);
  float outer = .123 + .021 * pumpAngleAt(p);
  float volute = max(max(radius - outer, .111 - radius), abs(p.z + .057) - .021);
  float throat = pumpElbow(p, vec3(0.0, .132, -.052), vec3(0.0, .171, -.027), uPumpPassage.z * .75);
  throat = min(throat, pumpElbow(p, vec3(0.0, .171, -.027), vec3(0.0, uPumpPassage.w, 0.0), uPumpPassage.z));
  throat = max(throat, p.y - uPumpPassage.w);
  return min(min(inlet, impeller), min(volute, throat));
}

vec2 pumpGrain(vec3 p) {
  float radius = length(p.xy);
  float radial = clamp((radius - .026) / .091, 0.0, 1.0);
  float circumferential = pumpAngleAt(p);
  float progress = mix(.17 + .29 * radial, .46 + .38 * circumferential, smoothstep(.106, .124, radius));
  float sector = (atan(p.y, p.x + .00000001) - uPumpAngle + .87 * radial) * 7.0 / 6.2831853;
  float across = (fract(sector) - .5) * 2.0;
  if (radius < uPumpPassage.y && p.z > -.038) {
    progress = .17 * clamp((uPumpPassage.x - p.z) / (uPumpPassage.x + .038), 0.0, 1.0);
    across = p.x / uPumpPassage.y;
  }
  if (p.y > .137 && abs(p.x) < uPumpPassage.z) {
    progress = .84 + .16 * clamp((p.y - .137) / (uPumpPassage.w - .137), 0.0, 1.0);
    across = p.x / uPumpPassage.z;
  }
  float travel = mix(uPumpPhases.x, uPumpPhases.y, progress);
  float detail = 1.0 - smoothstep(.003, .009, uPixelWorld);
  return waterDetail(travel, across, .74, detail);
}

vec4 pumpWaterAt(float depth, vec3 direction) {
  vec3 worldOrigin = worldAt(0.0);
  vec3 origin = (uPumpWorldToLocal * vec4(worldOrigin, 1.0)).xyz;
  vec3 ray = normalize((uPumpWorldToLocal * vec4(direction, 0.0)).xyz);
  vec3 safeRay = mix(vec3(-1.0), vec3(1.0), step(vec3(0.0), ray)) * max(abs(ray), vec3(.0001));
  vec3 low = (vec3(-.155, -.155, -.083) - origin) / safeRay;
  vec3 high = (vec3(.155, .226, uPumpPassage.x + .001) - origin) / safeRay;
  vec3 entry = min(low, high), exit = max(low, high);
  float start = max(0.0, max(entry.x, max(entry.y, entry.z)));
  float opaque = dot(worldAt(depth) - worldOrigin, direction) - .00035;
  float end = min(opaque, min(exit.x, min(exit.y, exit.z)));
  if (end <= start) return vec4(0.0);

  float distance = start;
  bool found = false;
  for (int step = 0; step < 48; step++) {
    if (distance >= end) break;
    float gap = pumpPassageAt(origin + ray * distance);
    if (gap < .00025) { found = true; break; }
    distance += max(gap * .85, .00035);
  }
  if (!found) return vec4(0.0);
  vec3 surface = origin + ray * distance;
  float chord = 0.0;
  for (int step = 1; step <= 12; step++) {
    float advance = min(end - distance, float(step) * .0035);
    if (advance <= chord || pumpPassageAt(surface + ray * advance) > .0003) break;
    chord = advance;
  }
  if (chord < .0006) return vec4(0.0);
  const vec2 e = vec2(.0003, 0.0);
  vec3 normal = normalize(vec3(
    pumpPassageAt(surface + e.xyy) - pumpPassageAt(surface - e.xyy),
    pumpPassageAt(surface + e.yxy) - pumpPassageAt(surface - e.yxy),
    pumpPassageAt(surface + e.yyx) - pumpPassageAt(surface - e.yyx)
  ) + .00001 * ray);
  vec3 optical = refract(ray, normal, 1.0 / 1.333);
  vec3 samplePoint = surface + optical * min(.012, chord * .35);
  vec2 waves = pumpGrain(samplePoint);
  float wall = 1.0 - smoothstep(.002, .018, chord);
  vec3 colour = shadeWater(0.0, 1.0, chord, wall, waves);
  float coverage = smoothstep(.0006, max(.002, uPixelWorld * 1.3), chord);
  return premul(colour, coverage * .95);
}
`;export{y as a,h as b,w as c};
