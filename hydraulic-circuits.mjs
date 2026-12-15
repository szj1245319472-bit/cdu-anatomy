import { liquidPalette } from './anatomy-liquid.mjs';

const ids = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i);

// Exchanger branches are listed in source pack order 396, 398, 400. Trace
// by mating faces: the lower collector meets the IT outlet via the flow
// meter (444), even though its source weldment is named FACILITY, HX OUTPUT.
export const routes = [
  {
    key: 'primary-in', name: 'Primary in', route: 'From facility', id: 241, axis: 'z',
    ink: '#285c9b', row: 'lower', branches: [410, 417, 403],
    parts: [...ids(238, 242), ...ids(342, 346), 403, 404, 405, 407, 408, 410, 411, 412, 414, 415,
      417, 418, 419, 421, 422, ...ids(436, 441), 443, 447]
  },
  {
    key: 'primary-out', name: 'Primary out', route: 'To facility', id: 251, axis: 'z',
    ink: '#3c6896', row: 'upper', branches: [358, 356, 348],
    parts: [244, 245, 246, 247, 249, 250, 251, 348, 356, 358, 360, 361, 362, 364, 365, 366, 370, 371,
      380, 381, 382, 384, 385, 386, 388, 389, 390, 392, 393, 394]
  },
  {
    key: 'secondary-in', name: 'Secondary in', route: 'From IT load', id: 268, axis: 'y',
    ink: '#a74427', row: 'upper', branches: [351, 350, 349],
    parts: [0, 1, 2, ...ids(253, 257), ...ids(259, 261), ...ids(263, 265), ...ids(267, 269), 271, 272, 274, 275,
      ...ids(277, 280), ...ids(294, 335), 338, 339, 340, ...ids(349, 354), ...ids(367, 369), ...ids(372, 378),
      445, 446, 448, 449, 724, 725, 726]
  },
  {
    key: 'secondary-out', name: 'Secondary out', route: 'To IT load', id: 289, axis: 'y',
    ink: '#815a20', row: 'lower', branches: [203, 208, 198],
    parts: [198, 200, 201, 203, 205, 206, 208, 210, 211, ...ids(213, 216), 218, 219, 220, 222,
      ...ids(224, 227), 229, ...ids(231, 234), 236, ...ids(282, 292), 444]
  }
];

function matingFace(T, node, upper) {
  const body = new T.Box3().setFromObject(node);
  const faceY = upper ? body.min.y : body.max.y;
  const rim = new T.Box3(), sample = new T.Vector3();
  node.traverse(object => {
    if (!object.isMesh) return;
    const position = object.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      sample.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld);
      if (Math.abs(sample.y - faceY) < .001) rim.expandByPoint(sample);
    }
  });
  if (rim.isEmpty()) throw Error('Missing exchanger mating face for ' + node.name);
  return rim.getCenter(new T.Vector3()).setY(faceY);
}

export function locateCircuits(T, assembly, cores) {
  const source = new Map(assembly.children.map(node => [Number(node.userData.sourceNode), node]));
  const byPart = new Map();
  const circuits = routes.map(route => {
    const box = new T.Box3().setFromObject(source.get(route.id));
    const point = box.getCenter(new T.Vector3());
    point[route.axis] = box.max[route.axis];
    const ports = route.branches.map((partId, i) => ({
      partId, coreId: cores[i].id, point: matingFace(T, source.get(partId), route.row === 'upper')
    }));
    const [side, direction] = route.key.split('-');
    const hot = side === 'secondary', outlet = direction === 'out';
    const pipeColor = liquidPalette[side][outlet ? 'outlet' : 'inlet'];
    const circuit = { ...route, point, ports, hot, outlet, pipeColor };
    for (const id of route.parts) {
      if (!source.has(id) || byPart.has(id)) throw Error('Invalid CAD pipe assignment for ' + id);
      byPart.set(id, circuit);
    }
    return circuit;
  });
  const hotIn = circuits.find(circuit => circuit.key === 'secondary-in');
  const coldIn = circuits.find(circuit => circuit.key === 'primary-in');
  for (const [i, core] of cores.entries()) {
    const inletZ = hotIn.ports[i].point.z;
    const turnZ = core.center.z - Math.sign(inletZ - core.center.z) * core.windowHalf.x;
    core.axialEnds = new T.Vector2(turnZ, inletZ);
    core.primaryInletZ = coldIn.ports[i].point.z;
  }
  return { circuits, byPart };
}
