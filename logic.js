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
  const newId = () => Date.now().toString(36) + '-' + (seq++).toString(36) + '-' + Math.random().toString(36).slice(2, 8);

  const empty = () => ({ app: 'komptes', format: 1, settings: { currency: 'EUR', year: null, colors: {} }, items: [] });

  const goodName = n => typeof n === 'string' && n.trim() !== '';
  const goodAmount = a => Number.isInteger(a) && a > 0 && a <= MAX;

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
        overrides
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

  function month(data, key) {
    const ops = data.items.filter(i => i.kind !== 'plan' && occurs(i, key)).map(i => {
      const o = i.overrides[key];
      return { id: i.id, kind: i.kind, type: i.type, name: o ? o.name : i.name, amount: o ? o.amount : i.amount };
    }).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'fr'));
    const sum = f => ops.filter(f).reduce((s, o) => s + o.amount, 0);
    const income = sum(o => o.kind === 'in'), expense = sum(o => o.kind === 'out');
    const saved = sum(o => o.kind === 'save');
    // Le solde est ce qui reste une fois les sorties payées et l'épargne mise de côté.
    return { key, ops, income, expense, saved, balance: income - expense - saved };
  }

  // Tout ce qui a été mis de côté depuis le début, jusqu'au mois donné inclus.
  function savedTotal(data, key) {
    let total = 0;
    for (const i of data.items) {
      if (i.kind !== 'save') continue;
      if (i.type === 'once') { if (i.start <= key) total += i.amount; continue; }
      const last = i.end && i.end < key ? i.end : key;
      for (let k = i.start; k <= last; k = shift(k, 1))
        if (occurs(i, k)) total += i.overrides[k] ? i.overrides[k].amount : i.amount;
    }
    return total;
  }

  // Regroupe les opérations de même nom (sans tenir compte des majuscules).
  function byName(ops, kind) {
    const map = new Map();
    for (const o of ops) {
      if (o.kind !== kind) continue;
      const k = o.name.toLocaleLowerCase('fr');
      if (!map.has(k)) map.set(k, { name: o.name, amount: 0 });
      map.get(k).amount += o.amount;
    }
    return [...map.values()].sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'fr'));
  }

  function year(data, y) {
    const before = savedTotal(data, ym(y - 1, 12));
    let running = 0, savedRunning = before;
    const months = Array.from({ length: 12 }, (_, i) => {
      const m = month(data, ym(y, i + 1));
      running += m.balance;
      savedRunning += m.saved;
      return { ...m, running, savedRunning };
    });
    const income = months.reduce((s, m) => s + m.income, 0);
    const expense = months.reduce((s, m) => s + m.expense, 0);
    const saved = months.reduce((s, m) => s + m.saved, 0);
    const active = months.filter(m => m.ops.length).length;
    return { months, income, expense, saved, savedBefore: before, savedTotal: savedRunning, balance: income - expense - saved, active, ops: months.flatMap(m => m.ops) };
  }

  // Dépenses prévues, avec une estimation de faisabilité. On les prend mois par mois, de la moins
  // chère à la plus chère : chacune puise d'abord dans le reste du mois, puis dans l'épargne, et
  // ce qu'elle utilise n'est plus disponible pour les suivantes.
  function plans(data) {
    const items = data.items.filter(i => i.kind === 'plan')
      .sort((a, b) => a.start.localeCompare(b.start) || a.amount - b.amount || a.name.localeCompare(b.name, 'fr'));
    const usedRest = {};
    let usedSavings = 0;
    const means = key => ({
      rest: month(data, key).balance - (usedRest[key] || 0),
      savings: savedTotal(data, key) - usedSavings
    });
    const list = items.map(i => {
      const { rest, savings } = means(i.start);
      const p = { id: i.id, name: i.name, amount: i.amount, key: i.start, rest, savings, fromSavings: 0, missing: 0, possible: null };
      if (rest + savings < i.amount && rest < i.amount) {
        p.status = 'no';
        p.missing = i.amount - rest - savings;
        for (let n = 1, k = shift(i.start, 1); n <= 60 && !p.possible; n++, k = shift(k, 1)) {
          const m = means(k);
          if (m.rest >= i.amount || m.rest + m.savings >= i.amount) p.possible = k;
        }
        return p;
      }
      p.status = rest >= i.amount ? 'rest' : 'savings';
      const fromRest = Math.min(i.amount, Math.max(0, rest));
      p.fromSavings = i.amount - fromRest;
      usedRest[i.start] = (usedRest[i.start] || 0) + fromRest;
      usedSavings += p.fromSavings;
      return p;
    });
    const keys = [...new Set(items.map(i => i.start))];
    const last = keys[keys.length - 1] || null;
    const total = list.reduce((s, p) => s + p.amount, 0);
    const rest = keys.reduce((s, k) => s + month(data, k).balance, 0);
    const savings = last ? savedTotal(data, last) : 0;
    const feasible = list.filter(p => p.status !== 'no');
    return { list, keys, last, total, rest, savings, margin: rest + savings - total,
      feasible: feasible.length, feasibleAmount: feasible.reduce((s, p) => s + p.amount, 0) };
  }

  // La dépense prévue est faite : elle devient une sortie ponctuelle de son mois.
  function done(data, id) {
    const it = data.items.find(i => i.id === id && i.kind === 'plan');
    if (it) it.kind = 'out';
  }

  function add(data, { kind, type, name, amount, key }) {
    const id = newId();
    data.items.push({ id, group: id, kind, type, name: name.trim(), amount, start: key, end: null, skip: [], overrides: {} });
    return id;
  }

  const from = (obj, test) => Object.fromEntries(Object.entries(obj).filter(([k]) => test(k)));

  // Une opération mensuelle modifiée change pour le mois donné et tous les suivants.
  function edit(data, id, key, { name, amount, kind, type, start }) {
    const it = data.items.find(i => i.id === id);
    if (!it) return;
    name = name.trim();
    if (it.type === 'once') {
      Object.assign(it, { name, amount, kind: kind || it.kind, type: type || it.type, start: start || it.start });
      return;
    }
    for (const g of data.items)
      if (g.group === it.group && g.start >= key) Object.assign(g, { name, amount, overrides: {} });
    if (it.start < key) {
      data.items.push({ ...it, id: newId(), name, amount, start: key, skip: it.skip.filter(k => k >= key), overrides: {} });
      it.end = shift(key, -1);
      it.skip = it.skip.filter(k => k < key);
      it.overrides = from(it.overrides, k => k < key);
    }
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
    if (scope === 'one') { it.skip.push(key); delete it.overrides[key]; return; }
    if (scope === 'all') { data.items = data.items.filter(i => i.group !== it.group); return; }
    data.items = data.items.filter(i => i.group !== it.group || i.start < key);
    if (it.start < key) {
      it.end = shift(key, -1);
      it.skip = it.skip.filter(k => k < key);
      it.overrides = from(it.overrides, k => k < key);
    }
  }

  function yearHasData(data, y) {
    return data.items.some(i => i.type === 'once' ? i.start.startsWith(String(y))
      : i.start <= ym(y, 12) && (!i.end || i.end >= ym(y, 1)));
  }

  // Années passées qui contiennent quelque chose, dans l'ordre.
  function pastYears(data, now) {
    const first = data.items.reduce((m, i) => Math.min(m, Number(i.start.slice(0, 4))), now);
    const out = [];
    for (let y = first; y < now; y++) if (yearHasData(data, y)) out.push(y);
    return out;
  }

  return { yearKey, pastYears, ym, shift, empty, normalize, parseAmount, month, savedTotal, plans, done, byName, year, add, edit, previousAmount, remove, yearHasData, CURRENCIES, COLORS, colors, contrast, inkOn, luminance };
});
