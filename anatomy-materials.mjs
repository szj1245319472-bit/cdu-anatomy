import { channelCount, sectionProfile } from './volume-field.mjs';
import { pumpClipShader } from './pump-section.mjs';
import { filterClipShader } from './filter-section.mjs';
import { filterScreenShader } from './filter-lod.mjs';

// Side fills, white tops, and neutral ink tokens from Anatomy (Ryan, MIT).
export const cadInk = { contour: '#8a8a8f', seam: '#b4b4b8', crease: '#d4d4d6' };
const palette = ['#dcdcd9', '#e5e5e2', '#ededea', '#f4f4f1', '#ffffff'];
const cadOutput = 'layout(location = 1) out vec4 cadSample;\n';

const solidVertex = `
varying vec3 vCadWorld;
varying vec3 vViewNormal;
#ifdef CAD_BATCH
attribute vec2 aSolidKey;
flat varying vec2 vSolidKey;
#endif
void main() {
  #ifdef CAD_BATCH
  vSolidKey = aSolidKey;
  #endif
  vCadWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  vViewNormal = normalMatrix * normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const sectionShader = `
varying vec3 vCadWorld;
uniform float uSection, uLocate, uHeat, uCoreActive;
uniform vec3 uCoreCenter;
uniform vec2 uWindowHalf;
uniform float uHalfWidth, uInset, uSectionSide, uCorner;

${sectionProfile}
${pumpClipShader}
${filterClipShader}
float apertureDistance(vec2 p) {
  return windowDistance(p, vec3(uWindowHalf, uCorner));
}
void sectionClip() {
  pumpClip(vCadWorld);
  filterClip(vCadWorld);
  vec3 q = vCadWorld - uCoreCenter;
  if (abs(uSectionSide) > .5 && uSection > .0001 &&
      apertureDistance(q.zy) < 0.0 && q.x * uSectionSide > sideCut(uHalfWidth, uInset, uSection)) discard;
}`;

function preserveSolidSample(shader) {
  // A blended stroke or shadow changes the colour attachment only.
  shader.fragmentShader = cadOutput + shader.fragmentShader.replace(
    '#include <opaque_fragment>', '#include <opaque_fragment>\ncadSample = vec4(0.0);'
  );
}

export function createAnatomyMaterials(T) {
  const section = { value: 0 }, locate = { value: 0 }, heat = { value: 0 };
  const glslColor = hex => 'vec3(' + new T.Color(hex).toArray().map(n => n.toFixed(7)).join(',') + ')';
  const [side0, side1, side2, side3, top] = palette.map(glslColor);
  const fragment = cadOutput + sectionShader + filterScreenShader + `
    varying vec3 vViewNormal;
    #ifdef CAD_BATCH
    flat varying vec2 vSolidKey;
    #else
    uniform vec2 uSolidKey;
    #endif
    uniform vec3 uPartTint;

    void main() {
      sectionClip();
      vec3 n = normalize(vViewNormal) * (gl_FrontFacing ? 1.0 : -1.0);
      float up = dot(n, viewMatrix[1].xyz);
      float horizontal = sqrt(max(1.0 - up * up, .0001));
      float lit = clamp(.5 - .5 * n.x / horizontal, 0.0, 1.0);
      float aa = clamp(fwidth(lit) * .5, .004, .045);
      vec3 tone = mix(${side0}, ${side1}, smoothstep(.25 - aa, .25 + aa, lit));
      tone = mix(tone, ${side2}, smoothstep(.5 - aa, .5 + aa, lit));
      tone = mix(tone, ${side3}, smoothstep(.75 - aa, .75 + aa, lit));
      tone = mix(tone, ${top}, smoothstep(.42, .91, up));
      tone = mix(tone, ${side0}, smoothstep(.35, .95, -up) * .42);

      if (uCoreActive > .5) {
        vec3 q = vCadWorld - uCoreCenter;
        float edge = apertureDistance(q.zy);
        float depth = sideCut(uHalfWidth, uInset, uSection) - q.x * uSectionSide;
        float facing = smoothstep(.05, .62, viewMatrix[0].z * uSectionSide);
        float interior = (1.0 - smoothstep(-.004, .009, edge)) * step(-.002, depth) * uSection * facing;
        float layer = floor((q.y / max(2.0 * uWindowHalf.y, .001) + .5) * ${channelCount}.0);
        vec3 tint = mix(${glslColor('#9daeb4')}, ${glslColor('#cfb494')}, hotChannel(layer));
        vec3 cavity = mix(${glslColor('#a4a5a0')}, tint, .05 + .04 * uHeat);
        tone = mix(tone, cavity, interior * .79);
        float lip = exp(-abs(edge) / .012) * exp(-abs(depth) / .045) * (1.0 - interior) * uSection * facing;
        tone = mix(tone, tint, lip * .095);
        tone = mix(tone, ${glslColor('#fff4dd')}, uLocate * .18);
      }

      tone *= screenInk(vCadWorld);
      // Projected normal in RG and the exact per-solid key in BA.
      vec2 encoded = n.xy / max(dot(abs(n), vec3(1.0)), .0001);
      #ifdef CAD_BATCH
      cadSample = vec4(encoded * .5 + .5, vSolidKey);
      #else
      cadSample = vec4(encoded * .5 + .5, uSolidKey);
      #endif
      gl_FragColor = vec4(tone * uPartTint, 1.0);
      #include <colorspace_fragment>
    }`;

  function uniforms(core, pump, filter) {
    return {
      uSection: section, uLocate: locate, uHeat: heat, uCoreActive: { value: core ? 1 : 0 },
      uCoreCenter: { value: core?.center ?? new T.Vector3() },
      uWindowHalf: { value: core?.windowHalf ?? new T.Vector2() },
      uHalfWidth: { value: (core?.size.x ?? 0) * .5 }, uInset: { value: core?.inset ?? 0 },
      uSectionSide: { value: core?.side ?? 0 },
      uCorner: { value: core?.corner ?? .02 },
      uPumpOpen: pump?.open ?? { value: 0 },
      uPumpSide: { value: pump?.side ?? -1 },
      uPumpInverse: { value: pump?.inverse ?? new T.Matrix4() },
      uFilterOpen: filter?.screen ? { value: 0 } : filter?.open ?? { value: 0 },
      uFilterKind: { value: filter?.kind ?? 0 },
      uFilterRestore: { value: filter?.restore ? 1 : 0 },
      uFilterCutNormal: filter?.cutNormal ?? { value: new T.Vector2(0,-1) },
      uFilterInverse: { value: filter?.inverse ?? new T.Matrix4() },
      uFilterScreen: { value: filter?.screen ? 1 : 0 },
      uScreenCenter: { value: new T.Vector3(...(filter?.profile?.center ?? [0,0,0])) },
      uScreenAxis: { value: new T.Vector3(...(filter?.profile?.axis ?? [0,0,1])) },
      uScreenU: { value: new T.Vector3(...(filter?.profile?.u ?? [1,0,0])) },
      uScreenV: { value: new T.Vector3(...(filter?.profile?.v ?? [0,1,0])) },
      uScreenDimensions: { value: new T.Vector2(filter?.profile?.radius ?? 1,filter?.profile?.length ?? 1) },
      uScreenCells: { value: new T.Vector2(
        filter?.profile ? Math.max(8,Math.round(Math.PI*filter.profile.radius/filter.profile.pitch)*2) : 8,
        filter?.profile ? Math.max(6,Math.round(filter.profile.length/filter.profile.pitch)) : 6) }
    };
  }

  function surface(core, solidKey = 0, pump = null, tint = '#ffffff', filter = null) {
    return new T.ShaderMaterial({
      uniforms: { ...uniforms(core, pump, filter), uSolidKey: { value: new T.Vector2((solidKey & 255) / 255, (solidKey >> 8) / 255) }, uPartTint: { value: new T.Color(tint) } },
      vertexShader: solidVertex, fragmentShader: fragment, side: T.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, toneMapped: false
    });
  }

  const creaseMaterials = new Map();
  function creases(core, pump, filter) {
    const id = filter ? 'filter-' + filter.id + '-' + Number(filter.screen) : pump?.id ?? core?.id ?? -1;
    if (!creaseMaterials.has(id)) {
      const material = new T.LineBasicMaterial({ color: cadInk.crease, transparent: true, depthWrite: false, toneMapped: false });
      material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, uniforms(core, pump, filter));
        shader.vertexShader = 'varying vec3 vCadWorld;\n' + shader.vertexShader.replace(
          '#include <project_vertex>',
          'vCadWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>'
        );
        shader.fragmentShader = sectionShader + shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nsectionClip();'
        ).replace('#include <colorspace_fragment>', `
          float inside = 1.0 - smoothstep(-.004, .011, apertureDistance(vCadWorld.zy - uCoreCenter.zy));
          gl_FragColor.a *= 1.0 - inside * abs(uSectionSide) * uSection * .74;
          #include <colorspace_fragment>
        `);
        preserveSolidSample(shader);
      };
      creaseMaterials.set(id, material);
    }
    return creaseMaterials.get(id);
  }

  return {
    surface, creases, palette: [...palette],
    setState(mix, step, q) {
      section.value = mix;
      locate.value = step === 0 ? 1 : 0;
      heat.value = 1 - Math.exp(-Math.abs(q) / 130);
    }
  };
}

export function createContactShadow(T, bounds) {
  const width = 128, data = new Uint8Array(width * width * 4);
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const px = (x + .5) / width * 2 - 1, py = (y + .5) / width * 2 - 1;
      const r = px * px + py * py;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(255 * Math.exp(-5.2 * r) * Math.max(0, Math.min(1, (1 - r) * 8)));
    }
  }
  const texture = new T.DataTexture(data, width, width, T.RGBAFormat);
  texture.needsUpdate = true;
  texture.magFilter = texture.minFilter = T.LinearFilter;
  const size = bounds.getSize(new T.Vector3()), center = bounds.getCenter(new T.Vector3());
  const material = new T.MeshBasicMaterial({ map: texture, color: '#777780', transparent: true, opacity: .24, depthWrite: false, toneMapped: false });
  material.onBeforeCompile = preserveSolidSample;
  const shadow = new T.Mesh(new T.PlaneGeometry(size.x * 1.65, size.z * 1.65), material);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(center.x, bounds.min.y - .004, center.z);
  shadow.name = 'Soft illustrated contact shadow';
  return shadow;
}
