const $ = s => document.querySelector(s);
const L = window.Logic;
const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const SHORT = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];
const CUR = { EUR: 'Euro (€)', CHF: 'Franc suisse (CHF)', CAD: 'Dollar canadien ($)', USD: 'Dollar américain ($)', GBP: 'Livre sterling (£)', XOF: 'Franc CFA (F)', MAD: 'Dirham marocain (MAD)' };
const KIND = {
  in: { one: 'Entrée', title: "Nouvelle entrée d'argent", hint: 'Salaire, remboursement…' },
  out: { one: 'Sortie', title: "Nouvelle sortie d'argent", hint: 'Loyer, courses…' },
  save: { one: 'Épargne', title: 'Nouvelle épargne', hint: 'Livret A, vacances…' },
  plan: { one: 'Dépense prévue', title: 'Nouvelle dépense prévue', hint: 'Vélo, voyage…' }
};
// Demande aux gestionnaires de mots de passe d'ignorer les champs de saisie.
const NO_FILL = 'data-1p-ignore data-bwignore="true" data-lpignore="true" data-form-type="other"';
const CHECK = '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.500l4 4 8-9"/></svg>';
const ALERT = '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3l7.500 13.500h-15zM10 8.500v3.500M10 14.200v.1"/></svg>';
const CROSS = '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 5l10 10M15 5L5 15"/></svg>';
const EDIT = '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3 17l.8-3.800L13.500 3.500l3 3L6.800 16.200z"/></svg>';
const BIN = '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.500 5.500h13M8 5.500V3h4v2.500M5 5.500l.8 11.500h8.400L15 5.500M8.500 9v4.500M11.500 9v4.500"/></svg>';

const RESET = '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4v4.500h4.500M4.300 8.500A6.500 6.500 0 1 1 3.600 12"/></svg>';
const COLOR_NAMES = {
  side: 'Barre de gauche', accent: 'Boutons de validation', top: 'Bandeau du haut',
  in: 'Entrées', bg: 'Fond de la page', out: 'Sorties', panel: 'Cadres',
  save: 'Épargne', text: 'Texte', plan: 'Dépenses prévues', icon: 'Icônes du menu'
};

let data, year, view = 'year', yearPage = 0, toastTimer;

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = c => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: data.settings.currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: 2 }).format(c / 100).replace('-', '−').replace(/\u202f/g, '\u00a0');
const signed = c => (c > 0 ? '+' : '') + fmt(c);
const pct = (a, b) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: a / b < 0.1 ? 1 : 0 }).format(a / b * 100) + ' %';
const neg = c => c < 0 ? ' neg' : '';
const key = () => L.ym(year, view);
const monthName = k => { const [y, m] = k.split('-'); return MONTHS[m - 1].toLowerCase() + ' ' + y; };

function applyColors() {
  const c = L.colors(data), root = document.documentElement, light = L.luminance(c.panel) > 0.35;
  for (const k of ['accent', 'icon', 'in', 'out', 'save', 'plan', 'bg', 'panel', 'side', 'top']) root.style.setProperty('--' + k, c[k]);
  root.style.setProperty('--ink', c.text);
  root.style.setProperty('--year', c[L.yearKey(year)]);
  root.style.setProperty('--on-year', L.inkOn(c[L.yearKey(year)]));
  root.style.setProperty('--on-accent', L.inkOn(c.accent));
  root.style.setProperty('--bad', light ? '#b3261e' : '#f08080');
  root.style.setProperty('--good', light ? '#1a7f4b' : '#4cc38a');
  root.style.setProperty('--warnc', light ? '#9a6200' : '#e5b454');
  root.style.colorScheme = light ? 'light' : 'dark';
  $('meta[name=theme-color]').content = c.top;
}

function persist() {
  const r = window.store.save(data);
  if (!r.ok) toast("L'enregistrement a échoué : " + r.error);
  window.sync.localChanged();
}

// Applique un changement, l'enregistre et propose de l'annuler.
function change(message, fn) {
  const before = JSON.stringify(data);
  fn();
  persist(); render();
  toast(message, () => { data = JSON.parse(before); persist(); render(); });
}

function toast(msg, undo) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button>Annuler</button>' : ''}`;
  t.hidden = false;
  if (undo) t.querySelector('button').onclick = () => { t.hidden = true; undo(); };
  else t.style.paddingRight = '';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 7000 : 5000);
}

/* ---------- Navigation ---------- */
// La page affichée est dans l'adresse (#3, #prevues…) : le bouton Retour du navigateur fonctionne.
const NAMED = { year: 'annee', plans: 'prevues', notes: 'patch-notes', settings: 'reglages' };
const toHash = v => '#' + (NAMED[v] || v);
function fromHash() {
  const h = location.hash.slice(1), n = Number(h);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : Object.keys(NAMED).find(k => NAMED[k] === h) || 'year';
}
function go(v) {
  toggleMenu(false);
  if (location.hash === toHash(v)) show(v); else location.hash = toHash(v);
}
function show(v) { view = v; if ($('#dlg').open) $('#dlg').close(); render(); $('#main').scrollTop = 0; }
function toggleMenu(open) {
  $('#sidebar').classList.toggle('open', open);
  $('#shade').hidden = !open;
  $('#menu').setAttribute('aria-expanded', open);
}

function renderSide() {
  $('#yearlabel').textContent = year;
  $('#tabs').innerHTML = `<button class="full" data-view="year">Année complète</button><button class="full" data-view="plans">Dépenses prévues</button>` +
    MONTHS.map((m, i) => `<button data-view="${i + 1}">${m}</button>`).join('');
  document.querySelectorAll('#tabs button, #foot button').forEach(b => {
    const on = b.dataset.view === String(view);
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
}

// Années proposées : les années passées seulement si elles contiennent quelque chose, puis toutes les suivantes.
function yearList() {
  const now = new Date().getFullYear(), past = [...new Set([...L.pastYears(data, now), ...(year < now ? [year] : [])])].sort((a, b) => a - b);
  return { at: k => k < past.length ? past[k] : now + k - past.length, index: y => y < now ? past.indexOf(y) : past.length + y - now };
}
function renderYears() {
  const { at } = yearList(), c = L.colors(data);
  const years = Array.from({ length: 12 }, (_, i) => at(yearPage + i)).filter(y => y <= 9999);
  $('#yearpop').innerHTML = `<div class="yhead"><button class="ico" data-step="-12" aria-label="Années précédentes"${yearPage ? '' : ' disabled'}>‹</button>${years[0]} – ${years[years.length - 1]}<button class="ico" data-step="12" aria-label="Années suivantes"${years[years.length - 1] < 9999 ? '' : ' disabled'}>›</button></div>
    <div class="ygrid">${years.map(y =>
      `<button data-year="${y}" style="--c:${c[L.yearKey(y)]};--on:${L.inkOn(c[L.yearKey(y)])}" class="${y === year ? 'on ' : ''}${L.yearHasData(data, y) ? 'has' : ''}"${y === year ? ' aria-current="true"' : ''}>${y}</button>`).join('')}</div>`;
}
function toggleYears(open) {
  $('#yearpop').hidden = !open;
  $('#yearbtn').setAttribute('aria-expanded', open);
  if (open) { yearPage = Math.floor(yearList().index(year) / 12) * 12; renderYears(); }
}

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (e.target.closest('#menu')) return toggleMenu(!$('#sidebar').classList.contains('open'));
  if (e.target.id === 'shade') return toggleMenu(false);
  if (e.target.closest('#yearbtn')) return toggleYears($('#yearpop').hidden);
  if (b && b.dataset.step) {
    yearPage = Math.max(0, yearPage + Number(b.dataset.step));
    return renderYears();
  }
  if (b && b.dataset.year) {
    year = Number(b.dataset.year);
    data.settings.year = year;
    toggleYears(false); persist();
    if (typeof view === 'string' && view !== 'year') go('year'); else render();
    $('#yearbtn').focus();
    return;
  }
  if (!e.target.closest('#yearpop')) toggleYears(false);
  if (!b) return;
  if (b.dataset.go) go(b.dataset.go);
  else if (b.dataset.view) go(/^\d+$/.test(b.dataset.view) ? Number(b.dataset.view) : b.dataset.view);
  else if (b.dataset.add) openForm(b.dataset.add);
  else if (b.dataset.edit) openForm(null, b.dataset.edit);
  else if (b.dataset.del) askDelete(b.dataset.del);
  else if (b.dataset.done) markDone(b.dataset.done);
  else if (b.dataset.undone) markUndone(b.dataset.undone);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') toggleMenu(false); if (e.key === 'Escape' && !$('#yearpop').hidden) { toggleYears(false); $('#yearbtn').focus(); } });

/* ---------- Pages ---------- */
function render() {
  applyColors();
  $('#tip').hidden = true;
  renderSide();
  $('#actions').innerHTML = '';
  if (view === 'year') renderYear();
  else if (view === 'plans') renderPlans();
  else if (view === 'notes') renderNotes();
  else if (view === 'settings') renderSettings();
  else renderMonth();
}

// Rappel, sous un total, de sa part prévisionnelle.
const est = c => c ? `<small class="est">Dont ${fmt(c)} prévisionnels</small>` : '';
const estBalance = x => x.forecast.any ? `<small class="est">Hors prévisionnel : ${signed(x.balance - x.forecast.balance)}</small>` : '';

function split(ops, total, title, note = '') {
  const all = L.byName(ops, 'out');
  const rows = all.length > 8 ? [...all.slice(0, 7), { name: `Autres (${all.length - 7})`, amount: all.slice(7).reduce((s, r) => s + r.amount, 0), forecast: all.slice(7).reduce((s, r) => s + r.forecast, 0) }] : all;
  const max = Math.max(...rows.map(r => r.amount), 1);
  return `<section class="panel split"><h2>${title}${note ? `<em>${note}</em>` : ''}</h2>${rows.length
    ? `<div class="bars">${rows.map(r => `<div class="bar"><div><span>${esc(r.name)}</span><span class="num">${fmt(r.amount)} · ${pct(r.amount, total)}</span></div><u style="width:${r.amount / max * 100}%">${r.forecast ? `<s style="width:${r.forecast / r.amount * 100}%"></s>` : ''}</u>${r.forecast ? `<small>${r.forecast === r.amount ? 'Prévisionnel' : `Dont ${fmt(r.forecast)} prévisionnels`}</small>` : ''}</div>`).join('')}</div>`
    : `<div class="empty">Rien à répartir pour l'instant.</div>`}</section>`;
}

function renderMonth() {
  const k = key(), m = L.month(data, k), prevKey = L.shift(k, -1), prev = L.month(data, prevKey);
  $('#title').textContent = `${MONTHS[view - 1]} ${year}`;
  $('#actions').innerHTML = `<button class="btn" data-add="in"><i class="in"></i><span><span class="long">Ajouter une </span><span class="cap">entrée</span></span></button><button class="btn" data-add="out"><i class="out"></i><span><span class="long">Ajouter une </span><span class="cap">sortie</span></span></button><button class="btn" data-add="save"><i class="save"></i><span><span class="long">Ajouter une </span><span class="cap">épargne</span></span></button>`;
  const vs = (a, b) => !prev.ops.length ? '&nbsp;' : a === b ? `Comme en ${monthName(prevKey)}` : `${signed(a - b)} par rapport à ${MONTHS[prevKey.slice(5) - 1].toLowerCase()}`;
  const changed = o => {
    const was = L.previousAmount(data, o.id, k);
    return was === null ? '' : `<small class="was">Montant modifié ce mois-ci, avant : ${fmt(was)}</small>`;
  };
  // Les dépenses prévues ont leur propre cadre, dans le mois en cours et les mois à venir. Elles ne sont pas comptées.
  const planned = k >= thisMonth() ? L.plans(data, k).list : [];
  const plannedPanel = `<section class="panel"><h2><i class="plan"></i>Dépenses prévues<em class="num">${fmt(planned.reduce((s, p) => s + p.amount, 0))}</em></h2>${planned.map(p => `
      <div class="op planned"><div><strong title="${esc(p.name)}">${esc(p.name)}</strong>${verdict(p, true)}</div><span class="num">${fmt(p.amount)}</span>${planButtons(p)}</div>`).join('')}
      <p class="hint">Pas encore dépensées, donc pas comptées dans le mois.</p></section>`;
  const list = (kind, title, none, addLabel) => {
    const ops = m.ops.filter(o => o.kind === kind);
    return `<section class="panel"><h2><i class="${kind}"></i>${title}<em class="num">${fmt({ in: m.income, out: m.expense, save: m.saved }[kind])}</em></h2>${ops.length ? ops.map(o => `
      <div class="op"><div><strong title="${esc(o.name)}">${esc(o.name)}</strong><small>${o.wasPlan ? '<span class="chip plan">Dépense prévue</span>' : o.type === 'once' ? 'Ponctuelle' : 'Mensuelle'}${o.forecast ? '<span class="chip">Prévisionnelle</span>' : ''}</small>${o.spent ? `<small class="real">${fmt(o.spent)} ${REAL[o.kind].done} sur ${fmt(o.planned)} prévus</small><u class="mini ${o.kind}"><s style="width:${Math.min(100, o.spent / o.planned * 100)}%"></s></u>` : ''}${changed(o)}</div>
      <span class="num">${fmt(o.amount)}</span>
      ${o.wasPlan ? `<button class="ico" data-undone="${o.id}" title="Remettre dans les dépenses prévues" aria-label="Remettre ${esc(o.name)} dans les dépenses prévues">${RESET}</button>` : ''}<button class="ico" data-edit="${o.id}" title="Modifier" aria-label="Modifier ${esc(o.name)}">${EDIT}</button><button class="ico" data-del="${o.id}" title="Supprimer" aria-label="Supprimer ${esc(o.name)}">${BIN}</button></div>`).join('')
      : `<div class="empty"><p>${none}</p><button class="btn" data-add="${kind}">${addLabel}</button></div>`}</section>`;
  };
  const parts = split(m.ops, m.expense, 'Répartition des sorties', m.income && m.expense ? pct(m.expense, m.income) + ' des entrées' : '');
  $('#main').innerHTML = `<div class="wrap">
    <div class="kpis">
      <div><span>Solde du mois</span><b class="${neg(m.balance)}">${signed(m.balance)}</b><small>${vs(m.balance, prev.balance)}</small>${estBalance(m)}</div>
      <div><span><i class="in"></i>Entrées</span><b>${fmt(m.income)}</b><small>${vs(m.income, prev.income)}</small>${est(m.forecast.in)}</div>
      <div><span><i class="out"></i>Sorties</span><b>${fmt(m.expense)}</b><small>${vs(m.expense, prev.expense)}</small>${est(m.forecast.out)}</div>
      <div><span><i class="save"></i>Épargne</span><b>${fmt(m.saved)}</b><small>${vs(m.saved, prev.saved)}</small>${est(m.forecast.save)}</div>
      <div><span>Total épargné</span><b>${fmt(L.savedTotal(data, k))}</b><small>Jusqu'à fin ${MONTHS[view - 1].toLowerCase()}</small>${est(L.savedTotal(data, k, true))}</div>
    </div>
    <div class="cols">
      ${list('in', "Entrées d'argent", 'Aucune entrée ce mois-ci.', 'Ajouter une entrée')}
      ${list('out', "Sorties d'argent", 'Aucune sortie ce mois-ci.', 'Ajouter une sortie')}
      ${list('save', 'Épargne', 'Aucune épargne ce mois-ci.', 'Ajouter une épargne')}
    </div>
    ${planned.length ? `<div class="cols two">${plannedPanel}${parts}</div>` : parts}</div>`;
}

const planButtons = (p, text) => `<button class="${text ? 'btn slim' : 'ico'}" data-done="${p.id}" title="C'est fait : ajouter aux sorties" aria-label="C'est fait : ajouter ${esc(p.name)} aux sorties">${text ? "C'est fait" : CHECK}</button><button class="ico" data-edit="${p.id}" title="Modifier" aria-label="Modifier ${esc(p.name)}">${EDIT}</button><button class="ico" data-del="${p.id}" title="Supprimer" aria-label="Supprimer ${esc(p.name)}">${BIN}</button>`;

// short : version courte, pour la liste d'un mois.
function verdict(p, short) {
  const possible = p.possible ? monthName(p.possible) : '';
  const [icon, long, brief] = {
    rest: [CHECK, 'Faisable ce mois-ci avec le reste du mois', 'Faisable ce mois-ci'],
    savings: [ALERT, `Faisable ce mois-ci en prenant ${fmt(p.fromSavings)} sur l'épargne`, "Faisable avec l'épargne"],
    later: [ALERT, `Possible en ${possible} à ce rythme`, `Possible en ${possible}`],
    no: [CROSS, `Pas faisable, il manque ${fmt(p.missing)}`, `Il manque ${fmt(p.missing)}`]
  }[p.status];
  return `<div class="verdict v-${p.status}">${icon}<span>${short ? brief : long}</span></div>`;
}

function renderPlans() {
  const p = L.plans(data);
  $('#title').textContent = 'Dépenses prévues';
  $('#actions').innerHTML = `<button class="btn" data-add="plan"><i class="plan"></i><span><span class="long">Ajouter une </span><span class="cap">dépense prévue</span></span></button>`;
  if (!p.list.length) {
    $('#main').innerHTML = `<div class="wrap"><section class="panel empty"><p>Aucune dépense prévue. Ajoute ce que tu aimerais acheter : Komptes compare le prix à ton épargne et à ce qu'il te reste dans le mois.</p><button class="btn go" data-add="plan">Ajouter une dépense prévue</button></section></div>`;
    return;
  }
  const n = p.list.length, max = Math.max(p.total, p.rest, p.savings, 1), restLabel = `Reste de ${monthName(p.from)}`;
  const bar = (cls, name, v) => `<div class="bar ${cls}"><div><span>${name}</span><span class="num">${fmt(v)}</span></div><u style="width:${Math.max(0, v) / max * 100}%"></u></div>`;
  $('#main').innerHTML = `<div class="wrap">
    <div class="kpis">
      <div><span><i class="plan"></i>Total prévu</span><b>${fmt(p.total)}</b><small>${n} dépense${n > 1 ? 's' : ''} prévue${n > 1 ? 's' : ''}</small></div>
      <div><span>Faisables</span><b>${p.feasible} sur ${n}</b><small>Chacune prise séparément</small></div>
      <div><span>${restLabel}</span><b class="${neg(p.rest)}">${fmt(p.rest)}</b><small>Après sorties et épargne</small></div>
      <div><span><i class="save"></i>Total épargné</span><b>${fmt(p.savings)}</b><small>Jusqu'à fin ${monthName(p.from)}</small></div>
      <div><span>Marge après achats</span><b class="${neg(p.margin)}">${signed(p.margin)}</b><small>Reste + épargne − total prévu</small></div>
    </div>
    <section class="panel"><h2>Est-ce faisable ?</h2>
      <table class="plans"><thead><tr><th>Dépense</th><th>Prix</th><th>Estimation</th><th></th></tr></thead>
      <tbody>${p.list.map(i => `<tr><td><strong>${esc(i.name)}</strong></td><td class="num">${fmt(i.amount)}</td><td>${verdict(i)}</td><td>${planButtons(i, true)}</td></tr>`).join('')}</tbody></table>
      <p class="hint">Chaque dépense est estimée seule, à partir du mois en cours, sans tenir compte des autres. La marge après achats, elle, les compte toutes.</p></section>
    <section class="panel"><h2>Comparaison</h2><div class="compare">${bar('plan', 'Total prévu', p.total)}${bar('rest', restLabel, p.rest)}${bar('save', 'Total épargné', p.savings)}</div></section></div>`;
}

const thisMonth = L.current;

// Depuis un mois, la dépense s'ajoute à ce mois ; depuis l'onglet des dépenses prévues, au mois en cours.
function markDone(id) {
  const it = data.items.find(i => i.id === id), k = typeof view === 'number' ? key() : thisMonth();
  change(`« ${it.name} » ajouté aux sorties de ${monthName(k)}.`, () => L.done(data, id, k));
}

function markUndone(id) {
  const it = data.items.find(i => i.id === id);
  change(`« ${it.name} » remis dans les dépenses prévues.`, () => L.undone(data, id));
}

function renderYear() {
  const y = L.year(data, year, thisMonth());
  $('#title').textContent = `Année complète ${year}`;
  // Seuls le mois en cours et les mois passés comptent dans le bilan.
  if (!y.months.length) {
    $('#main').innerHTML = `<div class="wrap"><section class="panel empty"><p>${year} n'a pas encore commencé. Le bilan annuel compte seulement le mois en cours et les mois passés : il se remplira à partir de janvier ${year}.</p><p>Tu peux déjà préparer les mois à venir dans leurs onglets.</p><button class="btn go" data-view="1">Ouvrir janvier</button></section></div>`;
    return;
  }
  const last = MONTHS[y.months.length - 1], partial = y.months.length < 12;
  const td = (c, f) => `<td class="num">${fmt(c)}${f ? `<small>dont ${fmt(f)} prév.</small>` : ''}</td>`;
  const cell = c => `<td class="num${neg(c)}">${signed(c)}</td>`;
  $('#main').innerHTML = `<div class="wrap">
    ${partial ? `<p class="period">${y.months.length === 1 ? `Bilan de janvier ${year}, mois en cours.` : `Bilan de janvier à ${last.toLowerCase()} ${year}, mois en cours compris.`} Les mois à venir ne sont pas comptés.</p>` : ''}
    <div class="kpis">
      <div><span>Solde de l'année</span><b class="${neg(y.balance)}">${signed(y.balance)}</b><small>${y.active ? 'Après sorties et épargne' : '&nbsp;'}</small>${estBalance(y)}</div>
      <div><span><i class="in"></i>Entrées</span><b>${fmt(y.income)}</b><small>${y.active ? fmt(Math.round(y.income / y.active)) + ' par mois en moyenne' : '&nbsp;'}</small>${est(y.forecast.in)}</div>
      <div><span><i class="out"></i>Sorties</span><b>${fmt(y.expense)}</b><small>${y.active ? fmt(Math.round(y.expense / y.active)) + ' par mois en moyenne' : '&nbsp;'}</small>${est(y.forecast.out)}</div>
      <div><span><i class="save"></i>Épargne</span><b>${fmt(y.saved)}</b><small>${y.active ? fmt(Math.round(y.saved / y.active)) + ' par mois en moyenne' : '&nbsp;'}</small>${est(y.forecast.save)}</div>
      <div><span>Total épargné</span><b>${fmt(y.savedTotal)}</b><small>${y.savedBefore ? `Dont ${fmt(y.savedBefore)} avant ${year}` : `Jusqu'à fin ${last.toLowerCase()}`}</small>${est(L.savedTotal(data, y.months[y.months.length - 1].key, true))}</div>
    </div>
    ${y.active ? '' : `<section class="panel empty"><p>Aucune opération ${partial ? `jusqu'ici ` : ''}en ${year}. Ouvre un mois à gauche pour ajouter une entrée, une sortie ou une épargne.</p><button class="btn go" data-view="1">Ouvrir janvier</button></section>`}
    <section class="panel"><h2>Mois par mois<span class="legend"><span><i class="in"></i>Entrées</span><span><i class="out"></i>Sorties</span><span><i class="save"></i>Épargne</span>${y.forecast.any ? '<span><i class="hatch"></i>Prévisionnel</span>' : ''}</span></h2><div class="chart" id="chart"></div></section>
    <section class="panel"><h2>Total épargné</h2><div class="chart small" id="chart2"></div></section>
    <div class="cols two">
      <section class="panel"><h2>Détail des mois</h2><div class="scroll"><table><thead><tr><th>Mois</th><th>Entrées</th><th>Sorties</th><th>Épargne</th><th>Solde</th></tr></thead>
        <tbody>${y.months.map((m, i) => `<tr data-m="${i + 1}" class="${m.ops.length ? '' : 'none'}"><td><button data-view="${i + 1}">${MONTHS[i]}</button></td>${td(m.income, m.forecast.in)}${td(m.expense, m.forecast.out)}${td(m.saved, m.forecast.save)}${cell(m.balance)}</tr>`).join('')}</tbody>
        <tfoot><tr><td>Total</td>${td(y.income, y.forecast.in)}${td(y.expense, y.forecast.out)}${td(y.saved, y.forecast.save)}${cell(y.balance)}</tr></tfoot></table></div></section>
      ${split(y.ops, y.expense, "Répartition des sorties de l'année")}
    </div></div>`;
  document.querySelectorAll('tr[data-m]').forEach(r => r.addEventListener('click', e => { if (!e.target.closest('button')) go(Number(r.dataset.m)); }));
  const draw = () => { if ($('#chart')) { drawChart(y, $('#chart'), false); drawChart(y, $('#chart2'), true); } };
  draw();
  new ResizeObserver(draw).observe($('#chart'));
}

// Barres par mois, ou courbe du total épargné (savings).
function drawChart(y, box, savings) {
  const pad = getComputedStyle(box), W = box.clientWidth - parseFloat(pad.paddingLeft) * 2, H = box.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom);
  if (W < 50) return;
  const top = Math.max(...y.months.flatMap(m => savings ? [m.savedRunning] : [m.income, m.expense, m.saved])) / 100 || 100;
  const raw = top / 4, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].find(s => s * p >= raw) * p;
  const max = step * Math.ceil(top / step - 1e-9);
  const axis = v => new Intl.NumberFormat('fr-FR', { notation: v >= 1e6 ? 'compact' : 'standard', maximumFractionDigits: 2 }).format(v).replace(/\u202f/g, '\u00a0');
  const x0 = 24 + axis(max).length * 8, y0 = savings ? 28 : 12, yb = H - 28, col = (W - x0) / 12, bw = Math.max(3, Math.min(24, (col - (col < 40 ? 8 : 16)) / 3)), narrow = col < 40;
  const Y = v => yb - v / max * (yb - y0);
  // La part prévisionnelle est hachurée, en haut de la barre.
  const bar = (x, c, cls, f) => {
    const h = yb - Y(c / 100); if (h <= 0) return '';
    const r = Math.min(4, h, bw / 2);
    const real = f ? yb - Y((c - f) / 100) : 0;
    return `<path style="fill:${f ? `url(#h-${cls})` : `var(--${cls})`}" d="M${x} ${yb}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>${real > 0 ? `<rect style="fill:var(--${cls})" x="${x}" y="${yb - real}" width="${bw}" height="${real}"/>` : ''}`;
  };
  let s = savings ? '' : `<defs>${['in', 'out', 'save'].map(k => `<pattern id="h-${k}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" style="fill:var(--${k});opacity:.25"/><rect width="3" height="6" style="fill:var(--${k})"/></pattern>`).join('')}</defs>`;
  for (let v = 0; v <= max + step / 1000; v += step) s += `<line class="${v ? 'grid' : 'base'}" x1="${x0}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${x0 - 12}" y="${Y(v) + 5}" text-anchor="end">${axis(v)}</text>`;
  if (savings) {
    const pts = y.months.map((m, i) => [x0 + col * (i + .5), Y(m.savedRunning / 100)]);
    const line = pts.map(p => p.join(' ')).join('L'), last = pts[pts.length - 1], far = pts.length > 10;
    if (y.savedTotal) s += `<path d="M${pts[0][0]} ${yb}L${line}L${last[0]} ${yb}z" style="fill:var(--save);opacity:.12"/><path d="M${line}" style="fill:none;stroke:var(--save);stroke-width:2;stroke-linejoin:round"/>
      ${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4" style="fill:var(--save);stroke:var(--panel);stroke-width:2"/>`).join('')}
      <text class="end" x="${far ? W - 4 : Math.max(last[0], x0 + 45)}" y="${last[1] - 12}" text-anchor="${far ? 'end' : 'middle'}">${fmt(y.savedTotal)}</text>`;
  }
  // Les 12 mois restent sur l'axe ; ceux à venir sont vides.
  for (let i = y.months.length; i < 12; i++) s += `<text x="${x0 + col * (i + .5)}" y="${H - 6}" text-anchor="middle" opacity=".5">${narrow ? MONTHS[i][0] : SHORT[i]}</text>`;
  y.months.forEach((m, i) => {
    const cx = x0 + col * (i + .5);
    s += `<rect class="hit" data-i="${i}" tabindex="0" role="button" aria-label="${MONTHS[i]} : entrées ${fmt(m.income)}, sorties ${fmt(m.expense)}, épargne ${fmt(m.saved)}, total épargné ${fmt(m.savedRunning)}, solde ${signed(m.balance)}" x="${cx - col / 2}" y="${y0}" width="${col}" height="${H - y0}" rx="6"/>
      <g pointer-events="none">${savings ? '' : bar(cx - bw * 1.5 - 2, m.income, 'in', m.forecast.in) + bar(cx - bw / 2, m.expense, 'out', m.forecast.out) + bar(cx + bw / 2 + 2, m.saved, 'save', m.forecast.save)}<text x="${cx}" y="${H - 6}" text-anchor="middle">${narrow ? MONTHS[i][0] : SHORT[i]}</text></g>`;
  });
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${s}</svg>`;
  const tip = $('#tip');
  box.querySelectorAll('.hit').forEach(h => {
    const i = Number(h.dataset.i), m = y.months[i];
    const show = () => {
      tip.innerHTML = savings ? `<b>${MONTHS[i]}</b><div><i class="save"></i>Total épargné<span class="num">${fmt(m.savedRunning)}</span></div><div>Épargne du mois<span class="num">${fmt(m.saved)}</span></div>` : `<b>${MONTHS[i]}</b><div><i class="in"></i>Entrées<span class="num">${fmt(m.income)}</span></div><div><i class="out"></i>Sorties<span class="num">${fmt(m.expense)}</span></div><div><i class="save"></i>Épargne<span class="num">${fmt(m.saved)}</span></div><div>Solde<span class="num${neg(m.balance)}">${signed(m.balance)}</span></div>`;
      const est = savings ? [['save', 'Épargne']] : [['in', 'Entrées'], ['out', 'Sorties'], ['save', 'Épargne']];
      const rows = est.filter(([n]) => m.forecast[n]);
      if (rows.length) tip.innerHTML += `<p>Dont prévisionnel</p>${rows.map(([n, label]) => `<div>${label}<span class="num">${fmt(m.forecast[n])}</span></div>`).join('')}`;
      tip.hidden = false;
      const r = h.getBoundingClientRect(), left = r.right + tip.offsetWidth + 8 > innerWidth ? r.left - tip.offsetWidth - 4 : r.right + 4;
      tip.style.left = left + 'px'; tip.style.top = r.top + 16 + 'px';
    };
    h.onmouseenter = h.onfocus = show;
    h.onmouseleave = h.onblur = () => { tip.hidden = true; };
    h.onclick = () => go(i + 1);
    h.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(i + 1); } };
  });
}

function renderNotes() {
  $('#title').textContent = 'Patch notes';
  $('#main').innerHTML = `<div class="page panel">${window.PATCH_NOTES.map(n => `<article class="note"><b>${n.version}</b><div><h2>${esc(n.title)}</h2><time>${esc(n.date)}</time><ul>${n.notes.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div></article>`).join('')}</div>`;
}

function renderSettings() {
  $('#title').textContent = 'Réglages';
  const row = k => `<div class="color"><label for="c-${k}">${COLOR_NAMES[k]}</label><button class="ico" data-reset="${k}" title="Couleur d'origine" aria-label="Couleur d'origine : ${COLOR_NAMES[k]}">${RESET}</button><input type="color" id="c-${k}"></div>`;
  $('#main').innerHTML = `<div class="page stack"><section class="panel"><h2>Compte Google</h2><div class="set" id="google"></div></section>
    <section class="panel"><h2>Couleurs<em><button class="btn" id="allcolors">Tout remettre d'origine</button></em></h2>
    <div class="colors">${Object.keys(COLOR_NAMES).map(row).join('')}</div><div class="years"><div><b>Années</b><button class="btn slim" id="yreset">Couleurs d'origine</button></div><p>9 couleurs, qui recommencent ensuite.</p><div class="yrow">${Array.from({ length: 9 }, (_, i) => new Date().getFullYear() + i).map(y => `<label>${y}<input type="color" id="c-${L.yearKey(y)}"></label>`).join('')}</div></div><p class="warn" id="cwarn" hidden></p></section>
    <section class="panel"><h2>Général</h2>
    <div class="set"><div><b><label for="cur">Devise</label></b><p>Change le symbole affiché, sans convertir les montants.</p></div><select id="cur">${L.CURRENCIES.map(c => `<option value="${c}"${c === data.settings.currency ? ' selected' : ''}>${CUR[c]}</option>`).join('')}</select></div>
    <div class="set"><div><b>Sauvegarde</b><p>Exporte tes données dans un fichier de temps en temps, pour en garder une copie à toi.</p></div><span><button class="btn" id="exp">Exporter</button><button class="btn" id="imp">Importer</button></span></div>
    <div class="set"><div><b>Version</b><p>Komptes ${window.PATCH_NOTES[0].version}</p></div><button class="btn" data-view="notes">Voir les patch notes</button></div></section></div>`;
  renderAccount();
  bindColors();
  $('#cur').onchange = e => { data.settings.currency = e.target.value; persist(); };
  $('#exp').onclick = () => { window.store.exportData(data); toast('Sauvegarde exportée dans tes téléchargements.'); };
  $('#imp').onclick = () => { $('#file').value = ''; $('#file').click(); };
}

// État de la synchronisation, visible dans les réglages.
function renderAccount() {
  const s = window.sync.state;
  const box = $('#google');
  if (!box) return;
  const [title, text, buttons] = {
    off: ['Pas encore configuré', "Tes données restent dans ce navigateur. Pour les synchroniser, suis le guide du fichier README.md et remplis config.js.", ''],
    loading: ['Connexion…', 'Tes données de cet appareil restent utilisables.', ''],
    out: ['Non connecté', 'Connecte-toi pour retrouver les mêmes données sur tous tes appareils. Pour l’instant, elles restent dans ce navigateur.', '<button class="btn go" id="gin">Se connecter avec Google</button>'],
    syncing: [s.email, 'Synchronisation en cours…', '<button class="btn" id="gout">Se déconnecter</button>'],
    ok: [s.email, 'Tes données sont synchronisées.', '<button class="btn" id="gout">Se déconnecter</button>'],
    offline: [s.email, 'Hors ligne. Tes changements sont gardés ici et seront envoyés au retour de la connexion.', '<button class="btn" id="gout">Se déconnecter</button>'],
    error: [s.email || 'Problème de connexion', '', `<button class="btn go" id="gretry">Réessayer</button>${s.email ? '<button class="btn" id="gout">Se déconnecter</button>' : ''}`]
  }[s.status];
  box.innerHTML = `<div><b>${esc(title)}</b>${text ? `<p>${text}</p>` : ''}${s.error ? `<p class="neg">${esc(s.error)}</p>` : ''}</div>${buttons ? `<span>${buttons}</span>` : ''}`;
  const on = (id, fn) => { if ($(id)) $(id).onclick = fn; };
  on('#gin', () => window.sync.signIn());
  on('#gretry', () => window.sync.retry());
  on('#gout', async () => { await window.sync.signOut(); toast('Déconnecté. Tes données restent aussi sur cet appareil.'); });
}

// Première connexion alors qu'il y a des données des deux côtés : c'est à la personne de choisir.
async function chooseData(here, there) {
  const d = $('#dlg'), n = c => `${c} opération${c > 1 ? 's' : ''}`;
  if (d.open) await new Promise(r => d.addEventListener('close', r, { once: true }));
  return new Promise(resolve => {
    let answer = null;
    openDialog(`<h2>Quelles données garder ?</h2><p>Il y a déjà des données ici et dans ton compte Google.</p>
      <fieldset><legend>Garder</legend><div>${opt('keep', 'both', 'Les deux', `${n(here)} ici et ${n(there)} dans le compte. Une opération saisie des deux côtés apparaîtra deux fois.`, true)}${opt('keep', 'google', 'Celles du compte Google', 'Remplace les données de cet appareil.', false)}${opt('keep', 'device', 'Celles de cet appareil', 'Remplace les données du compte, sur tous tes appareils.', false)}</div></fieldset>
      <div class="end"><button type="button" class="btn" data-cancel>Annuler la connexion</button><button class="btn go">Continuer</button></div>`,
      f => { answer = f.querySelector('[name=keep]:checked').value; });
    d.addEventListener('close', () => resolve(answer), { once: true });
  });
}

function bindColors() {
  const yearKeys = Object.keys(L.COLORS).filter(k => /^y\d$/.test(k));
  const refresh = () => {
    applyColors();
    const c = L.colors(data);
    for (const k of Object.keys(COLOR_NAMES)) {
      $('#c-' + k).value = c[k];
      $(`[data-reset=${k}]`).disabled = !data.settings.colors[k];
    }
    for (const k of yearKeys) $('#c-' + k).value = c[k];
    $('#yreset').hidden = !yearKeys.some(k => data.settings.colors[k]);
    $('#allcolors').hidden = !Object.keys(data.settings.colors).length;
    const bad = ['side', 'top', 'bg', 'panel'].filter(k => L.contrast(c.text, c[k]) < 4.5);
    $('#cwarn').hidden = !bad.length;
    $('#cwarn').textContent = `Le texte est difficile à lire sur : ${bad.map(k => COLOR_NAMES[k].toLowerCase()).join(', ')}.`;
  };
  const set = (k, v) => {
    $('#toast').hidden = true;
    if (v === L.COLORS[k]) delete data.settings.colors[k]; else data.settings.colors[k] = v;
    refresh();
  };
  for (const k of Object.keys(COLOR_NAMES)) {
    $('#c-' + k).oninput = e => set(k, e.target.value);
    $('#c-' + k).onchange = persist;
    $(`[data-reset=${k}]`).onclick = () => { set(k, L.COLORS[k]); persist(); $('#c-' + k).focus(); };
  }
  for (const k of yearKeys) {
    $('#c-' + k).oninput = e => set(k, e.target.value);
    $('#c-' + k).onchange = persist;
  }
  $('#yreset').onclick = () => change("Couleurs d'origine des années rétablies.", () => { for (const k of yearKeys) delete data.settings.colors[k]; });
  $('#allcolors').onclick = () => change("Couleurs d'origine rétablies.", () => { data.settings.colors = {}; });
  refresh();
}

/* ---------- Fenêtres ---------- */
const opt = (name, value, label, hint, on) => `<label class="opt"><input type="radio" name="${name}" value="${value}"${on ? ' checked' : ''}><span>${label}${hint ? `<small>${hint}</small>` : ''}</span></label>`;
const scopes = (legend, k) => `<fieldset><legend>${legend}</legend><div>${opt('scope', 'one', `Seulement ${monthName(k)}`, '', false)}${opt('scope', 'next', `${monthName(k)[0].toUpperCase() + monthName(k).slice(1)} et les mois suivants`, '', true)}${opt('scope', 'all', 'Tous les mois, y compris les précédents', '', false)}</div></fieldset>`;

function openDialog(html, submit) {
  const d = $('#dlg');
  d.innerHTML = `<form method="dialog" novalidate>${html}</form>`;
  const f = d.querySelector('form');
  f.onsubmit = e => { e.preventDefault(); if (submit(f) !== false) d.close(); };
  d.querySelector('[data-cancel]').onclick = () => d.close();
  // Clic à côté de la fenêtre : on ferme. Pas si le clic a commencé dedans (texte sélectionné à la souris).
  let outside = false;
  d.onpointerdown = e => { outside = e.target === d; };
  d.onclick = e => { if (outside && e.target === d && !d.querySelector('[name=keep]')) d.close(); outside = false; };
  d.showModal();
  return f;
}

// Montants réels d'une opération prévisionnelle, enregistrés dès qu'on les ajoute.
const REAL = {
  in: { title: 'Entrées réelles', done: 'reçus' },
  out: { title: 'Dépenses réelles', done: 'dépensés' },
  save: { title: 'Épargne réelle', done: 'mis de côté' }
};
function bindReals(f, id, k) {
  const box = f.querySelector('#reals'), input = f.querySelector('#op-reel'), err = f.querySelector('#er'), now = f.querySelector('#op-now');
  const find = () => L.month(data, k).ops.find(o => o.id === id);
  const show = () => {
    const op = find();
    if (!op) return;
    f.querySelector('#reallist').innerHTML = op.real.map(e => `<li><span class="num">${fmt(e.amount)}</span><button type="button" class="ico" data-real="${esc(e.id)}" title="Retirer" aria-label="Retirer ${fmt(e.amount)}">${CROSS}</button></li>`).join('');
    f.querySelector('#realsum').innerHTML = `<b class="num">${fmt(op.spent)}</b> ${REAL[op.kind].done} sur <span class="num">${fmt(op.planned)}</span> prévus${op.spent && op.closed ? '. Le mois est terminé : le total réel est compté.' : op.spent && op.settled ? '. Le total réel est compté.' : op.spent > op.planned ? '. Le total réel remplace le montant prévu.' : op.closed ? '. Le mois est terminé sans montant réel : le montant prévu reste compté.' : ''}`;
    // Inutile une fois le mois terminé ; possible seulement s'il y a un montant réel.
    now.closest('label').hidden = op.closed;
    now.checked = op.settled && op.spent > 0;
    now.disabled = !op.spent;
  };
  const save = () => { $('#toast').hidden = true; persist(); render(); show(); };
  // Vrai si le champ est vide ou si son montant a été ajouté.
  const add = () => {
    const amount = L.parseAmount(input.value), empty = !input.value.trim();
    err.hidden = empty || amount !== null;
    if (empty) return true;
    if (amount === null) { input.focus(); return false; }
    L.addReal(data, id, k, amount);
    input.value = '';
    save();
    f.querySelector('#reallist').lastElementChild.scrollIntoView({ block: 'nearest' });
    return true;
  };
  f.querySelector('#realadd').onclick = () => { add(); input.focus(); };
  input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
  box.onclick = e => {
    const b = e.target.closest('[data-real]');
    if (b) { L.removeReal(data, id, k, b.dataset.real); save(); input.focus(); }
  };
  now.onchange = () => { L.settle(data, id, k, now.checked); save(); };
  $('#dlg').onrefresh = show;
  show();
  return add;
}

function openForm(kind, id) {
  const plan = id && data.items.find(i => i.id === id && i.kind === 'plan');
  const k = typeof view === 'number' ? key() : thisMonth();
  const op = plan || (id && L.month(data, k).ops.find(o => o.id === id));
  const monthly = op && op.type === 'monthly', once = op && !plan && op.type === 'once', when = plan || kind === 'plan';
  const cur = data.settings.currency;
  const sym = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find(p => p.type === 'currency').value;
  const title = op ? `Modifier « ${esc(op.name)} »` : KIND[kind].title;
  let addPending = null;
  const f = openDialog(`<h2>${title}</h2>
    <div class="field"><label for="op-libelle">Libellé</label><input type="text" id="op-libelle" maxlength="60" autocomplete="off" ${NO_FILL} value="${op ? esc(op.name) : ''}" placeholder="${KIND[op ? op.kind : kind].hint}"><div class="err" id="en" hidden>Donne un libellé à cette opération.</div></div>
    <div class="field"><label for="op-montant">${op && op.forecast ? 'Montant prévu' : 'Montant'}</label><div class="amount"><input type="text" id="op-montant" inputmode="decimal" autocomplete="off" ${NO_FILL} value="${op ? ((op.planned || op.amount) / 100).toFixed(2).replace('.', ',') : ''}" placeholder="0,00"><span>${esc(sym)}</span></div><div class="err" id="ea" hidden>Entre un montant supérieur à 0, par exemple 49,90.</div></div>
    ${op && op.forecast ? `<fieldset id="reals"><legend>${REAL[op.kind].title} de ${monthName(k)}</legend><ul id="reallist"></ul>
      <div class="realrow"><div class="amount"><input type="text" id="op-reel" inputmode="decimal" autocomplete="off" ${NO_FILL} placeholder="Ajouter un montant" aria-label="Montant réel à ajouter"><span>${esc(sym)}</span></div><button type="button" class="btn" id="realadd">Ajouter</button></div>
      <div class="err" id="er" hidden>Entre un montant supérieur à 0, par exemple 32,50.</div><p id="realsum"></p>
      <label class="opt" id="nowbox"><input type="checkbox" id="op-now"><span>Compter le montant réel dès maintenant<small>Sans attendre la fin du mois.</small></span></label></fieldset>` : ''}
    ${once ? `<fieldset><legend>Catégorie</legend><div class="trio">${['in', 'out', 'save'].map(n => opt('kind', n, KIND[n].one, '', op.kind === n)).join('')}</div></fieldset>` : ''}
    ${when ? '' : monthly ? `<p>${op.forecast ? `Le libellé et le montant prévu changent aussi pour les mois suivants. Les montants réels restent dans ${monthName(k)}.` : `Le changement s'applique à ${monthName(k)} et à tous les mois suivants.`}</p>` : `<fieldset><legend>Type</legend><div class="${kind === 'out' || (once && op.kind === 'out') ? '' : 'duo'}">${opt('type', 'once', 'Ponctuelle', `En ${monthName(k)}`, kind !== 'save')}${opt('type', 'monthly', 'Mensuelle', `Dès ${monthName(k)}`, kind === 'save')}${kind === 'out' || (once && op.kind === 'out') ? opt('type', 'plan', 'Dépense prévue', op ? 'Quitte les sorties de ce mois, non déduite du solde' : 'Pas encore faite, non déduite du solde', false) : ''}</div></fieldset>`}
    ${when ? '' : `<label class="opt" id="fc"><input type="checkbox" name="forecast"${op && op.forecast ? ' checked' : ''}><span>Prévisionnelle<small>${op && op.forecast ? 'Montant estimé, signalé comme tel dans les bilans.' : 'Montant estimé. Ajoute ensuite les montants réels avec le crayon.'}</small></span></label>`}
    <div class="end"><button type="button" class="btn" data-cancel>Annuler</button><button class="btn go">${op ? 'Enregistrer' : 'Ajouter'}</button></div>`, f => {
    const name = f.querySelector('#op-libelle').value.trim(), amount = L.parseAmount(f.querySelector('#op-montant').value);
    f.querySelector('#en').hidden = !!name; f.querySelector('#ea').hidden = amount !== null;
    if (!name) { f.querySelector('#op-libelle').focus(); return false; }
    if (amount === null) { f.querySelector('#op-montant').focus(); return false; }
    const v = n => (f.querySelector(`[name=${n}]:checked`) || {}).value;
    const forecast = !when && !f.querySelector('#fc').hidden && f.querySelector('[name=forecast]').checked;
    // Un montant réel tapé mais pas encore ajouté est pris en compte.
    if (addPending && !f.querySelector('#reals').hidden && !addPending()) return false;
    // Rien d'autre à enregistrer.
    if (op && name === op.name && amount === (op.planned || op.amount) && forecast === !!op.forecast && (!once || (v('kind') === op.kind && v('type') === op.type))) return;
    if (plan) change(`« ${name} » modifié.`, () => L.edit(data, id, k, { name, amount }));
    else if (op && v('type') === 'plan') change(`« ${name} » remis dans les dépenses prévues.`, () => { L.edit(data, id, k, { name, amount }); L.undone(data, id); });
    else if (kind === 'plan' || v('type') === 'plan') change(`« ${name} » ajouté aux dépenses prévues.`, () => L.add(data, { kind: 'plan', type: 'once', name, amount, key: k }));
    else if (op) change(`« ${name} » modifié.`, () => L.edit(data, id, k, { name, amount, kind: v('kind'), type: v('type'), forecast }));
    else change(`« ${name} » ajouté.`, () => L.add(data, { kind, type: v('type'), name, amount, key: k, forecast }));
  });
  $('#dlg').onrefresh = null;
  if (op && op.forecast) addPending = bindReals(f, id, k);
  // Case « prévisionnelle » : partout, sauf pour une dépense prévue, qui n'est pas dans le solde.
  if (!when) {
    const value = n => (f.querySelector(`[name=${n}]:checked`) || {}).value;
    const planOpt = f.querySelector('[name=type][value=plan]');
    const sync = () => {
      // Seule une sortie peut redevenir une dépense prévue.
      if (once && planOpt) {
        const out = value('kind') === 'out';
        planOpt.closest('label').hidden = !out;
        if (!out && planOpt.checked) f.querySelector('[name=type][value=once]').checked = true;
      }
      f.querySelector('#fc').hidden = value('type') === 'plan'; if (addPending) f.querySelector('#reals').hidden = !f.querySelector('[name=forecast]').checked || value('type') === 'plan'; };
    f.addEventListener('change', sync);
    sync();
  }
  f.querySelector(addPending ? '#op-reel' : '#op-libelle').focus();
}

function askDelete(id) {
  const it = data.items.find(i => i.id === id), k = it.type === 'once' ? it.start : key();
  const op = it.type === 'once' ? it : L.month(data, k).ops.find(o => o.id === id);
  if (op.type === 'once') return change(`« ${op.name} » supprimé.`, () => L.remove(data, id, k));
  openDialog(`<h2>Supprimer « ${esc(op.name)} »</h2>${scopes('Supprimer pour', k)}
    <div class="end"><button type="button" class="btn" data-cancel>Annuler</button><button class="btn go">Supprimer</button></div>`, f => {
    const scope = f.querySelector('[name=scope]:checked').value;
    change(`« ${op.name} » supprimé.`, () => L.remove(data, id, k, scope));
  });
}

$('#file').onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  const r = await window.store.importFile(file);
  if (r.ok) change('Sauvegarde importée. Elle remplace tes données précédentes.', () => { data = r.data; if (data.settings.year) year = data.settings.year; });
  else toast('Import impossible : ' + r.error);
};
window.addEventListener('hashchange', () => show(fromHash()));
// Page restée ouverte pendant un changement de mois : les bilans se mettent à jour au retour dessus.
let shownMonth = thisMonth();
document.addEventListener('visibilitychange', () => {
  if (document.hidden || shownMonth === thisMonth()) return;
  shownMonth = thisMonth();
  render();
});
// Komptes ouvert dans un autre onglet : reprendre ce qui vient d'y être enregistré.
window.addEventListener('storage', e => {
  if (e.key !== window.store.KEY) return;
  if ($('#dlg').open) $('#dlg').close();
  $('#toast').hidden = true;
  data = window.store.load().data;
  render();
});

$('#version').textContent = window.PATCH_NOTES[0].version;

const loaded = window.store.load();
data = loaded.data;
year = data.settings.year || Math.max(2027, new Date().getFullYear());
view = fromHash();
render();
if (loaded.warning) toast(loaded.warning);

window.sync.init({
  get: () => window.store.latest() || data,
  // Données arrivées d'un autre appareil. Une fenêtre de saisie ouverte n'est pas interrompue.
  set(fresh) {
    data = fresh;
    data.settings.year = year;
    $('#toast').hidden = true;
    const r = window.store.save(data);
    if (!r.ok) toast("L'enregistrement a échoué : " + r.error);
    render();
    if ($('#dlg').open && $('#dlg').onrefresh) $('#dlg').onrefresh();
  },
  choose: chooseData,
  // L'état n'est visible que dans les réglages : un problème est donc aussi signalé par un message.
  changed() {
    const s = window.sync.state;
    if (s.status === 'error' && view !== 'settings') toast('Synchronisation interrompue. Ouvre les réglages pour voir pourquoi.');
    renderAccount();
  }
});
renderAccount();
