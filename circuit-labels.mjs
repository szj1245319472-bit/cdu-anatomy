export function createCircuitLabels(T, stage, circuits, cores) {
  const overlay = document.createElement('div');
  overlay.className = 'circuit-labels';
  overlay.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  overlay.append(svg);

  function makeLabel(circuit, point, port) {
    const line = document.createElementNS(svg.namespaceURI, 'path');
    const dot = document.createElementNS(svg.namespaceURI, 'circle');
    dot.setAttribute('r', port ? '2.8' : '2');
    const label = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = circuit.name;
    label.className = port ? 'circuit-label exchanger-port' : 'circuit-label external-port';
    label.dataset.route = circuit.key;
    label.append(name);
    if (port) {
      label.dataset.core = port.coreId;
    } else {
      const route = document.createElement('span');
      route.textContent = circuit.route;
      label.append(route);
    }
    line.style.stroke = dot.style.stroke = label.style.color = circuit.ink;
    svg.append(line, dot);
    overlay.append(label);
    return { circuit, point, port, line, dot, label, x: 0, y: 0 };
  }

  const external = circuits.map(circuit => makeLabel(circuit, circuit.point));
  const exchanger = circuits.flatMap(circuit => circuit.ports.map(port => makeLabel(circuit, port.point, port)));
  stage.append(overlay);

  const direction = new T.Vector3(), projected = new T.Vector3();
  const clamp = T.MathUtils.clamp;
  const margin = 8, textWidth = 88;

  function place(item, right, x, top) {
    const start = x + (right ? -textWidth : textWidth);
    const y = top + 8;
    const elbow = start + (item.x - start) * .38;
    item.label.classList.toggle('on-right', right);
    item.label.style.left = x + 'px';
    item.label.style.top = top + 'px';
    item.label.hidden = false;
    item.line.setAttribute('d', `M${start},${y} H${elbow} L${item.x},${item.y}`);
    item.dot.setAttribute('cx', item.x);
    item.dot.setAttribute('cy', item.y);
    item.dot.setAttribute('visibility', 'visible');
  }

  function externalColumn(group, right, width, height) {
    if (!group.length) return;
    group.sort((a, b) => a.y - b.y);
    const stride = 32;
    const average = group.reduce((sum, item) => sum + item.y, 0) / group.length;
    const top = clamp(average - 10 - (group.length - 1) * stride / 2, margin, height - group.length * stride - margin);
    group.forEach((item, index) => place(item, right, right ? width - margin : margin, top + index * stride));
  }

  function update(camera, trace) {
    const width = stage.clientWidth, height = stage.clientHeight;
    if (!width || !height) return;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    camera.getWorldDirection(direction).negate();
    const inFrame = item => {
      projected.copy(item.point).project(camera);
      item.x = (projected.x + 1) * width / 2;
      item.y = (1 - projected.y) * height / 2;
      return Math.abs(projected.x) < .98 && Math.abs(projected.y) < .98;
    };
    const selected = item => trace === 'off' || trace === 'all' || item.circuit.key === trace;
    for (const item of [...external, ...exchanger]) {
      item.label.hidden = true;
      item.line.removeAttribute('d');
      item.dot.setAttribute('visibility', 'hidden');
    }

    const externalVisible = external.filter(item => direction[item.circuit.axis] >= -.06 && inFrame(item));
    const primary = externalVisible.filter(item => item.circuit.axis === 'z');
    const secondary = externalVisible.filter(item => item.circuit.axis === 'y');
    const meanX = group => group.reduce((sum, item) => sum + item.x, 0) / group.length;
    const primaryRight = !primary.length || !secondary.length || meanX(primary) >= meanX(secondary);
    externalColumn(primary.filter(selected), primaryRight, width, height);
    externalColumn(secondary.filter(selected), !primaryRight, width, height);

    // The fitting pairs are at one end of the bank. Use the nearer outer
    // pack when orbiting, and keep the same pack in the end-on preset.
    if (direction.z <= .15) return;
    const core = direction.x > .065 ? cores[0] : cores[2];
    for (const row of ['upper', 'lower']) {
      const pair = exchanger.filter(item => item.port.coreId === core.id && item.circuit.row === row);
      pair.forEach(inFrame);
      pair.sort((a, b) => a.x - b.x);
      pair.forEach((item, index) => {
        if (!selected(item) || !inFrame(item)) return;
        const right = index === 1, reach = width < 425 ? 111 : 136;
        const x = right ? Math.min(width - margin, item.x + reach) : Math.max(margin, item.x - reach);
        place(item, right, x, clamp(item.y + (row === 'upper' ? -15 : 1), margin, height - 18));
      });
    }
  }

  return { update, element: overlay };
}
