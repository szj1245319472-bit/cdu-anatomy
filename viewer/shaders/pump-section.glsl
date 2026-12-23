uniform bool uOverviewPass;

layout(location = 1) out vec4 pumpSample;
uniform sampler2D uScene, uDepth;
uniform mat4 uInverseProjection, uCameraWorld;
uniform vec3 uRayDirection;
uniform vec4 uTemperatures;
uniform float uTime, uPixelWorld, uPumpSolidKey;
uniform vec3 uWarmDeep,uWarmLight,uCoolDeep,uCoolLight,uWarmReflection,uCoolReflection,uSteelShade;
varying vec2 vUv;
const float RUNS = 4.0;
const bool uFilterFluidEnabled = false;
const mat4 uFilterWorldToLocal = mat4(1.0);
float filterPipeEnvelope(vec3 local, int solid) { return 1.0; }

uniform bool uPumpFluidEnabled;
uniform mat4 uPumpWorldToLocal;
uniform vec2 uPumpPipeSolids, uPumpPhases;
uniform vec4 uPumpPassage;
uniform float uPumpAngle;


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
vec3 worldAt(float depth) {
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

void main() {
  vec3 base=texture2D(uScene,vUv).rgb;
  float depth=texture2D(uDepth,vUv).r;
  pumpSample=texture2D(uCadSample,vUv);
  vec3 direction=normalize(uRayDirection);
  vec2 bytes=floor(pumpSample.ba*255.0+.5);
  int solid=int(bytes.x+256.0*bytes.y);
  vec4 waterInPipe=uPipeVisible ? pipeWaterAt(depth,direction,solid) : vec4(0.);
  vec4 pumpWater=uPumpFluidEnabled ? pumpWaterAt(depth,direction) : vec4(0.);
  gl_FragColor=inkOver(pumpWater,inkOver(waterInPipe,premul(base,1.)));
  gl_FragColor=sRGBTransferOETF(gl_FragColor);
  float liquid=max(pumpWater.a,waterInPipe.a);
  if(liquid>0.)gl_FragColor.rgb=clamp(gl_FragColor.rgb+liquidDither(uTime)*smoothstep(0.,1.5/255.,liquid),0.,1.);
  if(pumpWater.a>.001)pumpSample=vec4(.5,.5,mod(uPumpSolidKey,256.)/255.,floor(uPumpSolidKey/256.)/255.);
if(uOverviewPass)gl_FragColor=inkOver(pumpWater,waterInPipe);
}
