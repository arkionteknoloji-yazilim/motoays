document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('btn');
  const logEl = document.getElementById('log');
  async function clean() {
    const out = [];
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        for (const r of regs) {
          await r.unregister();
          out.push('Unregistered: ' + (r.scope || 'scope'));
        }
      }
      if (window.caches && caches.keys) {
        const keys = await caches.keys();
        for (const k of keys) {
          await caches.delete(k);
          out.push('Cache deleted: ' + k);
        }
      }
      localStorage.clear();
      out.push('localStorage cleared');
      if (window.indexedDB) {
        out.push('IndexedDB present (manual clear may be needed via DevTools)');
      }
    } catch (e) {
      out.push('Error: ' + e.message);
    }
    if (logEl) logEl.textContent = out.join('\n');
  }
  if (btn) btn.addEventListener('click', clean);
});
