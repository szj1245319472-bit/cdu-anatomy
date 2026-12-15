import { routes } from './hydraulic-circuits.mjs';
import { liquidPalette } from './anatomy-liquid.mjs';

const pumps = ['pump-1', 'pump-2'];
const bank = ['filter-1', 'filter-2', 'filter-3', 'filter-4'];
const pipes = routes.map(route => route.key);
const rows = [
  { key: 'exchanger', name: 'Plate heat exchanger' },
  { key: 'pumps', name: 'Pumps', members: pumps, names: ['Pump 1', 'Pump 2'] },
  { key: 'bank', name: 'Angle filters', members: bank, names: bank.map((_, i) => 'Filter ' + (i + 1)) },
  { key: 'strainer', name: 'Y-strainer' },
  { key: 'pipes', name: 'Pipe flow', members: pipes, names: routes.map(route => route.name) },
  { key: 'tanks', name: 'Expansion tank labels' }
];
const all = rows.flatMap(row => row.members ?? [row.key]);

export function initialEffects() {
  return new Set(['exchanger', ...pumps, ...bank, 'strainer']);
}

// Bit positions follow the installed order in describeInstalledPumps / Filters.
// Pipe names remain keyed to the CAD circuit definitions, including returns.
export function overviewPlan(selection) {
  const mask = keys => keys.reduce((result, key, i) => selection.has(key) ? result | (1 << i) : result, 0);
  const pumpMask = mask(pumps), filterMask = mask([...bank, 'strainer']);
  const heat = selection.has('exchanger'), labels = selection.has('tanks');
  const routes = pipes.filter(key => selection.has(key));
  return { heat, pumpMask, filterMask, routes, labels, animated: !!(heat || pumpMask || filterMask || routes.length) };
}

export function createEffectControls(panel, selection, onChange) {
  const list = panel.querySelector('#effect-list');
  const enable = panel.querySelector('#effects-on'), disable = panel.querySelector('#effects-off');
  const inputs = [];
  let busy = true;
  function set(keys, checked) {
    for (const key of keys) {
      if (checked) selection.add(key);
      else selection.delete(key);
    }
    sync();
    onChange(overviewPlan(selection));
  }
  function checkbox(parent, key, name, keys = [key]) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.dataset.effect = key;
    input.setAttribute('aria-controls', 'stage');
    input.addEventListener('change', () => set(keys, input.checked));
    label.append(input);
    if (pipes.includes(key)) {
      const [side, direction] = key.split('-');
      const sample = document.createElement('i');
      sample.style.backgroundColor = liquidPalette[side][direction === 'in' ? 'inlet' : 'outlet'];
      label.append(sample);
    }
    label.append(name);
    parent.append(label);
    const item = { input, keys };
    inputs.push(item);
    return item;
  }
  for (const { key, name, members, names } of rows) {
    const row = document.createElement('div');
    row.className = 'effect-row';
    list.append(row);
    const item = checkbox(row, key, name, members);
    if (!members) continue;
    const button = document.createElement('button');
    const children = document.createElement('div');
    children.id = 'effects-' + key;
    children.className = 'effect-members';
    children.hidden = true;
    children.setAttribute('role', 'group');
    children.setAttribute('aria-label', name);
    button.type = 'button';
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', children.id);
    button.addEventListener('click', () => {
      children.hidden = !children.hidden;
      button.setAttribute('aria-expanded', String(!children.hidden));
    });
    row.append(button);
    list.append(children);
    members.forEach((id, i) => checkbox(children, id, names[i]));
    Object.assign(item, { button, name });
  }
  enable.onclick = () => set(all, true);
  disable.onclick = () => set(all, false);
  function sync() {
    panel.querySelector('#tank-key').hidden = !selection.has('tanks');
    for (const { input, keys, button, name } of inputs) {
      const count = keys.filter(key => selection.has(key)).length;
      input.checked = count === keys.length;
      input.indeterminate = count > 0 && !input.checked;
      input.disabled = busy;
      if (button) {
        button.textContent = count + ' / ' + keys.length;
        button.setAttribute('aria-label', name + ' options, ' + count + ' of ' + keys.length + ' on');
      }
    }
    enable.disabled = busy || selection.size === all.length;
    disable.disabled = busy || !selection.size;
  }
  sync();
  return { setBusy(value) { busy = value; sync(); } };
}
