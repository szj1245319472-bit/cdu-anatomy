import spines from './pipe-spines.json' with { type: 'json' };

export const maxPipeSpans = Math.max(...Object.values(spines).map(spans => spans.length));

export function createPipeFluid(T, assembly, circuits, byPart) {
  const height = assembly.children.length + 1, width = 1 + 3 * maxPipeSpans;
  const data = new Float32Array(width * height * 4);
  const routeIds = new Map(circuits.map((circuit, i) => [circuit.key, i]));
  let bodies = 0, spans = 0;
  for (const [i, node] of assembly.children.entries()) {
    const id = Number(node.userData.sourceNode), runs = spines[id];
    if (!runs) continue;
    const circuit = byPart.get(id);
    const route = routeIds.get(circuit?.key);
    if (route === undefined) throw Error('Missing circuit for pipe ' + id);
    const row = (i + 1) * width * 4;
    data.set([runs.length, route, Number(circuit.hot), Number(circuit.outlet)], row);
    runs.forEach(([ax, ay, az, ra, sa, bx, by, bz, rb, sb], j) => {
      data.set([ax, ay, az, sa, bx, by, bz, sb, ra, rb, 0, 0], row + 4 + j * 12);
    });
    bodies++;
    spans += runs.length;
  }
  const texture = new T.DataTexture(data, width, height, T.RGBAFormat, T.FloatType);
  texture.needsUpdate = true;
  return { texture, routeIds, bodies, spans };
}

export const pipeFluidFragment = `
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
  for (int i = 0; i < ${maxPipeSpans}; i++) {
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
}`;
