// Build-time CAD topology analysis. This module is never shipped to the viewer.
export function recoverCadScreen(T, geometry) {
  const position = geometry.getAttribute('position'), index = geometry.index;
  const parent = new Int32Array(position.count), welded = new Map();
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map(v => Math.round(v * 1e5)).join(',');
    const previous = welded.get(key);
    parent[i] = previous ?? i;
    if (previous === undefined) welded.set(key, i);
  }
  function find(i) {
    while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
    return i;
  }
  function join(a, b) { a = find(a); b = find(b); if (a !== b) parent[b] = a; }
  for (let i = 0; i < index.count; i += 3) {
    join(index.getX(i), index.getX(i + 1));
    join(index.getX(i), index.getX(i + 2));
  }
  const counts = new Map();
  for (let i = 0; i < position.count; i++) {
    const root = find(i);
    counts.set(root, (counts.get(root) ?? 0) + 1);
  }
  const [screenRoot, screenVertices] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  if (screenVertices < position.count * .45) throw new Error('Cannot identify the original CAD screen');
  const triangles = [], runs = [];
  for (let i = 0; i < index.count; i += 3) {
    if (find(index.getX(i)) !== screenRoot) continue;
    triangles.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
    const previous = runs.at(-1);
    if (previous && previous[0] + previous[1] === i) previous[1] += 3;
    else runs.push([i, 3]);
  }
  const screen = new T.BufferGeometry();
  screen.setAttribute('position', position);
  screen.setAttribute('normal', geometry.getAttribute('normal'));
  screen.setIndex(triangles);
  screen.computeBoundingBox();
  return { geometry: screen, runs, screenVertices, triangles: triangles.length / 3, connectedSolids: counts.size };
}
