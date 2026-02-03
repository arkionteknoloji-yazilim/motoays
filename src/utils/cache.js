const lru = (() => {
  const store = new Map();
  const order = [];
  const capacity = 100;
  const ttlMs = 30 * 1000;

  function keyOf(q) { return JSON.stringify(q); }

  function get(q) {
    const k = keyOf(q);
    if (!store.has(k)) return null;
    const item = store.get(k);
    if (!item || (Date.now() - item.t) > ttlMs) {
      store.delete(k);
      return null;
    }
    const idx = order.indexOf(k);
    if (idx >= 0) {
      order.splice(idx, 1);
      order.push(k);
    }
    return item.v;
  }

  function set(q, v) {
    const k = keyOf(q);
    store.set(k, { v, t: Date.now() });
    const idx = order.indexOf(k);
    if (idx >= 0) order.splice(idx, 1);
    order.push(k);
    while (order.length > capacity) {
      const oldest = order.shift();
      store.delete(oldest);
    }
  }

  function clear() {
    store.clear();
    order.splice(0, order.length);
  }

  return { get, set, clear };
})();

module.exports = lru;
