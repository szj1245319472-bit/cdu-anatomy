// Each visible part has an independent weight. Reversals start at the
// displayed opacity even when crossing several parts in a single gesture.
const count = 32;
export function createHighlight() {
  const levels = new Float32Array(count);
  const fades = new Map();
  let target = 0;
  function fade(id, to, now) {
    if (!id) return;
    const from = levels[id];
    if (from === to) { fades.delete(id); return; }
    const duration = (to ? 225 : 285) * Math.sqrt(Math.abs(to - from));
    fades.set(id, { from, to, now, duration });
  }
  return {
    levels,
    get active() { return target !== 0 || fades.size > 0; },
    get moving() { return fades.size > 0; },
    select(id, now = performance.now()) {
      if (id === target) return;
      fade(target, 0, now);
      fade(id, 1, now);
      target = id;
    },
    update(now, reduced) {
      for (const [id, f] of fades) {
        const t = reduced ? 1 : Math.min(1, Math.max(0, (now - f.now) / f.duration));
        levels[id] = f.from + (f.to - f.from) * t * t * (3 - 2 * t);
        if (t === 1) fades.delete(id);
      }
    }
  };
}

export const highlightFragment = `
uniform sampler2D uFrame, uCadSample, uGroups;
uniform bool uActive;
uniform float uOpacity[${count}];
uniform vec2 uCssPixel;
varying vec2 vUv;

int groupAt(vec2 offset) {
  ivec2 key = ivec2(texture2D(uCadSample, vUv + uCssPixel * offset).ba * 255.0 + .5);
  if (key.y >= 4) return 0;
  return int(texelFetch(uGroups, key, 0).r * 255.0 + .5);
}
float ring(int id, float r) {
  float d = .707107 * r;
  return float(groupAt(vec2(r,0.)) != id) + float(groupAt(vec2(-r,0.)) != id)
       + float(groupAt(vec2(0.,r)) != id) + float(groupAt(vec2(0.,-r)) != id)
       + float(groupAt(vec2(d,d)) != id) + float(groupAt(vec2(-d,d)) != id)
       + float(groupAt(vec2(d,-d)) != id) + float(groupAt(vec2(-d,-d)) != id);
}
void main() {
  gl_FragColor = texture2D(uFrame, vUv);
  if (!uActive) return;
  int id = groupAt(vec2(0.));
  float weight = uOpacity[id];
  if (weight <= 0.) return;
  // The light rolls inward so it cannot spill onto pipes in front of the part.
  vec3 paper = gl_FragColor.rgb;
  float chroma = max(max(paper.r,paper.g),paper.b) - min(min(paper.r,paper.g),paper.b);
  float liquid = smoothstep(.04,.27,chroma);
  vec3 wash = mix(paper, vec3(.53,.82,1.), mix(.31,.105,liquid));
  float line = smoothstep(0.,2.6,ring(id,1.13));
  float light = .64 * smoothstep(0.,3.8,ring(id,2.35))
              + .36 * smoothstep(0.,4.,ring(id,4.5));
  wash += light * vec3(.033,.077,.102);
  vec3 lit = mix(wash, vec3(.405,.765,.986), line * .96);
  gl_FragColor.rgb = mix(paper, min(lit, vec3(1.)), weight);
}`;
