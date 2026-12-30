// Règles de calcul, sans interface. Les montants sont en centimes (entiers).
// Une opération : { id, group, kind:'in'|'out'|'save'|'plan', type:'once'|'monthly', name, amount,
//                   start:'AAAA-MM', end:'AAAA-MM'|null, skip:[mois], overrides:{mois:{name,amount}} }
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Logic = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const YM = /^\d{4}-(0[1-9]|1[0-2])$/;
  // 'plan' : dépense prévue, pas encore faite. Elle ne compte ni dans les sorties ni dans le solde.
  const KINDS = ['in', 'out', 'save', 'plan'];
  const MAX = 99999999999;
  const CURRENCIES = ['EUR', 'CHF', 'CAD', 'USD', 'GBP', 'XOF', 'MAD'];

  const COLORS = {
    // Années : 9 couleurs en arc-en-ciel, y0 pour 2027, puis on recommence.
    y0: '#5f74e6', y1: '#9a6be0', y2: '#dc68b4', y3: '#e5595f', y4: '#e8843c',
    y5: '#e0b93a', y6: '#5fb85a', y7: '#2fae94', y8: '#35a7d6',
    accent: '#5f74e6', icon: '#798bf2',
    in: '#7485ee', out: '#b8912b', save: '#22a58c', plan: '#b36ad6',
    text: '#f1f1f0', bg: '#161819', panel: '#1b1c1d', side: '#1b1c1d', top: '#212121'
  };
  const yearKey = y => 'y' + (((y - 2027) % 9) + 9) % 9;
  const HEX = /^#[0-9a-f]{6}$/i;
  function luminance(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function contrast(a, b) {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  }
  // Noir ou blanc, selon ce qui se lit le mieux sur la couleur.
  const inkOn = c => contrast(c, '#000000') >= contrast(c, '#ffffff') ? '#000000' : '#ffffff';
  const colors = data => ({ ...COLORS, ...data.settings.colors });

  const ym = (y, m) => `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`;
  function shift(key, n) {
    const [y, m] = key.split('-').map(Number);
    const t = y * 12 + (m - 1) + n;
    return ym(Math.floor(t / 12), (t % 12) + 1);
  }
  let seq = 0;
  const newId = () => Date.now().toString(36) + '-' + (seq++).toString(36).padStart(4, '0') + '-' + Math.random().toString(36).slice(2, 8);

  const empty = () => ({ app: 'komptes', format: 1, settings: { currency: 'EUR', year: null, colors: {} }, items: [] });

  const goodName = n => typeof n === 'string' && n.trim() !== '';
  const goodAmount = a => Number.isInteger(a) && a > 0 && a <= MAX;

  // Montants réels d'une opération prévisionnelle, mois par mois : { mois: [{ id, amount }] }, dans l'ordre de saisie.
  function realOf(i) {
    const real = {};
    if (i.kind === 'plan') return {};
    for (const k of Object.keys(i.real || {}).filter(k => YM.test(k) && Array.isArray(i.real[k])).sort()) {
      const list = i.real[k].filter(e => e && typeof e.id === 'string' && goodAmount(e.amount)).map(e => ({ id: e.id, amount: e.amount }));
      if (list.length) real[k] = list.sort((a, b) => a.id < b.id ? -1 : 1);
    }
    // Mois où le réel est compté sans attendre la fin du mois.
    const settled = [...new Set(Array.isArray(i.settled) ? i.settled : [])].filter(k => YM.test(k)).sort();
    return { ...(Object.keys(real).length ? { real } : {}), ...(settled.length ? { settled } : {}) };
  }

  function normalize(d) {
    if (!d || typeof d !== 'object' || d.app !== 'komptes' || !Array.isArray(d.items)) throw new Error('format inconnu');
    const s = d.settings || {};
    const out = empty();
    if (CURRENCIES.includes(s.currency)) out.settings.currency = s.currency;
    if (Number.isInteger(s.year) && s.year >= 1000 && s.year <= 9999) out.settings.year = s.year;
    for (const [k, v] of Object.entries(s.colors || {}))
      if (Object.hasOwn(COLORS, k) && HEX.test(v)) out.settings.colors[k] = v.toLowerCase();
    for (const i of d.items) {
      if (!i || !KINDS.includes(i.kind) || !['once', 'monthly'].includes(i.type) ||
          !goodName(i.name) || !goodAmount(i.amount) || !YM.test(i.start)) throw new Error('opération invalide');
      const id = typeof i.id === 'string' ? i.id : newId();
      const overrides = {};
      for (const [k, v] of Object.entries(i.overrides || {}))
        if (YM.test(k) && v && goodName(v.name) && goodAmount(v.amount)) overrides[k] = { name: v.name, amount: v.amount };
      out.items.push({
        id, group: typeof i.group === 'string' ? i.group : id,
        kind: i.kind, type: i.kind === 'plan' ? 'once' : i.type, name: i.name.trim(), amount: i.amount, start: i.start,
        end: YM.test(i.end) ? i.end : null,
        skip: (Array.isArray(i.skip) ? i.skip : []).filter(k => YM.test(k)),
        overrides,
        ...realOf(i),
        // Montant estimé, signalé comme tel dans les bilans. Absent quand ce n'est pas le cas.
        ...(i.forecast === true && i.kind !== 'plan' ? { forecast: true } : {}),
        // Sortie venue d'une dépense prévue validée.
        ...(i.wasPlan === true && i.kind === 'out' && i.type === 'once' ? { wasPlan: true } : {}),
        // Une dépense prévue n'a pas de mois ; « start » n'est que celui de sa création.
        ...(i.kind === 'plan' ? { anytime: true } : {})
      });
    }
    return out;
  }

  // « 1 234,56 », « 1.234,56 », « 12.5 » → centimes ; null si ce n'est pas un montant.
  function parseAmount(text) {
    let t = String(text).replace(/[\s\u00a0\u202f'’€$£]/g, '');
    if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(t)) t = t.replace(/\./g, '');
    else if (/^\d{1,3}(,\d{3})+\.\d{1,2}$/.test(t)) t = t.replace(/,/g, '');
    t = t.replace(',', '.');
    if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(t)) return null;
    const [a, b = ''] = t.split('.');
    const cents = Number(a || 0) * 100 + Number(b.padEnd(2, '0'));
    return goodAmount(cents) ? cents : null;
  }

  function occurs(i, key) {
    if (i.type === 'once') return i.start === key;
    return key >= i.start && (!i.end || key <= i.end) && !i.skip.includes(key);
  }

  // Valeur d'une opération pour un mois. Prévisionnelle, elle garde le montant prévu tant que la somme
  // des montants réels ne le dépasse pas. Une fois le mois terminé, ou plus tôt si
  // la case est cochée, seul le réel compte, s'il y en a.
  // « left » est la part encore estimée.
  const current = () => ym(new Date().getFullYear(), new Date().getMonth() + 1);
  function valueAt(i, key) {
    const o = i.overrides[key], planned = o ? o.amount : i.amount;
    const real = (i.forecast && i.real && i.real[key]) || [], spent = real.reduce((s, e) => s + e.amount, 0);
    const closed = key < current(), settled = (i.settled || []).includes(key);
    const amount = !i.forecast ? planned : (closed || settled) && spent ? spent : Math.max(planned, spent);
    return { name: o ? o.name : i.name, planned, real, spent, closed, settled, amount, left: i.forecast ? amount - spent : 0 };
  }

  function month(data, key) {
    const ops = data.items.filter(i => i.kind !== 'plan' && occurs(i, key))
      .map(i => ({ id: i.id, kind: i.kind, type: i.type, forecast: i.forecast === true, wasPlan: i.wasPlan === true, ...valueAt(i, key) }))
      .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'fr'));
    const sum = (f, field = 'amount') => ops.filter(f).reduce((s, o) => s + o[field], 0);
    const income = sum(o => o.kind === 'in'), expense = sum(o => o.kind === 'out');
    const saved = sum(o => o.kind === 'save');
    // Part encore estimée, déjà comprise dans chaque total.
    const [fIn, fOut, fSave] = ['in', 'out', 'save'].map(k => sum(o => o.kind === k, 'left'));
    const forecast = { in: fIn, out: fOut, save: fSave, balance: fIn - fOut - fSave, any: ops.some(o => o.left) };
    // Le solde est ce qui reste une fois les sorties payées et l'épargne mise de côté.
    return { key, ops, income, expense, saved, forecast, balance: income - expense - saved };
  }

  // Tout ce qui a été mis de côté depuis le début, jusqu'au mois donné inclus.
  function savedTotal(data, key, onlyForecast = false) {
    const field = onlyForecast ? 'left' : 'amount';
    let total = 0;
    for (const i of data.items) {
      if (i.kind !== 'save' || (onlyForecast && !i.forecast)) continue;
      if (i.type === 'once') { if (i.start <= key) total += valueAt(i, i.start)[field]; continue; }
      const last = i.end && i.end < key ? i.end : key;
      for (let k = i.start; k <= last; k = shift(k, 1))
        if (occurs(i, k)) total += valueAt(i, k)[field];
    }
    return total;
  }

  // Regroupe les opérations de même nom (sans tenir compte des majuscules).
  function byName(ops, kind) {
    const map = new Map();
    for (const o of ops) {
      if (o.kind !== kind) continue;
      const k = o.name.toLocaleLowerCase('fr');
      if (!map.has(k)) map.set(k, { name: o.name, amount: 0, forecast: 0 });
      map.get(k).amount += o.amount;
      map.get(k).forecast += o.left;
    }
    return [...map.values()].sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'fr'));
  }

  // until : dernier mois à compter ('AAAA-MM'), pour laisser de côté les mois à venir.
  function year(data, y, until = ym(y, 12)) {
    const before = savedTotal(data, ym(y - 1, 12));
    let running = 0, savedRunning = before;
    const keys = Array.from({ length: 12 }, (_, i) => ym(y, i + 1)).filter(k => k <= until);
    const months = keys.map(k => {
      const m = month(data, k);
      running += m.balance;
      savedRunning += m.saved;
      return { ...m, running, savedRunning };
    });
    const income = months.reduce((s, m) => s + m.income, 0);
    const expense = months.reduce((s, m) => s + m.expense, 0);
    const saved = months.reduce((s, m) => s + m.saved, 0);
    const part = k => months.reduce((s, m) => s + m.forecast[k], 0);
    const forecast = { in: part('in'), out: part('out'), save: part('save'), balance: part('balance'), any: months.some(m => m.forecast.any) };
    const active = months.filter(m => m.ops.length).length;
    return { months, income, expense, saved, forecast, savedBefore: before, savedTotal: savedRunning, balance: income - expense - saved, active, ops: months.flatMap(m => m.ops) };
  }

  // Dépenses prévues, avec une estimation de faisabilité à partir du mois donné. Chacune est estimée
  // seule, sans tenir compte des autres : avec le reste du mois, puis avec l'épargne, sinon on
  // cherche le premier mois possible.
  function plans(data, from = current()) {
    const seen = {};
    const means = key => seen[key] = seen[key] || { rest: month(data, key).balance, savings: savedTotal(data, key) };
    const list = data.items.filter(i => i.kind === 'plan')
      .sort((a, b) => a.amount - b.amount || a.name.localeCompare(b.name, 'fr'))
      .map(i => {
        const { rest, savings } = means(from);
        const p = { id: i.id, name: i.name, amount: i.amount, fromSavings: 0, missing: 0, possible: null };
        for (let n = 0, k = from; n <= 60 && !p.possible; n++, k = shift(k, 1)) {
          const m = means(k);
          if (m.rest >= i.amount || m.rest + m.savings >= i.amount) p.possible = k;
        }
        if (!p.possible) return { ...p, status: 'no', missing: i.amount - rest - savings };
        p.fromSavings = i.amount - Math.min(i.amount, Math.max(0, means(p.possible).rest));
        return { ...p, status: p.possible !== from ? 'later' : p.fromSavings ? 'savings' : 'rest' };
      });
    const total = list.reduce((s, p) => s + p.amount, 0);
    const rest = month(data, from).balance, savings = savedTotal(data, from);
    const feasible = list.filter(p => p.possible === from);
    return { list, from, total, rest, savings, margin: rest + savings - total, feasible: feasible.length };
  }

  // La dépense prévue est faite : elle devient une sortie ponctuelle du mois donné.
  function done(data, id, key) {
    const it = data.items.find(i => i.id === id && i.kind === 'plan');
    if (!it) return;
    it.kind = 'out';
    it.start = key;
    it.wasPlan = true;
    delete it.anytime;
  }

  // L'inverse : une sortie ponctuelle quitte les sorties et redevient une dépense prévue.
  function undone(data, id) {
    const it = data.items.find(i => i.id === id && i.kind === 'out' && i.type === 'once');
    if (!it) return;
    it.kind = 'plan';
    it.anytime = true;
    for (const k of ['wasPlan', 'forecast', 'real', 'settled']) delete it[k];
  }

  // Case « prévisionnelle » : inchangée si on ne précise rien.
  function mark(item, forecast) {
    if (forecast === undefined) return;
    if (forecast && item.kind !== 'plan') item.forecast = true; else delete item.forecast;
  }

  function add(data, { kind, type, name, amount, key, forecast = false }) {
    const id = newId();
    data.items.push({ id, group: id, kind, type, name: name.trim(), amount, start: key, end: null, skip: [], overrides: {} });
    mark(data.items[data.items.length - 1], forecast);
    if (kind === 'plan') data.items[data.items.length - 1].anytime = true;
    return id;
  }

  const from = (obj, test) => Object.fromEntries(Object.entries(obj).filter(([k]) => test(k)));

  // Une opération mensuelle modifiée change pour le mois donné et tous les suivants.
  function edit(data, id, key, { name, amount, kind, type, forecast }) {
    const it = data.items.find(i => i.id === id);
    if (!it) return;
    name = name.trim();
    if (it.type === 'once') {
      Object.assign(it, { name, amount, kind: kind || it.kind, type: type || it.type });
      if (it.kind !== 'out' || it.type !== 'once') delete it.wasPlan;
      mark(it, forecast);
      return;
    }
    const cut = test => ({ ...(it.real ? { real: from(it.real, test) } : {}), ...(it.settled ? { settled: it.settled.filter(test) } : {}) });
    for (const g of data.items)
      if (g.group === it.group && g.start >= key) { Object.assign(g, { name, amount, overrides: {} }); mark(g, forecast); }
    if (it.start < key) {
      data.items.push({ ...it, id: newId(), name, amount, start: key, skip: it.skip.filter(k => k >= key), overrides: {}, ...cut(k => k >= key) });
      mark(data.items[data.items.length - 1], forecast);
      it.end = shift(key, -1);
      it.skip = it.skip.filter(k => k < key);
      it.overrides = from(it.overrides, k => k < key);
      Object.assign(it, cut(k => k < key));
    }
  }

  // Montants réels saisis pour un mois.
  function addReal(data, id, key, amount) {
    const it = data.items.find(i => i.id === id);
    if (!it || it.kind === 'plan') return;
    it.real = it.real || {};
    (it.real[key] = it.real[key] || []).push({ id: newId(), amount });
  }
  function removeReal(data, id, key, realId) {
    const it = data.items.find(i => i.id === id);
    if (!it || !it.real || !it.real[key]) return;
    it.real[key] = it.real[key].filter(e => e.id !== realId);
    if (!it.real[key].length) { delete it.real[key]; settle(data, id, key, false); }
    if (!Object.keys(it.real).length) delete it.real;
  }

  // Compter ou non le réel dès maintenant pour un mois.
  function settle(data, id, key, on) {
    const it = data.items.find(i => i.id === id);
    if (!it || it.kind === 'plan') return;
    it.settled = (it.settled || []).filter(k => k !== key).concat(on ? [key] : []);
    if (!it.settled.length) delete it.settled;
  }

  // Montant précédent d'une opération mensuelle, s'il change ce mois-ci ; sinon null.
  function previousAmount(data, id, key) {
    const it = data.items.find(i => i.id === id);
    if (!it || it.type === 'once') return null;
    const group = data.items.filter(i => i.group === it.group);
    const value = (i, k) => i.overrides[k] ? i.overrides[k].amount : i.amount;
    const first = group.reduce((a, g) => g.start < a ? g.start : a, key);
    for (let k = shift(key, -1); k >= first; k = shift(k, -1)) {
      const p = group.find(g => occurs(g, k));
      if (p) return value(p, k) === value(it, key) ? null : value(p, k);
    }
    return null;
  }

  // scope : 'one' (ce mois), 'next' (ce mois et les suivants), 'all' (tous les mois)
  function remove(data, id, key, scope) {
    const it = data.items.find(i => i.id === id);
    if (!it) return;
    if (it.type === 'once') { data.items = data.items.filter(i => i !== it); return; }
    if (scope === 'one') { it.skip.push(key); delete it.overrides[key]; if (it.real) delete it.real[key]; settle(data, id, key, false); return; }
    if (scope === 'all') { data.items = data.items.filter(i => i.group !== it.group); return; }
    data.items = data.items.filter(i => i.group !== it.group || i.start < key);
    if (it.start < key) {
      it.end = shift(key, -1);
      it.skip = it.skip.filter(k => k < key);
      it.overrides = from(it.overrides, k => k < key);
      if (it.real) it.real = from(it.real, k => k < key);
      if (it.settled) it.settled = it.settled.filter(k => k < key);
    }
  }

  function yearHasData(data, y) {
    return data.items.some(i => i.anytime ? false : i.type === 'once' ? i.start.startsWith(String(y))
      : i.start <= ym(y, 12) && (!i.end || i.end >= ym(y, 1)));
  }

  // Années passées qui contiennent quelque chose, dans l'ordre.
  function pastYears(data, now) {
    const first = data.items.reduce((m, i) => i.anytime ? m : Math.min(m, Number(i.start.slice(0, 4))), now);
    const out = [];
    for (let y = first; y < now; y++) if (yearHasData(data, y)) out.push(y);
    return out;
  }

  return { current, yearKey, pastYears, ym, shift, empty, normalize, parseAmount, month, savedTotal, plans, done, undone, byName, year, add, edit, addReal, removeReal, settle, previousAmount, remove, yearHasData, CURRENCIES, COLORS, colors, contrast, inkOn, luminance };
});
