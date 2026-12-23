import{b as D,c as L}from"./module-6W43QPDU.js";import{d as F,e as R}from"./module-PUHH42X3.js";import{a as A,b as c}from"./module-Y4K4M6XN.js";import"./module-CJPA6D4R.js";import{E as y,Ea as T,Ga as s,Ha as C,Ia as k,U as w,ga as b,ha as P,i as v,wa as S}from"./module-FNMYYDVE.js";import{b as u,c as W}from"./module-CEILBBB2.js";import"./module-W2B3NYWY.js";var f=`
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
${D}
${F}

const float LAYERS = ${s}.0;
const float RUNS = LAYERS * .5;
const float GAP_HALF = .385;
${k}
${u}
${W}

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

${c}
${L}
${R}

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
  vec3 direction = normalize(uRayDirection);
  vec2 key = floor(texture2D(uCadSample, vUv).ba * 255.0 + .5);
  int solid = int(key.x + 256.0 * key.y);
  vec4 waterInPipe = vec4(0.0);
  vec4 filterConnector = uFilterFluidEnabled ? filterConnectorWaterAt(depth,direction,solid) : vec4(0.0);
  if (uPipeVisible && filterConnector.a < .001) {
    if (solid > 0) waterInPipe = pipeWaterAt(depth, direction, solid);
  }
  vec4 section = vec4(0.0);
  vec4 pumpWater = uPumpFluidEnabled ? pumpWaterAt(depth, direction) : vec4(0.0);
  vec4 filterWater = uFilterFluidEnabled ? filterWaterAt(depth,direction,solid) : vec4(0.0);
  vec4 mechanisms = inkOver(filterWater, inkOver(filterConnector, pumpWater));
  if (uPartPass) {
    // Neighbouring projected bounds can overlap. Leave previous hits alone
    // where this particular bore misses the ray or is behind solid CAD.
    if (mechanisms.a <= .0001) discard;
    gl_FragColor = mechanisms;
    return;
  }
  if (uCompositeParts) {
    vec4 ink = texture2D(uPartInk, vUv);
    if (ink.a > .0) mechanisms = ink;
  }
  if (uAmount > .0001) {
    vec3 origin = worldAt(0.0);
    vec3 opaque = worldAt(depth);
    float nearest = dot(opaque - origin, direction) - .0004;
    for (int unit = 0; unit < 3; unit++) {
      float side = uProfile[unit].z;
      vec3 normal = vec3(side, 0.0, 0.0);
      float facing = -dot(direction, normal);
      if (facing <= .06) continue;
      float plane = sideCut(uProfile[unit].x, uProfile[unit].y, uAmount) + ${C};
      float contact = (dot(origin - uCenter[unit], normal) - plane) / facing;
      if (contact <= 0.0 || contact >= nearest) continue;
      vec3 point = origin + direction * contact;
      vec4 exposed = sectionAt(point, direction, normal, facing, unit);
      if (exposed.a > .001) {
        nearest = contact;
        section = exposed;
      }
    }
    section *= smoothstep(.11, .91, uAmount);
  }
  gl_FragColor = inkOver(section, inkOver(mechanisms, inkOver(waterInPipe, premul(base, 1.0))));
  // Cache the finished drawing in display space, including liquid dither.
  gl_FragColor = sRGBTransferOETF(gl_FragColor);
  float liquid = max(mechanisms.a, max(section.a, waterInPipe.a));
  if (liquid > 0.0) {
    gl_FragColor.rgb = clamp(gl_FragColor.rgb + liquidDither(uTime) * smoothstep(0.0, 1.5 / 255.0, liquid), 0.0, 1.0);
  }
}`;function _(p){let a=f.indexOf(p),n=f.indexOf(`
}
`,a)+3;if(a<0||n<3)throw Error("Missing water function");return f.slice(a,n)}async function J({root:p,circuits:a,byPart:n,drawing:h,camera:B,uniforms:E}){let m=A(T,p,a,n),r={...E,uScene:{value:null},uBaseSample:{value:null},uPipeSpines:{value:m.texture},uPipeVisible:{value:!0},uRouteMask:{value:0}},U=`
  layout(location=1) out vec4 pipeSample;
  varying vec2 vUv;
  uniform sampler2D uScene,uDepth,uBaseSample;
  uniform mat4 uInverseProjection,uCameraWorld;
  uniform vec3 uRayDirection;
  uniform vec4 uTemperatures;
  uniform float uTime,uPixelWorld;
  uniform vec3 uWarmDeep,uWarmLight,uCoolDeep,uCoolLight,uWarmReflection,uCoolReflection,uSteelShade;
  const float RUNS=${s*.5}.0;
  const bool uFilterFluidEnabled=false,uPumpFluidEnabled=false;
  const mat4 uFilterWorldToLocal=mat4(1.0),uPumpWorldToLocal=mat4(1.0);
  const vec2 uPumpPipeSolids=vec2(0.0);
  float filterPipeEnvelope(vec3 p,int solid){return 1.0;}
  ${u}
  vec3 worldAt(float depth){vec4 p=uInverseProjection*vec4(vUv*2.0-1.0,depth*2.0-1.0,1.0);return (uCameraWorld*vec4(p.xyz/p.w,1.0)).xyz;}
  ${["vec3 temperatureColour(","vec2 waterDetail(","vec3 shadeWater("].map(_).join(`
`)}
  ${c}
  void main(){
    vec4 cadPoint=texture2D(uCadSample,vUv);vec2 bytes=floor(cadPoint.ba*255.0+.5);int solid=int(bytes.x+256.0*bytes.y);
    vec3 base=sRGBTransferEOTF(texture2D(uScene,vUv)).rgb;
    vec4 water=solid>0?pipeWaterAt(texture2D(uDepth,vUv).r,normalize(uRayDirection),solid):vec4(0.0);
    gl_FragColor=sRGBTransferOETF(inkOver(water,premul(base,1.0)));
    gl_FragColor.rgb=clamp(gl_FragColor.rgb+liquidDither(uTime)*smoothstep(0.0,1.5/255.0,water.a),0.0,1.0);
    pipeSample=texture2D(uBaseSample,vUv);
  }`,i=new y(1,1,{count:2,depthBuffer:!1,minFilter:v,magFilter:v}),d=new w(new b(2,2),new P({uniforms:r,vertexShader:"varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}",fragmentShader:U,depthTest:!1,depthWrite:!1,toneMapped:!1}));d.frustumCulled=!1;let g=new S(-1,1,1,-1,0,1),e=h.renderer,z=e.getRenderTarget();e.setRenderTarget(i);let O=e.compileAsync(d,g);e.setRenderTarget(z),await O;let l=e.getContext();for(let t of e.info.programs)if(!l.getProgramParameter(t.program,l.LINK_STATUS))throw Error(l.getProgramInfoLog(t.program)+" "+l.getAttachedShaders(t.program).map(o=>l.getShaderInfoLog(o)).join(" "));let x=0;return{field:m,target:i,uniforms:r,get frames(){return x},render(t,o){i.setSize(t.width,t.height),r.uScene.value=t.texture,r.uBaseSample.value=t.textures[1],r.uRouteMask.value=typeof o=="number"?o:o==="all"?15:1<<m.routeIds.get(o),e.setRenderTarget(i),e.clear(),e.render(d,g),x++,h.useComposite({target:i,displayEncoded:!0})}}}export{J as createPipePass};
