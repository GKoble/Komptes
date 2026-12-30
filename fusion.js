// Fusion des données entre cet appareil et le compte Google, sans interface ni réseau.
// Les données sont vues comme une table { identifiant: texte }, une entrée par opération,
// plus une entrée « reglages » (devise et couleurs). L'année affichée reste propre à l'appareil.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./logic.js'));
  else root.Fusion = factory(root.Logic);
})(typeof self !== 'undefined' ? self : this, function (L) {
  const SETTINGS = 'reglages', PREFIX = 'op_';
  const sorted = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a < b ? -1 : 1));
  const keyOf = id => PREFIX + encodeURIComponent(id);
  const wrap = (items, settings = {}) => ({ app: 'komptes', items, settings });
  const itemText = i => JSON.stringify({ ...i, skip: [...new Set(i.skip)].sort(), overrides: sorted(i.overrides) });
  const settingsText = s => JSON.stringify({ currency: s.currency, colors: sorted(s.colors) });

  function toMap(data) {
    const map = { [SETTINGS]: settingsText(data.settings) };
    for (const i of data.items) map[keyOf(i.id)] = itemText(i);
    return map;
  }

  // Met une entrée reçue sous sa forme habituelle ; null si elle est illisible.
  function clean(key, text) {
    try {
      const v = JSON.parse(text);
      if (key === SETTINGS) return settingsText(L.normalize(wrap([], v)).settings);
      const [item] = L.normalize(wrap([v])).items;
      return keyOf(item.id) === key ? itemText(item) : null;
    } catch { return null; }
  }

  function toData(map, year) {
    const items = Object.keys(map).filter(k => k !== SETTINGS).sort().map(k => JSON.parse(map[k]));
    const data = L.normalize(wrap(items, map[SETTINGS] ? JSON.parse(map[SETTINGS]) : {}));
    data.settings.year = year;
    return data;
  }

  // Changements pour passer de a à b : { clé: texte, ou null pour supprimer }.
  function diff(a, b) {
    const ops = {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)]))
      if (a[k] !== b[k]) ops[k] = b[k] === undefined ? null : b[k];
    return ops;
  }
  function apply(map, ops) {
    const out = { ...map };
    for (const [k, v] of Object.entries(ops)) if (v === null) delete out[k]; else out[k] = v;
    return out;
  }

  // Montants réels vus comme une table { "mois/identifiant": montant }, et retour.
  // « mois/ » sans identifiant : la case « compter le réel dès maintenant » est cochée.
  const flat = i => Object.fromEntries([
    ...Object.entries(i.real || {}).flatMap(([k, list]) => list.map(e => [k + '/' + e.id, e.amount])),
    ...(i.settled || []).map(k => [k + '/', 1])
  ]);
  function withReal(item, table) {
    const { real, settled, ...rest } = item, out = {}, early = [];
    for (const p of Object.keys(table).sort()) {
      const k = p.slice(0, 7);
      if (p.length === 8) { early.push(k); continue; }
      (out[k] = out[k] || []).push({ id: p.slice(8), amount: table[p] });
    }
    return itemText(L.normalize(wrap([{ ...rest, real: out, settled: early }])).items[0]);
  }

  // Même opération changée des deux côtés : les montants réels ajoutés de chaque côté sont tous gardés.
  // Pour le reste (nom, montant prévu…), la modification d'ici l'emporte si elle existe.
  function mergeItem(base, local, remote) {
    const [b, l, r] = [base, local, remote].map(x => JSON.parse(x)), bare = i => withReal(i, {});
    const keep = bare(l) !== bare(b) ? l : r;
    return withReal(keep, apply(flat(r), diff(flat(b), flat(l))));
  }

  // Deux appareils hors ligne ont pu changer la même opération mensuelle à des mois différents :
  // chaque montant s'arrête alors quand le suivant commence, pour ne rien compter deux fois.
  function repair(map) {
    const out = { ...map }, groups = {};
    for (const k of Object.keys(out)) {
      if (k === SETTINGS) continue;
      const i = JSON.parse(out[k]);
      if (i.type === 'monthly') (groups[i.group] = groups[i.group] || []).push([k, i]);
    }
    for (const g of Object.values(groups)) {
      const table = Object.assign({}, ...g.map(([, i]) => flat(i)));
      g.sort(([a, x], [b, y]) => x.start.localeCompare(y.start) || (a < b ? -1 : 1));
      for (let n = 0; n < g.length - 1; n++) {
        const [k, i] = g[n], next = g[n + 1][1].start;
        if (i.start === next) delete out[k];
        else if (!i.end || i.end >= next) out[k] = itemText({ ...i, end: L.shift(next, -1) });
      }
      // Chaque montant réel va à l'opération qui couvre son mois.
      if (g.length > 1 && Object.keys(table).length) {
        const left = g.filter(([k]) => out[k]).map(([k]) => [k, JSON.parse(out[k])]);
        for (const [k, i] of left) out[k] = withReal(i, Object.fromEntries(Object.entries(table).filter(([p]) => {
          const m = p.slice(0, 7);
          return (left.find(([, x]) => m >= x.start && (!x.end || m <= x.end)) || [])[0] === k;
        })));
      }
    }
    return out;
  }

  // base : dernier état commun. Ce qui a changé ici depuis s'ajoute à ce qui a changé ailleurs.
  // Une modification l'emporte toujours sur une suppression.
  function merge(base, local, remote) {
    const out = { ...remote };
    for (const [k, v] of Object.entries(diff(base, local))) {
      if (v !== null) out[k] = k !== SETTINGS && base[k] && remote[k] && remote[k] !== base[k] ? mergeItem(base[k], v, remote[k]) : v;
      else if (remote[k] === base[k]) delete out[k];
    }
    return repair(out);
  }

  const count = map => Object.keys(map).filter(k => k !== SETTINGS).length;
  return { toMap, toData, clean, diff, apply, merge, repair, count };
});
