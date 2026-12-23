import{b as te}from"./module-FC67B4VA.js";import{A as N,D as K,E as G,Ea as V,F as O,I as Z,Ja as Y,Ka as ee,U as _,ga as X,ha as J,i as q,wa as Q,y as U}from"./module-FNMYYDVE.js";import{a as A}from"./module-CEILBBB2.js";import"./module-W2B3NYWY.js";function ae(D,b,I,P){let d=document.createElement("div");d.className="circuit-labels",d.setAttribute("aria-hidden","true");let f=document.createElementNS("http://www.w3.org/2000/svg","svg");d.append(f);function $(a,i,o){let n=document.createElementNS(f.namespaceURI,"path"),e=document.createElementNS(f.namespaceURI,"circle");e.setAttribute("r",o?"2.8":"2");let r=document.createElement("span"),x=document.createElement("strong");if(x.textContent=a.name,r.className=o?"circuit-label exchanger-port":"circuit-label external-port",r.dataset.route=a.key,r.append(x),o)r.dataset.core=o.coreId;else{let u=document.createElement("span");u.textContent=a.route,r.append(u)}return n.style.stroke=e.style.stroke=r.style.color=a.ink,f.append(n,e),d.append(r),{circuit:a,point:i,port:o,line:n,dot:e,label:r,x:0,y:0}}let E=I.map(a=>$(a,a.point)),z=I.flatMap(a=>a.ports.map(i=>$(a,i.point,i)));b.append(d);let C=new D.Vector3,l=new D.Vector3,R=D.MathUtils.clamp,w=8,p=88;function g(a,i,o,n){let e=o+(i?-p:p),r=n+8,x=e+(a.x-e)*.38;a.label.classList.toggle("on-right",i),a.label.style.left=o+"px",a.label.style.top=n+"px",a.label.hidden=!1,a.line.setAttribute("d",`M${e},${r} H${x} L${a.x},${a.y}`),a.dot.setAttribute("cx",a.x),a.dot.setAttribute("cy",a.y),a.dot.setAttribute("visibility","visible")}function y(a,i,o,n){if(!a.length)return;a.sort((u,v)=>u.y-v.y);let e=32,r=a.reduce((u,v)=>u+v.y,0)/a.length,x=R(r-10-(a.length-1)*e/2,w,n-a.length*e-w);a.forEach((u,v)=>g(u,i,i?o-w:w,x+v*e))}function F(a,i){let o=b.clientWidth,n=b.clientHeight;if(!o||!n)return;f.setAttribute("viewBox",`0 0 ${o} ${n}`),a.getWorldDirection(C).negate();let e=s=>(l.copy(s.point).project(a),s.x=(l.x+1)*o/2,s.y=(1-l.y)*n/2,Math.abs(l.x)<.98&&Math.abs(l.y)<.98),r=s=>i==="off"||i==="all"||s.circuit.key===i;for(let s of[...E,...z])s.label.hidden=!0,s.line.removeAttribute("d"),s.dot.setAttribute("visibility","hidden");let x=E.filter(s=>C[s.circuit.axis]>=-.06&&e(s)),u=x.filter(s=>s.circuit.axis==="z"),v=x.filter(s=>s.circuit.axis==="y"),W=s=>s.reduce((m,h)=>m+h.x,0)/s.length,k=!u.length||!v.length||W(u)>=W(v);if(y(u.filter(r),k,o,n),y(v.filter(r),!k,o,n),C.z<=.15)return;let B=C.x>.065?P[0]:P[2];for(let s of["upper","lower"]){let m=z.filter(h=>h.port.coreId===B.id&&h.circuit.row===s);m.forEach(e),m.sort((h,H)=>h.x-H.x),m.forEach((h,H)=>{if(!r(h)||!e(h))return;let L=H===1,T=o<425?111:136,t=L?Math.min(o-w,h.x+T):Math.max(w,h.x-T);g(h,L,t,R(h.y+(s==="upper"?-15:1),w,n-18))})}}return{update:F,element:d}}var oe="varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";async function pe(D,b){let{root:I,appearance:P,drawing:d,camera:f,stage:$,invalidate:E,schedule:z,ui:C=document}=b,l=Y(V,I),{circuits:R,byPart:w}=te(V,I,l),p=ee(V,l),g=t=>({value:new Z(t)});for(let t of l)t.node.traverse(c=>{c.isMesh&&(c.material=P.surface(t,t.node.userData.solidKey)),c.isLineSegments&&(c.material=P.creases(t))});let y={uScene:{value:d.buffers.ink.texture},uDepth:{value:d.buffers.surface.depthTexture},uCadSample:{value:d.buffers.surface.textures[1]},uCoreKeys:{value:new N(...l.map(t=>t.node.userData.solidKey))},uInverseProjection:{value:new O},uCameraWorld:{value:new O},uRayDirection:{value:new N},uMin:{value:l.map(t=>t.volumeBox.min)},uMax:{value:l.map(t=>t.volumeBox.max)},uCenter:{value:l.map(t=>t.center)},uWindow:{value:l.map(t=>new N(t.windowHalf.x,t.windowHalf.y,t.corner))},uProfile:{value:l.map(t=>new N(t.size.x*.5,t.inset,t.side))},uAxialEnds:{value:l.map(t=>t.axialEnds)},uPrimaryInletZ:{value:l.map(t=>t.primaryInletZ)},uTemperatures:{value:new K},uTime:{value:0},uAmount:{value:0},uHeat:{value:0},uPixelWorld:{value:.001},uWarmDeep:g(A.secondary.inlet),uWarmLight:g(A.secondary.outlet),uCoolDeep:g(A.primary.inlet),uCoolLight:g(A.primary.outlet),uWarmReflection:g(A.secondary.reflection),uCoolReflection:g(A.primary.reflection),uSteel:g("#eeede9"),uSteelShade:g("#b8bbb9"),uHeatTint:g("#ff8c26"),uHeatCore:g("#ffdb9e")},F=new _(new X(2,2),new J({uniforms:y,vertexShader:oe,fragmentShader:`layout(location = 1) out vec4 sectionSample;
uniform sampler2D uCadSample;
uniform vec3 uCoreKeys;

uniform sampler2D uScene, uDepth;
uniform sampler2D uPartInk;
uniform bool uPartPass, uCompositeParts;
uniform mat4 uInverseProjection, uCameraWorld;
uniform vec3 uRayDirection;
uniform vec3 uMin[3], uMax[3], uCenter[3], uWindow[3];
uniform vec3 uProfile[3];
uniform vec2 uAxialEnds[3];
uniform float uPrimaryInletZ[3];
uniform vec4 uTemperatures;
uniform float uTime, uAmount, uHeat, uPixelWorld;
uniform vec3 uWarmDeep, uWarmLight, uCoolDeep, uCoolLight, uWarmReflection, uCoolReflection;
uniform vec3 uSteel, uSteelShade, uHeatTint, uHeatCore;
varying vec2 vUv;



const float LAYERS = 8.0;
const float RUNS = LAYERS * .5;
const float GAP_HALF = .385;

float windowDistance(vec2 p, vec3 window) {
  vec2 q = abs(p) - window.xy + window.z;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - window.z;
}
float sideCut(float halfWidth, float inset, float opening) {
  return mix(halfWidth + .006, halfWidth - inset, opening);
}
float hotChannel(float row) {
  return mod(row, 2.0); // Rows count upward from the cold bottom channel.
}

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

float streaks(float along, float across, float frequency, float seed, float pixel) {
  float wobble = (noise2(vec2(along * .32 + seed, across * 1.7 + seed)) - .5) * .9;
  float x = across * frequency + wobble;
  float base = floor(x), f = fract(x);
  float width = min(max(.07, 1.5 * pixel * frequency), .6);
  float sum = 0.0;
  for (int i = -1; i <= 1; i++) {
    float cell = base + float(i);
    float r = hash12(vec2(cell, seed));
    float line = 1.0 - smoothstep(width * .6, width * 1.8, abs(f - float(i) - .5 - (r - .5) * .45));
    float strength = smoothstep(.38, .72, noise2(vec2(along * .5 - r * 13.0, cell * 1.7 + seed)));
    sum += line * strength * (.45 + .55 * r);
  }
  return min(sum, 1.0);
}

float warped(vec2 p) {
  vec2 wv = vec2(noise2(p * .7), noise2(p * .7 + vec2(5.2, 1.3)));
  return .6 * noise2(p + 1.6 * wv) + .4 * noise2(2.1 * p + 2.4 * wv + vec2(3.7, 8.1));
}

vec2 swirlOf(vec2 p, float spacing, float edge, float thick, float seed, float twist, out float core) {
  float base = floor(p.x / spacing);
  vec2 q = p;
  core = 0.0;
  for (int i = -1; i <= 1; i++) {
    float cell = base + float(i);
    float h1 = hash12(vec2(cell, seed));
    float h2 = hash12(vec2(cell, seed + 1.7));
    vec2 c = vec2((cell + .5 + (h1 - .5) * .2) * spacing, edge + thick * (.1 + .3 * (h2 - .5)));
    vec2 dp = p - c;
    float r = length(dp / vec2(1.25, 1.0)) / (thick * (.75 + .35 * h2));
    float weight = exp(-r * r) * (1.0 - smoothstep(.7 * spacing, 1.3 * spacing, abs(dp.x)));
    core = max(core, weight);
    float angle = twist * (.7 + .6 * h1) * weight;
    float cs = cos(angle), sn = sin(angle);
    vec2 shifted = q - c;
    q = c + vec2(cs * shifted.x - sn * shifted.y, sn * shifted.x + cs * shifted.y);
  }
  return q - p;
}

vec2 rollAt(vec2 p, float edge, float thick, float pair, float mixing, out float core) {
  float a, b;
  vec2 small = swirlOf(p, .42, edge, thick, 2.3, -3.4, a);
  vec2 large = swirlOf(p + vec2(.17, 0.0), .84, edge, thick, 6.1, -3.4, b);
  core = mix(a, b, pair) * mixing;
  return mix(small, large, pair) * mixing;
}

struct WakeLight { vec3 energy; float transmission; };

void radiate(inout WakeLight light, vec3 source, float opticalDepth) {
  float a = 1.0 - exp(-max(opticalDepth, 0.0));
  light.energy += light.transmission * source * a;
  light.transmission *= 1.0 - a;
}

vec4 wakeInk(vec3 e, float coreAt, float density, float most) {
  vec3 colour = 1.0 - exp(-e * 1.2);
  float m = max(colour.r, max(colour.g, colour.b));
  vec3 chroma = colour / max(m, .0001);
  vec3 body = mix(vec3(1.0), chroma, .96);
  vec3 core = mix(vec3(1.0), chroma, .12);
  float a = most * (1.0 - exp(-density * m * (.35 + m)));
  return premul(mix(body, core, smoothstep(coreAt, 1.0, m)), a);
}

vec3 worldAt(float depth) {
  vec4 p = uInverseProjection * vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  return (uCameraWorld * vec4(p.xyz / p.w, 1.0)).xyz;
}

float flowTravel(float z, float row, int unit) {
  vec2 ends = uAxialEnds[unit];
  float hot = hotChannel(row);
  float fromBottom = floor(row * .5);
  float run = mix(fromBottom, RUNS - 1.0 - fromBottom, hot);
  float port = mix(uPrimaryInletZ[unit], ends.y, hot);
  float away = clamp((port - z) / (port - ends.x), 0.0, 1.0);
  // Each turn ends and starts at the same travelled distance. The hot
  // circuit descends from its top inlet and the cold circuit ascends.
  return run + mix(away, 1.0 - away, mod(run, 2.0));
}

float exitOf(vec3 point, vec3 ray, int unit) {
  vec3 clearance = mix(point - uMin[unit], uMax[unit] - point, step(vec3(0.0), ray));
  vec3 exits = clearance / max(abs(ray), vec3(.0001));
  return min(exits.x, min(exits.y, exits.z));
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





vec3 water(vec3 point, vec3 ray, vec3 normal, float stack, float pitch, float detail, int unit) {
  float row = floor(stack);
  float across = (fract(stack) - .5) * 2.0;
  float hot = hotChannel(row);
  float travel = flowTravel(point.z, row, unit);
  float offset = hot * .37 + float(unit) * .31;
  vec3 opticalRay = refract(ray, normal, 1.0 / 1.333);
  float toPlate = pitch * (GAP_HALF - sign(opticalRay.y) * across * .5) / max(abs(opticalRay.y), .005);
  float path = clamp(min(toPlate, exitOf(point, opticalRay, unit)), 0.0, .062);
  float wall = smoothstep(.48, .81, abs(across));
  return shadeWater(travel, hot, path, wall, waterDetail(travel, across, offset, detail));
}

vec4 thermalWake(vec3 point, vec3 ray, float stack, float pitch, int unit) {
  float boundary = floor(stack + .5);
  if (uHeat <= .001 || boundary < 1.0 || boundary >= LAYERS || boundary == LAYERS * .5) return vec4(0.0);

  float hotBelow = hotChannel(boundary - 1.0);
  float hotRow = boundary - hotBelow;
  float coolRow = boundary - (1.0 - hotBelow);
  float hotTemp = mix(uTemperatures.x, uTemperatures.z, flowTravel(point.z, hotRow, unit) / RUNS);
  float coolTemp = mix(uTemperatures.y, uTemperatures.w, flowTravel(point.z, coolRow, unit) / RUNS);
  float gap = hotTemp - coolTemp;
  float towardReceiver = (2.0 * hotBelow - 1.0) * sign(gap);
  float receiver = mix(hotRow, coolRow, step(0.0, gap));
  float transfer = uHeat * smoothstep(0.0, 4.0, abs(gap));
  float offset = boundary * .316 + float(unit) * .53;
  float stepSize = clamp(exitOf(point, ray, unit), 0.0, .051) / 8.0;
  float jitter = hash12(gl_FragCoord.xy) * .64 + .18;
  WakeLight light = WakeLight(vec3(0.0), 1.0);

  for (int i = 0; i < 8; i++) {
    vec3 p = point + ray * (float(i) + jitter) * stepSize;
    float crossPlate = (stack - boundary + (p.y - point.y) / pitch) * towardReceiver;
    float advected = flowTravel(p.z, receiver, unit) * 3.5 - uTime * .45 + offset;
    float spreading = smoothstep(-.065, .43, crossPlate);
    float roller;
    vec2 roll = rollAt(vec2(advected, crossPlate), .20, .10 + .085 * spreading, spreading, spreading, roller);
    vec2 plume = vec2(advected, crossPlate) + roll * .52;
    float turb = warped(plume * vec2(3.4, 9.1) + vec2(float(i) * .043, offset));
    float filament = streaks(plume.x * 3.1, plume.y, 5.2, offset, uPixelWorld / pitch);

    // The fronts cross the plate, then the cool-side flow stretches and
    // dissipates them. Neighbouring plates bound the visible wake.
    float age = fract(uTime * .49 + hash12(vec2(floor(advected), offset)) * .81);
    float head = mix(-.25, .48, age);
    float delta = plume.y - head;
    float radius = .10 + .13 * spreading;
    float core = exp(-pow(delta / radius, 2.0));
    float tail = exp(-max(-delta, 0.0) / .17) * (1.0 - smoothstep(-.065, .045, delta));
    float alive = smoothstep(0.0, .14, age) * (1.0 - smoothstep(.74, 1.0, age));
    float crossFade = smoothstep(-.41, -.22, crossPlate) * (1.0 - smoothstep(.35, .52, crossPlate));
    float run = fract(plume.x) - (.37 + .21 * spreading);
    float spread = .16 + .22 * spreading;
    float sheet = exp(-pow(run / spread, 2.0)) * (1.0 - smoothstep(.17, .31, abs(run)));
    float contact = exp(-pow(crossPlate / .087, 2.0)) * .16;
    float density = (contact + alive * (core * .92 + tail * .41)) * crossFade * sheet;
    density *= .43 + .51 * turb + .16 * roller + .27 * filament;
    vec3 source = mix(uHeatTint, uHeatCore, spreading * .6);
    radiate(light, source, density * stepSize * 119.0 * transfer);
  }
  return wakeInk(light.energy, .54, 2.8, .53);
}

vec4 sectionAt(vec3 point, vec3 ray, vec3 normal, float facing, int unit) {
  vec3 local = point - uCenter[unit];
  float edge = -windowDistance(local.zy, uWindow[unit]);
  if (edge <= 0.0 || point.x < uMin[unit].x || point.x > uMax[unit].x) return vec4(0.0);

  float pitch = (uMax[unit].y - uMin[unit].y) / LAYERS;
  float stack = (point.y - uMin[unit].y) / pitch;
  float across = abs((fract(stack) - .5) * 2.0);
  float pixel = uPixelWorld / max(.48, facing);
  float aa = clamp(.56 * pixel / pitch, .009, .105);
  float detail = 1.0 - smoothstep(.32, .8, pixel * 25.0 / (2.0 * uWindow[unit].x));
  float gap = 1.0 - smoothstep(2.0 * GAP_HALF - aa, 2.0 * GAP_HALF + aa, across);
  float brush = (noise2(vec2(local.z * 136.0, floor(stack))) - .5) * .13 * detail;
  float metalLip = smoothstep(.78, .95, across);
  vec3 steel = mix(uSteelShade, uSteel, .50 + .37 * metalLip + brush);
  vec3 fluid = gap > .001 ? water(point, ray, normal, stack, pitch, detail, unit) : steel;
  vec3 face = mix(steel, fluid, gap);
  float divider = 1.0 - smoothstep(.09, .23, abs(stack - LAYERS * .5));
  face = mix(face, mix(uSteel, uSteelShade, .25), divider);

  // Keep a silver lip and a narrow shadow against the original side wall.
  float inside = smoothstep(.008, .019, edge);
  float lip = smoothstep(.001, .005, edge) * (1.0 - smoothstep(.006, .013, edge));
  vec3 frame = mix(uSteel, uSteelShade, lip * .68);
  float plateEdge = 1.0 - smoothstep(.085, .23, abs(stack - floor(stack + .5)));
  vec4 thermal = vec4(0.0);
  if (uHeat > .001 && plateEdge > .001) {
    thermal = thermalWake(point, ray, stack, pitch, unit) * (.40 * inside * plateEdge);
  }
  vec3 surface = mix(frame, inkOver(thermal, premul(face, 1.0)).rgb, inside);
  float coverage = smoothstep(0.0, max(.003, pixel), edge) * smoothstep(.06, .28, facing);
  return premul(surface * (.96 + .04 * facing), coverage);
}


void main() {
  vec3 base = texture2D(uScene, vUv).rgb;
  float depth = texture2D(uDepth, vUv).r;
  sectionSample = texture2D(uCadSample, vUv);
  vec3 direction = normalize(uRayDirection);
  vec4 section = vec4(0.0);
  if (uAmount > .0001) {
    vec3 origin = worldAt(0.0);
    vec3 opaque = worldAt(depth);
    float nearest = dot(opaque - origin, direction) - .0004;
    for (int unit = 0; unit < 3; unit++) {
      float side = uProfile[unit].z;
      vec3 normal = vec3(side, 0.0, 0.0);
      float facing = -dot(direction, normal);
      if (facing <= .06) continue;
      float plane = sideCut(uProfile[unit].x, uProfile[unit].y, uAmount) + .0022;
      float contact = (dot(origin - uCenter[unit], normal) - plane) / facing;
      if (contact <= 0.0 || contact >= nearest) continue;
      vec3 point = origin + direction * contact;
      vec4 exposed = sectionAt(point, direction, normal, facing, unit);
      if (exposed.a > .001) {
        nearest = contact;
        section = exposed;
        float key = uCoreKeys[unit];
        sectionSample = vec4(.5,.5,mod(key,256.0)/255.0,floor(key/256.0)/255.0);
      }
    }
    section *= smoothstep(.11, .91, uAmount);
  }
  gl_FragColor = inkOver(section, premul(base, 1.0));
  gl_FragColor = sRGBTransferOETF(gl_FragColor);
  if (section.a > 0.0) {
    gl_FragColor.rgb = clamp(gl_FragColor.rgb + liquidDither(uTime) * smoothstep(0.0,1.5/255.0,section.a),0.0,1.0);
  }
}
`,depthTest:!1,depthWrite:!1,toneMapped:!1}));F.frustumCulled=!1;let a=new Q(-1,1,1,-1,0,1),i=new G(1,1,{count:2,depthBuffer:!1,minFilter:q,magFilter:q}),o=ae(V,$,R,l);o.element.hidden=!0;let n=t=>C.getElementById(t),e={visible:!1,section:!0,lesson:2,playing:!b.reduced.matches,time:0,amount:0,trace:"off",pipeReady:!1},r=null,x=null,u=!0,v=p.heatMix,W=!1,k=0,B=()=>{let t=p.thermal;n("hot-temperatures").textContent=t.hotIn.toFixed(1)+" \u2192 "+t.hotOut.toFixed(1)+" \xB0C",n("cool-temperatures").textContent=t.coolIn.toFixed(1)+" \u2192 "+t.coolOut.toFixed(1)+" \xB0C",n("heat-value").textContent=t.heat.toFixed(1)+" kW",n("hot-in-value").textContent=t.hotIn.toFixed(0)+" \xB0C",n("thermal-status").textContent=Math.abs(t.heat)<.01?"Equal inlet temperatures \xB7 no heat transfer":"Illustrative operating point \xB7 per exchanger"},s=[["Locate the exchangers","The three exchangers sit in the upper frame and remain connected to the installed pipework."],["Follow the two streams","IT return enters at the top. Facility water enters at the bottom. Each stream turns at the end of a channel and reverses along the next one."],["Heat crosses the plates","IT return cools from orange to gold. Facility water warms from blue to pale blue. The temperature continues through each S-shaped turn."]];function m(){n("thermal-section").checked=e.section,n("heat-play").textContent=e.playing?"Pause":"Play",n("heat-play").setAttribute("aria-label",e.playing?"Pause fluid animation":"Play fluid animation"),n("heat-play").setAttribute("aria-pressed",String(e.playing)),n("heat-play").disabled=!(e.section&&e.lesson>0||e.trace!=="off");for(let t of C.querySelectorAll("[data-heat-lesson]"))t.setAttribute("aria-pressed",String(Number(t.dataset.heatLesson)===e.lesson));[n("heat-title").textContent,n("heat-text").textContent]=s[e.lesson],B(),u=!0,z()}n("thermal-section").onchange=t=>{e.section=t.target.checked,m()},n("heat-play").onclick=()=>{e.playing=!e.playing,m()};for(let t of C.querySelectorAll("[data-heat-lesson]"))t.onclick=()=>{e.lesson=Number(t.dataset.heatLesson),m()};n("hot-in").oninput=t=>{p.setHotIn(Number(t.target.value)),E(),m()},b.reduced.addEventListener("change",()=>{e.playing=!1,m()});let h=d.renderer.getRenderTarget();d.renderer.setRenderTarget(i);let H=d.renderer.compileAsync(F,a);d.renderer.setRenderTarget(h),await H;let L=!1,T={state:e,cores:l,field:p,target:i,quad:F,flat:a,uniforms:y,labels:o,circuits:R,get pipes(){return r},async setTrace(t){e.trace=t,E(),m(),t!=="off"&&!r&&(x??=import("./module-Z4ON6XRP.js").then(c=>c.createPipePass({root:I,circuits:R,byPart:w,drawing:d,camera:f,uniforms:y})).catch(c=>{throw x=null,e.pipeError=String(c),e.trace="off",m(),c}),r=await x,e.pipeReady=!0,E(),m())},get needed(){return u||e.visible&&e.playing&&(e.section&&e.lesson>0||e.trace!=="off")||Math.abs(e.amount-T.targetAmount())>1e-4||p.settling},get running(){return e.visible&&(e.section&&e.lesson>0||e.trace!=="off")&&e.playing},get active(){return W||e.visible&&e.trace!=="off"&&!!r},get revision(){return k},get firstRendered(){return L},targetAmount(){return e.visible&&e.section&&e.lesson>0?1:0},setVisible(t){e.visible!==t&&(e.visible=t,t||(e.trace="off"),m())},update(t){let c=T.targetAmount(),S=e.amount;e.amount=b.reduced.matches?c:S+(c-S)*(1-Math.exp(-t/.22)),Math.abs(e.amount-c)<2e-4&&(e.amount=c),T.running&&(e.time+=t),p.update(e.time,e.lesson,e.amount>1e-4,e.amount,t,b.reduced.matches);let M=e.amount!==S,ne=u||T.running||M||p.heatMix!==v;v=p.heatMix,P.setState(e.amount,e.visible?e.lesson:2,p.thermal.heat);let j=e.amount>1e-4;return W!==j&&(u=!0),W=j,o.element.hidden=!(e.visible&&(e.amount>.9||e.trace!=="off")),u=!1,{base:M,fluid:ne}},render(t=!1){let c=d.renderer,S=c.getDrawingBufferSize(new U),M=p.thermal;i.setSize(S.x,S.y),f.updateMatrixWorld(!0),y.uInverseProjection.value.copy(f.projectionMatrixInverse),y.uCameraWorld.value.copy(f.matrixWorld),f.getWorldDirection(y.uRayDirection.value),y.uTime.value=p.time,y.uAmount.value=p.strength,y.uHeat.value=p.heatMix*(1-Math.exp(-Math.abs(M.heat)/130)),y.uTemperatures.value.set(M.hotIn,M.coolIn,M.hotOut,M.coolOut),y.uPixelWorld.value=(f.top-f.bottom)/f.zoom/S.y,c.setRenderTarget(i),c.clear(),c.render(F,a),k++,L=!0,d.useComposite({target:i,displayEncoded:!0}),!t&&r&&e.trace!=="off"&&r.render(i,e.routeMask??e.trace)},updateLabels(){o.element.hidden||o.update(f,e.trace)},snapshot(){return{...p.snapshot(),visible:e.visible,section:e.section,playing:T.running,requestedPlaying:e.playing,time:e.time,amount:e.amount,frames:k,firstRendered:L,palette:A,trace:e.trace,pipeError:e.pipeError,pipeReady:e.pipeReady,pipeFrames:r?.frames??0,pipeBodies:r?.field.bodies??0,independentModel:!1,sourceFunctions:"original"}}};return E(),m(),T}export{pe as createHeat};
