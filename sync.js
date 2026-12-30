// Connexion au compte Google et synchronisation avec Firestore.
// Les données restent aussi dans le navigateur : l'appli marche hors ligne et rattrape ensuite.
(() => {
  const F = window.Fusion, STORE = 'komptes.google';
  const cfg = window.KOMPTES_FIREBASE || {};
  const configured = ['apiKey', 'authDomain', 'projectId', 'appId'].every(k => typeof cfg[k] === 'string' && cfg[k].trim());

  // status : loading, out, syncing, ok, offline, error
  const state = { configured, status: configured ? 'loading' : 'off', email: '', error: '' };
  let host, FB, auth, db, user = null, unsubscribe = null;
  let remote = null;      // dernier état confirmé par Google, ou null si on en attend un nouveau
  let sending = false, asking = false, blocked = false, decision = null, session = 0;

  const ERRORS = {
    'auth/popup-blocked': 'Le navigateur a bloqué la fenêtre de connexion. Autorise les fenêtres pop-up pour ce site.',
    'auth/unauthorized-domain': "L'adresse de ce site n'est pas autorisée dans Firebase (Authentication, Settings, Authorized domains).",
    'auth/operation-not-allowed': "La connexion Google n'est pas activée dans Firebase (Authentication, Sign-in method).",
    'auth/configuration-not-found': "La connexion Google n'est pas activée dans Firebase (Authentication, Sign-in method).",
    'auth/network-request-failed': 'Pas de connexion à Google. Vérifie ton accès à internet.',
    'auth/internal-error': 'Google est injoignable. Vérifie ta connexion, ou désactive ton bloqueur de publicités pour ce site.',
    'permission-denied': "Google refuse l'accès aux données. Vérifie les règles de Firestore (fichier firestore.rules).",
    'not-found': "La base Firestore n'existe pas encore dans ton projet Firebase.",
    'resource-exhausted': 'La limite gratuite du jour est atteinte. La synchronisation reprendra demain.'
  };
  const explain = e => /api-key/.test(e.code || '') ? 'La clé apiKey de config.js est incorrecte.' : ERRORS[e.code] || `Erreur ${e.code || e.message}`;

  function set(status, error = '') {
    if (state.status === status && state.error === error) return;
    state.status = status; state.error = error;
    host.changed();
  }
  function fail(e) { blocked = true; set('error', explain(e)); }

  function readBase() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE));
      return s && s.uid === user.uid && s.map ? s.map : null;
    } catch { return null; }
  }
  function writeBase(map) {
    try { localStorage.setItem(STORE, JSON.stringify({ uid: user.uid, map })); } catch {}
  }

  async function process() {
    if (!user || !remote || sending || asking || blocked) return;
    const local = F.toMap(host.get());
    let base = readBase();
    // Base vidée côté Google : ne pas y voir une suppression de tout ce qui est ici.
    if (base && !Object.keys(remote).length) base = null;

    let merged;
    if (base) merged = F.merge(base, local, remote);
    else if (!F.count(remote)) merged = { ...remote, ...local };
    else if (!Object.keys(local).some(k => k.startsWith('op_') && !(k in remote))) merged = remote;
    else if (!decision) {
      const mine = session;
      asking = true;
      set('syncing');
      const answer = await host.choose(F.count(local), F.count(remote));
      asking = false;
      if (mine !== session) return;
      if (!answer) return signOut();
      decision = answer;
      return process();
    } else merged = { google: remote, device: local, both: F.repair({ ...local, ...remote }) }[decision];
    decision = null;

    if (Object.keys(F.diff(local, merged)).length) host.set(F.toData(merged, host.get().settings.year));
    writeBase(remote);
    const ops = F.diff(remote, merged);
    if (Object.keys(ops).length) return send(ops);
    set('ok');
  }

  async function send(ops) {
    const mine = session, lines = FB.collection(db, 'comptes', user.uid, 'lignes');
    sending = true; remote = null;
    set(navigator.onLine ? 'syncing' : 'offline');
    const all = Object.entries(ops), commits = [];
    for (let n = 0; n < all.length; n += 400) {
      const batch = FB.writeBatch(db);
      for (const [k, v] of all.slice(n, n + 400))
        if (v === null) batch.delete(FB.doc(lines, k)); else batch.set(FB.doc(lines, k), { v });
      commits.push(batch.commit());
    }
    try {
      await Promise.all(commits);
      if (mine !== session) return;
      writeBase(F.apply(readBase() || {}, ops));
    } catch (e) {
      if (mine !== session) return;
      fail(e);
    }
    sending = false;
    process();
  }

  function connect(u) {
    disconnect();
    user = u;
    state.email = u.email || '';
    set(navigator.onLine ? 'syncing' : 'offline');
    const mine = session;
    unsubscribe = FB.onSnapshot(FB.collection(db, 'comptes', u.uid, 'lignes'), { includeMetadataChanges: true }, snap => {
      if (mine !== session) return;
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) {
        remote = null;
        if (!blocked) set(snap.metadata.fromCache || !navigator.onLine ? 'offline' : 'syncing');
        return;
      }
      const map = {};
      snap.forEach(d => { const v = F.clean(d.id, d.data().v); if (v !== null) map[d.id] = v; });
      remote = map;
      process();
    }, e => { if (mine === session) fail(e); });
  }
  function disconnect() {
    session++;
    if (unsubscribe) unsubscribe();
    unsubscribe = null; user = null; remote = null; decision = null;
    sending = asking = blocked = false;
    state.email = '';
  }

  async function signIn() {
    try {
      const provider = new FB.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await FB.signInWithPopup(auth, provider);
    } catch (e) {
      if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return;
      set('out', explain(e));
    }
  }
  async function signOut() { await FB.signOut(auth); }

  function start() {
    FB = window.FirebaseKomptes;
    try {
      const app = FB.initializeApp(cfg);
      auth = FB.initializeAuth(app, {
        persistence: [FB.indexedDBLocalPersistence, FB.browserLocalPersistence],
        popupRedirectResolver: FB.browserPopupRedirectResolver
      });
      auth.languageCode = 'fr';
      db = FB.initializeFirestore(app, { localCache: FB.memoryLocalCache() });
      FB.onAuthStateChanged(auth, u => { if (u) connect(u); else { disconnect(); set('out'); } });
    } catch (e) { fail(e); }
  }

  window.sync = {
    state, signIn, signOut,
    init(h) {
      host = h;
      if (!configured) return;
      const s = document.createElement('script');
      s.src = 'firebase.js';
      s.onload = start;
      s.onerror = () => set('error', "La connexion à Google n'a pas pu être chargée. Recharge la page.");
      document.head.append(s);
    },
    // À appeler après chaque changement fait sur cet appareil.
    localChanged() { if (user && !(blocked && !remote)) { blocked = false; process(); } },
    retry() { if (user) connect(user); else location.reload(); }
  };
  window.addEventListener('online', () => { if (user && blocked) connect(user); else process(); });
  window.addEventListener('offline', () => { if (user && !blocked) set('offline'); });
})();
