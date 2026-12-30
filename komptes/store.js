// Enregistrement dans le navigateur (localStorage), export et import d'une sauvegarde.
(() => {
  const KEY = 'komptes.donnees', BACKUP = 'komptes.secours';
  const L = window.Logic;
  const read = k => { const t = localStorage.getItem(k); return t === null ? null : L.normalize(JSON.parse(t)); };

  window.store = {
    KEY,
    // Dernières données enregistrées, même par un autre onglet ; null si illisibles.
    latest() { try { return read(KEY); } catch { return null; } },
    load() {
      try {
        return { data: read(KEY) || L.empty(), warning: null };
      } catch {
        try {
          const bad = localStorage.getItem(KEY);
          if (bad !== null) localStorage.setItem('komptes.illisible', bad);
          const b = read(BACKUP);
          if (b) return { data: b, warning: 'Les données étaient illisibles : la dernière copie de secours a été reprise.' };
          return { data: L.empty(), warning: 'Les données enregistrées sont illisibles. Importe une sauvegarde depuis les réglages.' };
        } catch {
          return { data: L.empty(), warning: "Ce navigateur bloque l'enregistrement : tes données ne seront pas gardées." };
        }
      }
    },
    save(data) {
      try {
        const text = JSON.stringify(L.normalize(data));
        const before = localStorage.getItem(KEY);
        localStorage.setItem(KEY, text);
        try { if (before) { L.normalize(JSON.parse(before)); localStorage.setItem(BACKUP, before); } } catch {}
        return { ok: true };
      } catch (err) { return { ok: false, error: err.message }; }
    },
    exportData(data) {
      const d = new Date();
      const stamp = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(L.normalize(data), null, 2)], { type: 'application/json' }));
      a.download = `komptes-${stamp}.json`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    },
    async importFile(file) {
      try { return { ok: true, data: L.normalize(JSON.parse(await file.text())) }; }
      catch { return { ok: false, error: "ce fichier n'est pas une sauvegarde Komptes." }; }
    }
  };
  // Demande au navigateur de ne pas effacer les données de lui-même.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
