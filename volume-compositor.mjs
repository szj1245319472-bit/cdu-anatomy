import { cadInk } from './anatomy-materials.mjs';
import { createHighlight, highlightFragment } from './component-highlight.mjs';
import { liquidPalette } from './anatomy-liquid.mjs';
import { sectionFragment } from './thermal-section-shader.mjs';
import { maxFilterCylinders,filterBendSegments } from './filter-fluid.mjs';

const VERTEX=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}`;
const LIQUID_VERTEX = `
uniform vec4 uRegion;
varying vec2 vUv;
void main() {
  vUv = mix(uRegion.xy, uRegion.zw, uv);
  gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
}`;
const COPY_CAD = `
uniform sampler2D uSourceColour, uSourceDepth, uSourceSample;
varying vec2 vUv;
layout(location = 1) out vec4 cadSample;
void main() {
  gl_FragColor = texture2D(uSourceColour, vUv);
  cadSample = texture2D(uSourceSample, vUv);
  gl_FragDepth = texture2D(uSourceDepth, vUv).r;
}`;
const supersample = 2;
const CAD_DRAWING = `
uniform sampler2D uColour, uDepth, uCadSample;
uniform vec2 uTexel;
uniform float uDepthInTexels;
uniform vec3 uContour, uSeam;
varying vec2 vUv;

float slope(vec2 encoded, vec2 direction) {
  vec2 n = encoded * 2.0 - 1.0;
  return abs(dot(n, direction)) / max(1.0 - dot(abs(n), vec2(1.0)), .075);
}
vec2 strokesAt(float depth, vec4 sampleHere, vec2 direction) {
  vec2 uv = vUv + direction * uTexel;
  float nextDepth = texture2D(uDepth, uv).r;
  bool here = depth < 1.0, next = nextDepth < 1.0;
  if (here != next) return vec2(.72, 0.0);
  if (!here) return vec2(0.0);

  vec4 sampleNext = texture2D(uCadSample, uv);
  vec2 keyGap = abs(sampleHere.ba - sampleNext.ba);
  float seam = step(.5 / 255.0, max(keyGap.x, keyGap.y)) * .61;
  // A steep continuous surface can have a large depth gradient. Compare
  // the jump with the slope implied by the two visible faces.
  float localSlope = max(slope(sampleHere.rg, direction), slope(sampleNext.rg, direction));
  float gap = (nextDepth - depth) * uDepthInTexels;
  float overlap = smoothstep(1.4, 4.8, abs(gap) - 1.25 * localSlope);
  return vec2(overlap * mix(.58, .76, step(0.0, gap)), seam);
}
void main() {
  vec3 fill = texture2D(uColour, vUv).rgb;
  float depth = texture2D(uDepth, vUv).r;
  vec4 solid = texture2D(uCadSample, vUv);
  vec2 horizontal = max(strokesAt(depth, solid, vec2(1.0, 0.0)), strokesAt(depth, solid, vec2(-1.0, 0.0)));
  vec2 vertical = max(strokesAt(depth, solid, vec2(0.0, 1.0)), strokesAt(depth, solid, vec2(0.0, -1.0)));
  vec2 strokes = max(horizontal, vertical);
  vec3 ink = mix(uSeam, uContour, smoothstep(0.0, .65, strokes.x));
  gl_FragColor = vec4(mix(fill, ink, max(strokes.x, strokes.y)), 1.0);
}`;


export function createVolumeCompositor(T,renderer,scene,camera,field,pipes,pumpSections=null,pumpFlows=[],filterFlows=[]){
  // Use unfiltered per-solid keys. Supersampling the finished drawing keeps
  // strokes smooth without interpolating identifiers at the CAD pass.
  const target = new T.WebGLRenderTarget(1, 1, { count: 2, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  target.texture.colorSpace = T.LinearSRGBColorSpace;
  target.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
  const combined = new T.WebGLRenderTarget(1, 1, { count: 2, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  combined.texture.colorSpace = T.LinearSRGBColorSpace;
  combined.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
  const copyMaterial = new T.ShaderMaterial({
    uniforms: {
      uSourceColour: { value: target.texture }, uSourceDepth: { value: target.depthTexture },
      uSourceSample: { value: target.textures[1] }
    },
    vertexShader: VERTEX, fragmentShader: COPY_CAD,
    depthTest: true, depthWrite: true, depthFunc: T.AlwaysDepth, toneMapped: false
  });
  const drawing = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
  drawing.texture.colorSpace = T.LinearSRGBColorSpace;
  const drawingUniforms = {
    uColour: { value: target.texture }, uDepth: { value: target.depthTexture },
    uCadSample: { value: target.textures[1] }, uTexel: { value: new T.Vector2(1, 1) },
    uDepthInTexels: { value: 1 }, uContour: { value: new T.Color(cadInk.contour) },
    uSeam: { value: new T.Color(cadInk.seam) }
  };
  const drawMaterial = new T.ShaderMaterial({
    uniforms: drawingUniforms, vertexShader: VERTEX, fragmentShader: CAD_DRAWING,
    depthTest: false, depthWrite: false, toneMapped: false
  });
  const cores = field.instances;
  const colour = hex => ({ value: new T.Color(hex) });
  // The BA bytes of the visible CAD sample address this tiny solid-to-part
  // table directly. The detached rotor and screen meshes share their case ID.
  const groups = new T.DataTexture(new Uint8Array(256*4),256,4,T.RedFormat);
  groups.needsUpdate = true;
  const highlight = createHighlight();
  // Keep a clean, display-sized copy so a paused hover never traces any fluid.
  const finished = new T.WebGLRenderTarget(1,1,{depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  const screen = new T.ShaderMaterial({
    vertexShader:VERTEX, fragmentShader:highlightFragment,
    depthTest:false,depthWrite:false,toneMapped:false,
    uniforms:{
      uFrame:{value:finished.texture}, uGroups:{value:groups}, uCadSample:{value:null},
      uOpacity:{value:highlight.levels}, uActive:{value:false}, uCssPixel:{value:new T.Vector2()}
    }
  });
  const uniforms = {
    uScene: { value: drawing.texture }, uDepth: { value: target.depthTexture },
    uCadSample: { value: target.textures[1] }, uPipeSpines: { value: pipes.texture },
    uPipeVisible: { value: false }, uRouteMask: { value: 0 },
    uRegion: { value: new T.Vector4(0,0,1,1) }, uPartInk: { value: null },
    uPartPass: { value: false }, uCompositeParts: { value: false },
    uInverseProjection: { value: new T.Matrix4() }, uCameraWorld: { value: new T.Matrix4() },
    uRayDirection: { value: new T.Vector3() },
    uMin: { value: cores.map(c => c.volumeBox.min) }, uMax: { value: cores.map(c => c.volumeBox.max) },
    uCenter: { value: cores.map(c => c.center) },
    uWindow: { value: cores.map(c => new T.Vector3(c.windowHalf.x, c.windowHalf.y, c.corner)) },
    uProfile: { value: cores.map(c => new T.Vector3(c.size.x * .5, c.inset, c.side)) },
    uAxialEnds: { value: cores.map(c => c.axialEnds) },
    uPrimaryInletZ: { value: cores.map(c => c.primaryInletZ) },
    uTemperatures: { value: new T.Vector4() }, uTime: { value: 0 }, uAmount: { value: 0 },
    uHeat: { value: 0 }, uPixelWorld: { value: .001 },
    uPumpFluidEnabled: { value: false },
    uPumpWorldToLocal: { value: new T.Matrix4() },
    uPumpPipeSolids: { value: new T.Vector2() }, uPumpPhases: { value: new T.Vector2() },
    uPumpPassage: { value: new T.Vector4() }, uPumpAngle: { value: 0 },
    uFilterFluidEnabled: { value: false },uFilterWorldToLocal: { value: new T.Matrix4() },
    uFilterKind: { value: 0 },uFilterCylinderCount: { value: 0 },uFilterScreenKey: { value: 0 },
    uFilterCylinderA: { value: Array.from({length:maxFilterCylinders},()=>new T.Vector4()) },
    uFilterCylinderB: { value: Array.from({length:maxFilterCylinders},()=>new T.Vector4()) },
    uFilterBends: { value: [new T.Vector4(),new T.Vector4()] },
    uFilterMin: { value: new T.Vector3() },uFilterMax: { value: new T.Vector3() },
    uFilterScreenCenter: { value: new T.Vector3() },uFilterScreenAxis: { value: new T.Vector3() },
    uFilterScreenSize: { value: new T.Vector2() },uFilterPhases: { value: new T.Vector2() },
    uFilterPipeSolids: { value: new T.Vector2() },uFilterConnectorKeys: { value: new T.Vector4() },
    uWarmDeep: colour(liquidPalette.secondary.inlet), uWarmLight: colour(liquidPalette.secondary.outlet),
    uCoolDeep: colour(liquidPalette.primary.inlet), uCoolLight: colour(liquidPalette.primary.outlet),
    uWarmReflection: colour(liquidPalette.secondary.reflection), uCoolReflection: colour(liquidPalette.primary.reflection),
    uSteel: colour('#eeede9'), uSteelShade: colour('#b8bbb9'),
    uHeatTint: colour('#ff8c26'), uHeatCore: colour('#ffdb9e')
  };
  const liquidMaterial = values => new T.ShaderMaterial({
    uniforms: values, vertexShader: LIQUID_VERTEX, fragmentShader: sectionFragment, depthTest: false, depthWrite: false, toneMapped: false
  });
  const material = liquidMaterial(uniforms);
  const postScene=new T.Scene(),postCamera=new T.Camera(),quad=new T.Mesh(new T.PlaneGeometry(2,2),material);quad.frustumCulled=false;postScene.add(quad);

  // Derive the single-component lessons and the overview from the same
  // measured bores. Only the local uniforms differ between instances.
  function pumpData(flow) {
    return {
      uPumpWorldToLocal: { value: flow.pump.inverse }, uPumpPipeSolids: { value: flow.keys },
      uPumpPhases: { value: flow.phases }, uPumpPassage: { value: flow.passage }
    };
  }
  function filterData(flow) {
    const { filter, cylinders, bends, box } = flow, { profile } = filter;
    const ends = side => Array.from({ length: maxFilterCylinders }, (_, i) => {
      const cylinder = cylinders[i];
      if (!cylinder) return new T.Vector4(0,0,0,0);
      const p = cylinder[side];
      return new T.Vector4(p.x,p.y,p.z,side === 'a' ? cylinder.radius : 0);
    });
    return {
      uFilterWorldToLocal: { value: filter.inverse }, uFilterKind: { value: filter.kind },
      uFilterCylinderCount: { value: cylinders.length }, uFilterScreenKey: { value: flow.screenKey },
      uFilterCylinderA: { value: ends('a') }, uFilterCylinderB: { value: ends('b') },
      uFilterBends: { value: [0,1].map(i => {
        const b = bends[i];
        return b ? new T.Vector4(b.center.x,b.center.y,b.radius,b.tubeRadius) : new T.Vector4(0,0,0,0);
      }) },
      uFilterMin: { value: box.min }, uFilterMax: { value: box.max },
      uFilterScreenCenter: { value: new T.Vector3(...profile.center) },
      uFilterScreenAxis: { value: new T.Vector3(...profile.axis) },
      uFilterScreenSize: { value: new T.Vector2(profile.radius, profile.length) },
      uFilterPhases: { value: flow.phases }, uFilterPipeSolids: { value: flow.pipeSolids },
      uFilterConnectorKeys: { value: flow.connectorKeys }
    };
  }
  const pumpValues = pumpFlows.map(pumpData), filterValues = filterFlows.map(filterData);
  const partScene = new T.Scene();
  const partInk = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  partInk.texture.colorSpace = T.LinearSRGBColorSpace;
  const parts = [];
  function addPart(kind, index, localBox, node, values) {
    const region = new T.Vector4();
    const mesh = new T.Mesh(quad.geometry, liquidMaterial({
      ...uniforms, ...values, uRegion: { value: region },
      uPartPass: { value: true }, uCompositeParts: { value: false }, uPartInk: { value: null },
      uPipeVisible: { value: false },
      uPumpFluidEnabled: { value: kind === 'pump' }, uFilterFluidEnabled: { value: kind === 'filter' }
    }));
    mesh.frustumCulled = false;
    mesh.visible = false;
    partScene.add(mesh);
    parts.push({ kind, index, mesh, region, box: localBox.clone().applyMatrix4(node.matrixWorld) });
  }
  pumpFlows.forEach(({ pump, passage }, i) => addPart('pump', i,
    new T.Box3(new T.Vector3(-.155,-.155,-.083), new T.Vector3(.155,.226,passage.x+.001)), pump.node, pumpValues[i]));
  filterFlows.forEach(({ filter, box }, i) => addPart('filter', i, box, filter.node, filterValues[i]));

  let invalid = true, lastRotorVersion = -1, wasPumpActive = false, selectedRoutes = 0,software=false;
  let pumpMask = 0, filterMask = 0, regionsDirty = true;
  const allRoutes = (1 << pipes.routeIds.size) - 1;
  function syncPipeVisibility() {
    const local = uniforms.uPumpFluidEnabled.value || uniforms.uFilterFluidEnabled.value;
    uniforms.uRouteMask.value = local ? allRoutes : selectedRoutes;
    uniforms.uPipeVisible.value = uniforms.uRouteMask.value !== 0;
  }
  const size = new T.Vector2(), cssSize = new T.Vector2();
  const stats = {
    basePasses: 0, rotorPasses: 0, volumeFrames: 0, activeRegions: 0, cadDepthOcclusion: true, solidBoundaryContours: true,
    sectionFacesPerExchanger: 1, cadPixelsPerCssPixel: supersample, liquidOptics: 'absorption-and-refraction',
    thermalOptics: 'advected-wake-volume', pipeOptics: 'depth-clipped-fluid-in-bore',
    pipeBodies: pipes.bodies, pipeSpans: pipes.spans,
    filterOptics:'bounded analytic bore intersections',filterCylinderBudget:maxFilterCylinders,
    filterElbowSegments:filterBendSegments,filterElbowsCulledBeforeIntersection:true
  };
  const projection = new T.Matrix4(), projectedBox = new T.Box3();
  // The only moving CAD in a steady view is the impeller and shaft. Keep
  // their entire swept volume plus a margin for neighbouring contour taps.
  const rotorBounds=new T.Box3(new T.Vector3(-.125,-.125,-.285),new T.Vector3(.125,.125,.005));
  const rotorRect=new T.Vector4();
  function measureRotors(){
    const bounds=new T.Box3();
    for(const rotor of pumpSections.rotorScene.children){
      bounds.union(projectedBox.copy(rotorBounds).applyMatrix4(rotor.matrix));
    }
    bounds.applyMatrix4(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const {width:w,height:h}=target;
    const x=Math.max(0,Math.floor((1+bounds.min.x)*.5*w)-4);
    const y=Math.max(0,Math.floor((1+bounds.min.y)*.5*h)-4);
    const right=Math.min(w,Math.ceil((1+bounds.max.x)*.5*w)+4);
    const top=Math.min(h,Math.ceil((1+bounds.max.y)*.5*h)+4);
    rotorRect.set(x,y,Math.max(0,right-x),Math.max(0,top-y));
  }
  function updateRegions() {
    // Orthographic projection bounds the work to each visible bore. The
    // fragment shader still tests the exact CAD and rotating impeller depth.
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    stats.activeRegions = 0;
    for (const { kind, index, mesh, region, box } of parts) {
      mesh.visible = false;
      if (!((kind === 'pump' ? pumpMask : filterMask) & (1 << index))) continue;
      const {min,max} = projectedBox.copy(box).applyMatrix4(projection);
      region.set(Math.max(0, .5 + min.x*.5 - 1/size.x), Math.max(0, .5 + min.y*.5 - 1/size.y),
        Math.min(1, .5 + max.x*.5 + 1/size.x), Math.min(1, .5 + max.y*.5 + 1/size.y));
      if (region.x >= region.z || region.y >= region.w) continue;
      mesh.renderOrder = -(min.z + max.z);
      mesh.visible = true;
      stats.activeRegions++;
    }
    regionsDirty = false;
  }
  function resize(draft=false) {
    renderer.getDrawingBufferSize(size);
    renderer.getSize(cssSize);
    screen.uniforms.uCssPixel.value.set(1/Math.max(1,cssSize.x),1/Math.max(1,cssSize.y));
    const density = software ? (draft?.75:1.25) : draft?1:supersample;
    const w = Math.max(1, Math.round(cssSize.x * density));
    const h = Math.max(1, Math.round(cssSize.y * density));
    if (target.width !== w || target.height !== h) {
      target.setSize(w, h);
      combined.setSize(w, h);
      drawing.setSize(w, h);
      drawingUniforms.uTexel.value.set(1 / w, 1 / h);
      invalid = true;
    }
  }
  function render(baseDirty=false,draft=false){
    resize(draft);camera.updateMatrixWorld(true);
    const baseChanged = invalid || baseDirty;
    const pumpActive = pumpSections?.enabled ?? false;
    const rotorVersion = pumpSections?.version ?? 0;
    const redraw = baseChanged || rotorVersion !== lastRotorVersion || pumpActive !== wasPumpActive;
    if (baseChanged) {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      if(renderer.info)stats.cadMetrics={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,lines:renderer.info.render.lines,width:target.width,height:target.height};
      invalid = false;
      stats.basePasses++;
    }
    const cad = pumpActive ? combined : target;
    if(redraw){
      const partial=pumpActive&&wasPumpActive&&!baseChanged&&!regionsDirty;
      if(pumpActive&&!partial)measureRotors();
      for(const layer of [combined,drawing]){
        layer.scissorTest=partial;
        if(partial)layer.scissor.copy(rotorRect);
      }
    }
    if (pumpActive && redraw) {
      renderer.setRenderTarget(combined);
      quad.material = copyMaterial;
      renderer.render(postScene, postCamera);
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      try { renderer.render(pumpSections.rotorScene, camera); }
      finally { renderer.autoClear = autoClear; }
      stats.rotorPasses++;
    }
    if (redraw) {
      drawingUniforms.uColour.value = cad.texture;
      drawingUniforms.uDepth.value = cad.depthTexture;
      drawingUniforms.uCadSample.value = cad.textures[1];
      drawingUniforms.uDepthInTexels.value = (camera.far - camera.near) * camera.zoom * target.height / (camera.top - camera.bottom);
      renderer.setRenderTarget(drawing);
      quad.material = drawMaterial;
      renderer.render(postScene, postCamera);
    }
    quad.material = material;
    uniforms.uDepth.value = cad.depthTexture;
    uniforms.uCadSample.value = cad.textures[1];
    uniforms.uPumpAngle.value = pumpSections?.angle ?? 0;
    lastRotorVersion = rotorVersion;
    wasPumpActive = pumpActive;
    uniforms.uInverseProjection.value.copy(camera.projectionMatrixInverse);uniforms.uCameraWorld.value.copy(camera.matrixWorld);camera.getWorldDirection(uniforms.uRayDirection.value);
    uniforms.uTime.value=field.time;uniforms.uAmount.value=field.strength;uniforms.uHeat.value=field.heatMix*(1-Math.exp(-Math.abs(field.thermal.heat)/130));
    const p=field.thermal;uniforms.uTemperatures.value.set(p.hotIn,p.coolIn,p.hotOut,p.coolOut);uniforms.uPixelWorld.value=(camera.top-camera.bottom)/camera.zoom/size.y;
    if (baseChanged || regionsDirty) updateRegions();
    uniforms.uCompositeParts.value = stats.activeRegions > 0;
    if (uniforms.uCompositeParts.value) {
      partInk.setSize(size.x,size.y);
      renderer.setRenderTarget(partInk);
      renderer.render(partScene,postCamera);
      uniforms.uPartInk.value = partInk.texture;
    }
    finished.setSize(size.x,size.y);
    renderer.setRenderTarget(finished);
    renderer.render(postScene,postCamera);stats.volumeFrames++;
    present();
  }
  function present(){
    screen.uniforms.uCadSample.value=uniforms.uCadSample.value;
    screen.uniforms.uActive.value=highlight.active;
    quad.material=screen;
    renderer.setRenderTarget(null);
    renderer.render(postScene,postCamera);
  }
  function decodeSolid(pixels){
    for(const index of [4,1,3,5,7,0,2,6,8]){
      const solid=pixels[index*4+2]+256*pixels[index*4+3];
      if(solid)return solid;
    }
    return 0;
  }
  return {
    render, resize, stats, highlight, present,
    setSoftwareMode(){software=true;invalid=true;},
    registerComponents(solids) {
      groups.image.data.fill(0);
      for(const [key,entry] of solids)groups.image.data[key]=entry.group;
      groups.needsUpdate=true;
    },
    pickSolid(u,v,asyncRead=false) {
      const cad=pumpSections?.enabled?combined:target;
      if(cad.width<3||cad.height<3)return 0;
      const x=T.MathUtils.clamp(Math.floor(u*cad.width),1,cad.width-2);
      const y=T.MathUtils.clamp(Math.floor((1-v)*cad.height),1,cad.height-2);
      const pixels=new Uint8Array(36);
      if(asyncRead&&renderer.readRenderTargetPixelsAsync){
        return renderer.readRenderTargetPixelsAsync(cad,x-1,y-1,3,3,pixels,undefined,1)
          .then(()=>decodeSolid(pixels));
      }
      renderer.readRenderTargetPixels(cad,x-1,y-1,3,3,pixels,undefined,1);
      return decodeSolid(pixels);
    },
    overview(plan) {
      pumpMask = plan?.pumpMask ?? 0;
      filterMask = plan?.filterMask ?? 0;
      regionsDirty = true;
      uniforms.uPumpFluidEnabled.value = uniforms.uFilterFluidEnabled.value = false;
      this.trace(plan?.routes ?? 'off');
    },
    trace(key) {
      selectedRoutes = key === 'all' ? allRoutes : 0;
      for (const route of Array.isArray(key) ? key : [key]) {
        if (pipes.routeIds.has(route)) selectedRoutes |= 1 << pipes.routeIds.get(route);
      }
      syncPipeVisibility();
    },
    pump(index, flow) {
      uniforms.uPumpFluidEnabled.value = flow;
      syncPipeVisibility();
      if (flow) Object.assign(uniforms, pumpValues[index]);
    },
    filter(index,flow) {
      uniforms.uFilterFluidEnabled.value=flow;
      syncPipeVisibility();
      if (flow) Object.assign(uniforms, filterValues[index]);
    },
    dispose() {
      for (const { mesh } of parts) mesh.material.dispose();
      screen.dispose(); finished.dispose(); groups.dispose(); partInk.dispose(); target.dispose(); combined.dispose(); drawing.dispose(); copyMaterial.dispose();
      drawMaterial.dispose(); material.dispose(); quad.geometry.dispose(); pipes.texture.dispose();
    }
  };
}
