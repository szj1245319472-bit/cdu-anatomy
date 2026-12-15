/*!
 MIT License
 
 Copyright (c) 2026 Ryan
 
 Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
 
 The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
 
 THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
// Adapted from the shared GLSL, Process Pump and Turbofan ground run
// in anatomy-figures@0.1.0. The section geometry is specific to the CDU.
export const liquidPalette = {
  primary: { inlet: '#4384c7', outlet: '#a3c7ec', reflection: '#eef3f8' },
  secondary: { inlet: '#df693c', outlet: '#efc57a', reflection: '#fff3e3' }
};

export const anatomyLiquid = `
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
}`;

// Turbofan jet shear rolls, warped density and the light-theme energy ink.
// The caller supplies an exchanger-local field that dies away in the cool passage.
export const turbofanWake = `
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
}`;
