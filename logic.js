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
        overrides,
        // Montant estimé, signalé comme tel dans les bilans. Absent quand ce n'est pas le cas.
        ...(i.forecast === true && i.kind !== 'plan' ? { forecast: true } : {}),
        // Dépense prévue sans mois précis ; « start » n'est alors que le mois de sa création.
        ...(i.anytime === true && i.kind === 'plan' ? { anytime: true } : {})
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
      return { id: i.id, kind: i.kind, type: i.type, name: o ? o.name : i.name, amount: o ? o.amount : i.amount, forecast: i.forecast === true };
    }).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'fr'));
    const sum = f => ops.filter(f).reduce((s, o) => s + o.amount, 0);
    const income = sum(o => o.kind === 'in'), expense = sum(o => o.kind === 'out');
    const saved = sum(o => o.kind === 'save');
    // Part prévisionnelle, déjà comprise dans chaque total.
    const [fIn, fOut, fSave] = ['in', 'out', 'save'].map(k => sum(o => o.kind === k && o.forecast));
    const forecast = { in: fIn, out: fOut, save: fSave, balance: fIn - fOut - fSave, any: ops.some(o => o.forecast) };
    // Le solde est ce qui reste une fois les sorties payées et l'épargne mise de côté.
    return { key, ops, income, expense, saved, forecast, balance: income - expense - saved };
  }

  // Tout ce qui a été mis de côté depuis le début, jusqu'au mois donné inclus.
  function savedTotal(data, key, onlyForecast = false) {
    let total = 0;
    for (const i of data.items) {
      if (i.kind !== 'save' || (onlyForecast && !i.forecast)) continue;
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
      if (!map.has(k)) map.set(k, { name: o.name, amount: 0, forecast: 0 });
      map.get(k).amount += o.amount;
      if (o.forecast) map.get(k).forecast += o.amount;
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

  // Dépenses prévues, avec une estimation de faisabilité. On les prend mois par mois, de la moins
  // chère à la plus chère : chacune puise d'abord dans le reste du mois, puis dans l'épargne, et
  // ce qu'elle utilise n'est plus disponible pour les suivantes.
  // Celles sans mois précis passent en dernier : on cherche le premier mois possible à partir de « now ».
  function plans(data, now = ym(new Date().getFullYear(), new Date().getMonth() + 1)) {
    const items = data.items.filter(i => i.kind === 'plan')
      .sort((a, b) => !!a.anytime - !!b.anytime || (a.anytime ? 0 : a.start.localeCompare(b.start)) || a.amount - b.amount || a.name.localeCompare(b.name, 'fr'));
    const usedRest = {};
    let usedSavings = 0;
    const means = key => ({
      rest: month(data, key).balance - (usedRest[key] || 0),
      savings: savedTotal(data, key) - usedSavings
    });
    const enough = (m, amount) => m.rest >= amount || m.rest + m.savings >= amount;
    const list = items.map(i => {
      if (i.anytime) {
        const here = means(now);
        const p = { id: i.id, name: i.name, amount: i.amount, key: null, ...here, fromSavings: 0, missing: 0, possible: null };
        for (let n = 0, k = now; n <= 60 && !p.possible; n++, k = shift(k, 1)) if (enough(means(k), i.amount)) p.possible = k;
        if (!p.possible) return { ...p, status: 'no', missing: i.amount - here.rest - here.savings };
        const { rest } = means(p.possible), fromRest = Math.min(i.amount, Math.max(0, rest));
        p.fromSavings = i.amount - fromRest;
        usedRest[p.possible] = (usedRest[p.possible] || 0) + fromRest;
        usedSavings += p.fromSavings;
        return { ...p, status: p.possible !== now ? 'later' : p.fromSavings ? 'savings' : 'rest' };
      }
      const { rest, savings } = means(i.start);
      const p = { id: i.id, name: i.name, amount: i.amount, key: i.start, rest, savings, fromSavings: 0, missing: 0, possible: null };
      if (rest + savings < i.amount && rest < i.amount) {
        p.status = 'no';
        p.missing = i.amount - rest - savings;
        for (let n = 1, k = shift(i.start, 1); n <= 60 && !p.possible; n++, k = shift(k, 1)) {
          const m = means(k);
          if (enough(m, i.amount)) p.possible = k;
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
    const keys = [...new Set(items.map(i => i.anytime ? now : i.start))].sort();
    const last = keys[keys.length - 1] || null;
    const total = list.reduce((s, p) => s + p.amount, 0);
    const rest = keys.reduce((s, k) => s + month(data, k).balance, 0);
    const savings = last ? savedTotal(data, last) : 0;
    const feasible = list.filter(p => p.status === 'rest' || p.status === 'savings');
    return { list, keys, last, total, rest, savings, margin: rest + savings - total,
      feasible: feasible.length, feasibleAmount: feasible.reduce((s, p) => s + p.amount, 0) };
  }

  // La dépense prévue est faite : elle devient une sortie ponctuelle de son mois, ou de « now » si elle n'en a pas.
  function done(data, id, now) {
    const it = data.items.find(i => i.id === id && i.kind === 'plan');
    if (!it) return;
    it.kind = 'out';
    if (it.anytime) it.start = now;
    delete it.anytime;
  }

  // Case « prévisionnelle » : inchangée si on ne précise rien.
  function mark(item, forecast) {
    if (forecast === undefined) return;
    if (forecast && item.kind !== 'plan') item.forecast = true; else delete item.forecast;
  }

  function add(data, { kind, type, name, amount, key, forecast = false, anytime = false }) {
    const id = newId();
    data.items.push({ id, group: id, kind, type, name: name.trim(), amount, start: key, end: null, skip: [], overrides: {} });
    mark(data.items[data.items.length - 1], forecast);
    if (anytime && kind === 'plan') data.items[data.items.length - 1].anytime = true;
    return id;
  }

  const from = (obj, test) => Object.fromEntries(Object.entries(obj).filter(([k]) => test(k)));

  // Une opération mensuelle modifiée change pour le mois donné et tous les suivants.
  function edit(data, id, key, { name, amount, kind, type, start, forecast, anytime }) {
    const it = data.items.find(i => i.id === id);
    if (!it) return;
    name = name.trim();
    if (it.type === 'once') {
      Object.assign(it, { name, amount, kind: kind || it.kind, type: type || it.type, start: start || it.start });
      mark(it, forecast);
      if (anytime && it.kind === 'plan') it.anytime = true; else if (anytime === false) delete it.anytime;
      return;
    }
    for (const g of data.items)
      if (g.group === it.group && g.start >= key) { Object.assign(g, { name, amount, overrides: {} }); mark(g, forecast); }
    if (it.start < key) {
      data.items.push({ ...it, id: newId(), name, amount, start: key, skip: it.skip.filter(k => k >= key), overrides: {} });
      mark(data.items[data.items.length - 1], forecast);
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

  return { yearKey, pastYears, ym, shift, empty, normalize, parseAmount, month, savedTotal, plans, done, byName, year, add, edit, previousAmount, remove, yearHasData, CURRENCIES, COLORS, colors, contrast, inkOn, luminance };
});
