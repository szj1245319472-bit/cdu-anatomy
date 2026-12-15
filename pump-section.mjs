// The casing and its mounting transform are supplied CAD. These internal parts
// illustrate the mechanism inside that envelope.
export const pumpClipShader = `
uniform float uPumpOpen;
uniform float uPumpSide;
uniform mat4 uPumpInverse;
void pumpClip(vec3 world) {
  if (uPumpOpen < .5) return;
  vec3 p = (uPumpInverse * vec4(world, 1.0)).xyz;
  bool head = p.z > -.083 && p.z < .101 && p.x * uPumpSide > -.035 && p.y > -.158 && p.y < .198;
  bool neck = p.z > -.266 && p.z < -.082 && p.x * uPumpSide > -.025 && abs(p.y) < .059;
  if (head || neck) discard;
}
`;

function vane(T, angle) {
  const inside = [], outside = [], segments = 20;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, radius = .036 + .075 * t;
    const a = angle - .87 * t;
    inside.push(new T.Vector2(Math.cos(a) * radius, Math.sin(a) * radius));
    outside.push(new T.Vector2(Math.cos(a + .042) * radius, Math.sin(a + .042) * radius));
  }
  const shape = new T.Shape([...inside, ...outside.reverse()]);
  const geometry = new T.ExtrudeGeometry(shape, { depth: .026, bevelEnabled: true, bevelSize: .0006, bevelThickness: .0006, bevelSegments: 2, steps: 1 });
  geometry.translate(0, 0, -.062);
  return geometry;
}

function scrollWall(T) {
  const inner = [], outer = [], segments = 100;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, angle = Math.PI * .5 + Math.PI * 2 * t;
    const radius = .123 + .021 * t;
    inner.push(new T.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius));
    outer.push(new T.Vector2(Math.cos(angle) * (radius + .009), Math.sin(angle) * (radius + .009)));
  }
  const shape = new T.Shape([...outer, ...inner.reverse()]);
  const geometry = new T.ExtrudeGeometry(shape, { depth: .044, bevelEnabled: false, steps: 1 });
  geometry.translate(0, 0, -.080);
  return geometry;
}

export function describeInstalledPumps(T, assembly) {
  return [428, 434].map((id, index) => {
    const node = assembly.children.find(part => Number(part.userData.sourceNode) === id);
    if (!node) throw new Error('Installed pump is missing: ' + id);
    node.updateMatrixWorld(true);
    return {
      id, index, node, name: 'Pump ' + (index + 1), side: index === 0 ? -1 : 1,
      inverse: node.matrixWorld.clone().invert(),
      sourceMatrix: node.matrixWorld.toArray(), open: { value: 0 },
      point: local => new T.Vector3(...local).applyMatrix4(node.matrixWorld)
    };
  });
}

export function createPumpSections(T, pumps, appearance) {
  const root = new T.Group();
  root.name = 'Illustrative internals at the installed pump positions';
  const rotorScene = new T.Scene();
  const rotors = [];
  let selected = 0, mask = 0, version = 0, angle = 0;
  const interiors = pumps.map(pump => {
    const interior = new T.Group();
    interior.name = pump.name + ' installed section';
    interior.matrixAutoUpdate = false;
    interior.matrix.copy(pump.node.matrixWorld);
    const carrier = new T.Group();
    carrier.name = pump.name + ' rotating assembly at the source position';
    carrier.matrixAutoUpdate = false;
    carrier.matrix.copy(pump.node.matrixWorld);
    const rotor = new T.Group();
    rotor.name = pump.name + ' impeller and shaft';
    carrier.add(rotor);
    rotorScene.add(carrier);
    rotors.push(carrier);
    let key = 480 + pump.index * 40;
    function add(name, geometry, tint = '#ffffff', moving = false) {
      const mesh = new T.Mesh(geometry, appearance.surface(null, key++, null, tint));
      mesh.name = name;
      const lines = new T.LineSegments(new T.EdgesGeometry(geometry, 32), appearance.creases());
      lines.name = name + ' feature edges';
      mesh.add(lines);
      (moving ? rotor : interior).add(mesh);
      return mesh;
    }
    function cylinder(name, radius, length, z, tint, moving = false) {
      const geometry = new T.CylinderGeometry(radius, radius, length, 80);
      geometry.rotateX(Math.PI / 2);
      geometry.translate(0, 0, z);
      return add(name, geometry, tint, moving);
    }
    cylinder('Recessed casing wall', .145, .005, -.082, '#d4d6d3');
    add('Volute wall', scrollWall(T), '#f3f1eb');
    cylinder('Impeller back shroud', .113, .006, -.066, '#f3f1eb', true);
    for (let blade = 0; blade < 7; blade++) {
      add('Illustrative impeller vane ' + (blade + 1), vane(T, blade * Math.PI * 2 / 7), '#f5f1e7', true);
    }
    const hub = new T.LatheGeometry([
      [0,-.065],[.032,-.065],[.035,-.055],[.027,-.043],[.018,-.023],[.012,-.017],[0,-.017]
    ].map(([radius,z]) => new T.Vector2(radius,z)), 80);
    hub.rotateX(Math.PI / 2);
    add('Tapered impeller hub', hub, '#e6e5df', true);
    cylinder('Motor shaft', .018, .248, -.155, '#dddfdc', true);
    cylinder('Shaft collar', .028, .016, -.215, '#ecece7', true);
    const keyway = new T.BoxGeometry(.002, .004, .072);
    keyway.translate(.018, 0, -.177);
    add('Shaft rotation reference', keyway, '#a7aca8', true);
    cylinder('Shaft seal seat', .031, .012, -.110, '#e1e3df');
    const rim = new T.RingGeometry(.109, .115, 100);
    rim.translate(0, 0, -.034);
    add('Impeller outer rim', rim, '#e6dfcf', true);
    interior.visible = false;
    carrier.visible = false;
    root.add(interior);
    return interior;
  });
  function setMask(next) {
    if (mask === next) return;
    mask = next;
    version++;
    pumps.forEach((pump, i) => {
      const open = Boolean(mask & (1 << i));
      pump.open.value = Number(open);
      interiors[i].visible = rotors[i].visible = open;
    });
  }
  return {
    root, rotorScene,
    get enabled() { return mask !== 0; },
    get version() { return version; },
    get angle() { return angle; },
    setMask,
    select(index, open) {
      selected = index;
      setMask(open ? 1 << index : 0);
    },
    update(clock) {
      const next = clock * 1.05;
      if (next === angle) return false;
      angle = next;
      for (const carrier of rotors) carrier.children[0].rotation.z = angle;
      version++;
      return mask !== 0;
    },
    snapshot() {
      return {
        selectedPump: pumps[selected].id, sectionOpen: mask !== 0, mask, angle, dynamicVersion: version,
        internalGeometry: 'illustrative', installedPumps: pumps.length,
        anchorsUnchanged: pumps.every(pump => pump.node.matrixWorld.toArray().every((v, i) => Math.abs(v - pump.sourceMatrix[i]) < 1e-12))
      };
    }
  };
}

export function createPumpLabels(T, stage, pumps) {
  const overlay = document.createElement('div');
  overlay.className = 'circuit-labels pump-labels';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  overlay.append(svg);
  const definitions = [
    { name: 'Suction', position: [0, 0, .1], right: true },
    { name: 'Discharge', position: [0, .225, 0], right: true },
    { name: 'Impeller', position: [-.076, .035, -.035], right: true, internal: true },
    { name: 'Shaft', position: [-.012, 0, -.180], right: false, internal: true }
  ];
  const labels = definitions.map(definition => {
    const line = document.createElementNS(svg.namespaceURI, 'path');
    const dot = document.createElementNS(svg.namespaceURI, 'circle');
    const label = document.createElement('span');
    dot.setAttribute('r', '2.4');
    line.style.stroke = dot.style.stroke = '#7c8387';
    label.className = 'circuit-label pump-label';
    label.textContent = definition.name;
    svg.append(line, dot);
    overlay.append(label);
    return { ...definition, line, dot, label };
  });
  stage.append(overlay);

  function update(camera, index, shown, section) {
    overlay.hidden = !shown;
    if (!shown) return;
    const pump = pumps[index], width = stage.clientWidth, height = stage.clientHeight;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const view = camera.position.clone().applyMatrix4(pump.inverse);
    const internalsVisible = view.x * pump.side > .05 || view.z > .05;
    const top = pump.point([0, .14, -.04]).project(camera);
    const bottom = pump.point([0, -.14, -.04]).project(camera);
    const detail = Math.abs(top.y - bottom.y) * height / 2 > 100;
    const visible = [];
    for (const item of labels) {
      const local = [...item.position];
      if (item.internal) local[0] = Math.abs(local[0]) * pump.side;
      const p = pump.point(local).project(camera);
      const hide = Math.abs(p.x) > .96 || Math.abs(p.y) > .96 || item.internal && (!section || !internalsVisible || !detail);
      item.label.hidden = hide;
      item.dot.setAttribute('visibility', hide ? 'hidden' : 'visible');
      item.line.removeAttribute('d');
      if (hide) continue;
      visible.push({ ...item, x: (p.x + 1) * width / 2, y: (1 - p.y) * height / 2 });
    }
    for (const right of [false, true]) {
      const column = visible.filter(item => item.right === right).sort((a, b) => a.y - b.y);
      let previous = 4;
      for (const item of column) {
        const y = Math.min(height - (column.length - column.indexOf(item)) * 23, Math.max(previous + 23, item.y));
        const x = right ? Math.min(width - 76, item.x + 62) : Math.max(8, item.x - 126);
        const end = right ? x - 6 : x + 61;
        item.label.style.left = x + 'px';
        item.label.style.top = (y - 8) + 'px';
        item.line.setAttribute('d', `M${item.x},${item.y} L${end + (item.x - end) * .3},${y} H${end}`);
        item.dot.setAttribute('cx', item.x);
        item.dot.setAttribute('cy', item.y);
        previous = y;
      }
    }
  }
  return { update };
}
