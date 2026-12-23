import { createSimplifiedScreen } from './filter-lod.mjs';
import { yStrainerBore } from './filter-fluid.mjs';
export { recoverCadScreen } from './filter-source.mjs';

// Housings and transforms remain CAD-derived. A light cylindrical screen with
// procedural perforations replaces the densely tessellated internal baskets.
export const filterClipShader = `
uniform float uFilterOpen, uFilterKind, uFilterRestore;
uniform mat4 uFilterInverse;
uniform vec2 uFilterCutNormal;
bool filterElbowWindow(vec2 p, float tangentY, float side) {
  // Follow the measured CAD bend all the way to its tangent. A rectangular
  // end at y=.375 used to leave a casing band across the outlet elbow.
  vec2 q = vec2(${yStrainerBore.bendRadius.toFixed(7)} - p.x, side * (p.y - tangentY));
  float angle = clamp(atan(q.y, q.x), 0.0, ${yStrainerBore.angle.toFixed(10)});
  vec2 centerline = ${yStrainerBore.bendRadius.toFixed(7)} * vec2(cos(angle), sin(angle));
  // The CAD outside radius is 51 mm; this 52 mm aperture clears its wall.
  return length(q - centerline) < .052;
}
bool filterOutletNeckWindow(vec2 p) {
  // The -45 degree straight neck is a separate part of the same CAD housing.
  // Continue the opening from the elbow tangent into the basket window.
  vec2 elbowEnd = vec2(${(yStrainerBore.bendRadius*(1-Math.cos(yStrainerBore.angle))).toFixed(10)},
    ${(yStrainerBore.outletTangentY-yStrainerBore.bendRadius*Math.sin(yStrainerBore.angle)).toFixed(10)});
  vec2 q = p - elbowEnd;
  float run = dot(q, vec2(.70710678, -.70710678));
  float across = dot(q, vec2(.70710678));
  // The neck is 151 mm long; the last 9 mm overlaps the basket aperture.
  return run > -.002 && run < .160 && abs(across) < .052;
}
bool filterWindow(vec3 p) {
  if (uFilterKind < .5) {
    return p.z > -.252 && p.z < .354 && dot(p.xy, uFilterCutNormal) > .002 && length(p.xy) < .066;
  }
  vec2 q = p.xy - vec2(.01935, .09301);
  float along = dot(q, vec2(.70710678));
  float across = dot(q, vec2(-.70710678, .70710678));
  bool basket = along > -.025 && along < .330 && abs(across) < .079;
  bool run = abs(p.x) < .052 && p.y > -.045 && p.y < .375;
  bool elbows = filterElbowWindow(p.xy, ${yStrainerBore.inletTangentY.toFixed(7)}, 1.0) ||
    filterElbowWindow(p.xy, ${yStrainerBore.outletTangentY.toFixed(7)}, -1.0);
  return p.z > -.002 && (basket || run || elbows || filterOutletNeckWindow(p.xy));
}
void filterClip(vec3 world) {
  if (uFilterOpen < .5) return;
  bool window = filterWindow((uFilterInverse * vec4(world, 1.0)).xyz);
  if (uFilterRestore > .5 ? !window : window) discard;
}
`;

export function describeInstalledFilters(T, assembly) {
  return [316, 317, 318, 319, 441].map((id, index) => {
    const node = assembly.children.find(part => Number(part.userData.sourceNode) === id);
    if (!node) throw new Error('Installed filter is missing: ' + id);
    node.updateMatrixWorld(true);
    return {
      id, index, node, kind: index === 4 ? 1 : 0,
      name: index === 4 ? 'Y-strainer' : 'Angle filter ' + (index + 1),
      inverse: node.matrixWorld.clone().invert(), sourceMatrix: node.matrixWorld.toArray(),
      open: { value: 0 }, cutNormal: { value: new T.Vector2(0,-1) }, restore: false,
      point: local => new T.Vector3(...local).applyMatrix4(node.matrixWorld)
    };
  });
}

export function createFilterSections(T, filters, appearance) {
  const root = new T.Group();
  root.name = 'Simplified screens at the original CAD filter positions';
  let selected = 0, mask = 0;
  const eye = new T.Vector3();
  const screens = filters.map(filter => {
    let source;
    filter.node.traverse(object => { if (object.isMesh && !source) source = object; });
    const geometry = createSimplifiedScreen(T, filter.profile);
    const screen = { ...filter, screen: true };
    const mesh = new T.Mesh(geometry, appearance.surface(null, 600 + filter.index, null, '#ffffff', screen));
    mesh.name = filter.name + ' simplified perforated screen';
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(source.matrixWorld);
    const lines = new T.LineSegments(new T.EdgesGeometry(geometry, 35), appearance.creases(null, null, screen));
    mesh.add(lines);
    root.add(mesh);
    filter.screen = { geometry, triangles: geometry.index.count/3, originalTriangles: filter.profile.screenTriangles };
    return mesh;
  });
  function setMask(next) {
    if (mask === next) return;
    mask = next;
    filters.forEach((filter, i) => { filter.open.value = (mask >> i) & 1; });
  }
  return {
    root, setMask,
    select(index, open) {
      selected = index;
      setMask(open ? 1 << index : 0);
    },
    face(camera) {
      for (const filter of filters) {
        if (!filter.open.value || filter.kind !== 0) continue;
        eye.copy(camera.position).applyMatrix4(filter.inverse);
        filter.cutNormal.value.set(eye.x, eye.y).normalize();
      }
    },
    snapshot() {
      return {
        selectedFilter: filters[selected].id, sectionOpen: mask !== 0, mask,
        screenGeometry: 'simplified cylinders with procedural perforations', installedFilters: filters.length,
        screenTriangles: filters.map(filter => filter.screen.triangles),
        originalScreenTriangles: filters.map(filter => filter.screen.originalTriangles),
        anchorsUnchanged: filters.every(filter => filter.node.matrixWorld.toArray().every((v, i) => Math.abs(v - filter.sourceMatrix[i]) < 1e-12))
      };
    }
  };
}

export function createFilterLabels(T, stage, filters, assembly, additions = null) {
  const sourceId = new Map(), sourceMeshes = [];
  for (const part of assembly.children) part.traverse(object => {
    if (object.isMesh) { sourceMeshes.push(object); sourceId.set(object, Number(part.userData.sourceNode)); }
  });
  additions?.traverse(object=>{if(object.isMesh){sourceMeshes.push(object);sourceId.set(object,-1);}});
  const occluders = filters.map(filter => sourceMeshes.filter(mesh => sourceId.get(mesh) !== filter.id));
  const ray = new T.Raycaster(), towardViewer = new T.Vector3(), away = new T.Vector3(), origin = new T.Vector3();
  const stats = { visibilityChecks: 0, placements: 0, lastPlacementMs: 0, maxTaskMs: 0, pending: false };
  let placementKey = '', pending = null, generation = 0;
  const defer = globalThis.requestIdleCallback
    ? callback => globalThis.requestIdleCallback(callback,{timeout:200}) : callback => setTimeout(callback,0);
  const cancel = globalThis.cancelIdleCallback
    ? handle => globalThis.cancelIdleCallback(handle) : handle => clearTimeout(handle);
  function cancelPlacement() {
    generation++;
    if(pending!==null)cancel(pending);
    pending=null;stats.pending=false;
  }
  function exposed(point, camera, index, allowed) {
    towardViewer.setFromMatrixColumn(camera.matrixWorld, 2).normalize();
    origin.copy(point).addScaledVector(towardViewer, 10);
    ray.set(origin, away.copy(towardViewer).negate());
    ray.far = 9.997;
    stats.visibilityChecks++;
    const hit = ray.intersectObjects(occluders[index], false)[0];
    return !hit || allowed.includes(sourceId.get(hit.object));
  }
  const overlay = document.createElement('div');
  overlay.className = 'circuit-labels filter-labels';
  overlay.hidden = true;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  overlay.append(svg);
  const labels = ['Inlet', 'Screen', 'Outlet'].map(name => {
    const line = document.createElementNS(svg.namespaceURI, 'path');
    const dot = document.createElementNS(svg.namespaceURI, 'circle');
    const label = document.createElement('span');
    dot.setAttribute('r', '2.4');
    label.className = 'circuit-label filter-label';
    label.textContent = name;
    svg.append(line, dot); overlay.append(label);
    return { name, line, dot, label };
  });
  stage.append(overlay);
  function update(camera, index, shown, section, cameraMoving = false) {
    // Exact assembly raycasts run once after the camera settles, never inside
    // the drag/damping loop. Repeated static frames reuse the placed labels.
    if (!shown || cameraMoving) {
      overlay.hidden=true;placementKey='';cancelPlacement();return;
    }
    const width = stage.clientWidth, height = stage.clientHeight;
    const key = [index,section,width,height,...camera.matrixWorld.elements,...camera.projectionMatrix.elements].join(',');
    if (key===placementKey) return;
    cancelPlacement();overlay.hidden=true;
    placementKey=key;
    const started=performance.now();
    const ticket=generation, iterator=findLabels(camera.clone(),index,section,width,height);
    stats.pending=true;
    function step() {
      if(ticket!==generation)return;
      pending=null;
      const taskStarted=performance.now(), result=iterator.next();
      stats.maxTaskMs=Math.max(stats.maxTaskMs,performance.now()-taskStarted);
      if(!result.done){pending=defer(step);return;}
      commit(result.value,index,width,height);
      overlay.hidden=false;stats.pending=false;
      stats.placements++;stats.lastPlacementMs=performance.now()-started;
    }
    pending=defer(step);
  }
  // Each idle task performs at most one exact ray query. Input can interrupt
  // the work between candidates, and an old camera pose can never commit.
  function* findLabels(camera,index,section,width,height) {
    const filter=filters[index];
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const positions = filter.kind === 0
      ? [[0, 0, -.325], [filter.cutNormal.value.x*.037, filter.cutNormal.value.y*.037, -.020], [0, -.180, .202]]
      : [[.0785, -.080, 0], [.156, .230, .054], [.0785, .470, 0]];
    const allowed = filter.kind === 0
      ? [[filter.id, [320,322,323,324][index], 340], [filter.id], [filter.id, [321,325,326,327][index], 332+index, 328]]
      : [[441,437,439,440], [441], [441,438,436]];
    const eye = camera.position.clone().applyMatrix4(filter.inverse);
    const faceVisible = filter.kind === 0 ? true : eye.z > .03;
    const endpoints = filter.kind === 0 ? [[0,0,-.27],[0,0,.27]] : [[.02,.093,0],[.295,.367,0]];
    const a = filter.point(endpoints[0]).project(camera), b = filter.point(endpoints[1]).project(camera);
    const detail = Math.hypot((a.x-b.x)*width/2, (a.y-b.y)*height/2) > 105;
    const visible = [];
    for (const [i,item] of labels.entries()) {
      const candidates = i === 1 && filter.kind === 0
        ? [-.020,.120,-.160,.220,-.230].map(z => [positions[1][0],positions[1][1],z])
        : [positions[i]];
      let p;
      if (i !== 1 || section && faceVisible && detail) {
        for (const local of candidates) {
          const world = filter.point(local), projected = world.clone().project(camera);
          if (Math.abs(projected.x) > .94 || Math.abs(projected.y) > .94) continue;
          const available=exposed(world,camera,index,allowed[i]);
          yield;
          if (available) { p = projected; break; }
        }
      }
      const hide = !p;
      item.label.hidden = hide;
      item.dot.setAttribute('visibility', hide ? 'hidden' : 'visible');
      item.line.removeAttribute('d');
      if (!hide) visible.push({ ...item, x: (p.x+1)*width/2, y: (1-p.y)*height/2, i });
    }
    return visible;
  }
  function commit(visible,index,width,height) {
    visible.sort((a,b) => a.y-b.y);
    let previous = 8;
    for (let n = 0; n < visible.length; n++) {
      const item = visible[n];
      const y = Math.min(height - (visible.length-n)*24, Math.max(previous+25, item.y));
      const right = index === 4 || index < 2;
      const x = right ? Math.min(width-64, item.x+54) : Math.max(8, item.x-104);
      const end = right ? x-6 : x+48;
      item.label.style.left = x+'px'; item.label.style.top = (y-8)+'px';
      item.line.setAttribute('d', `M${item.x},${item.y} L${end+(item.x-end)*.25},${y} H${end}`);
      item.dot.setAttribute('cx', item.x); item.dot.setAttribute('cy', item.y);
      previous = y;
    }
  }
  return { update, stats };
}
