document.addEventListener('DOMContentLoaded', () => {
  const content = document.getElementById('catalogContent');
  const grid = document.getElementById('catalogGrid');
  if (!content || !grid) return;
  const canPrice = String(content.dataset.canPrice || '') === 'true';
  const rate = Number(content.dataset.rate || 0);
  let nextPage = Number(content.dataset.nextPage || 2);
  let more = String(content.dataset.hasNext || '') === 'true';
  let busy = false;
  function mk(arr, key, url) {
    if (!Array.isArray(arr)) return;
    for (const v of arr) url.searchParams.append(key, String(v));
  }
  const current = new URL(window.location.href);
  const base = new URL(window.location.origin + '/catalog/data');
  ['q','order','minUsd','maxUsd','color','size','material','speedIndex','loadIndex','position','tireType','status'].forEach(k => {
    const v = current.searchParams.get(k);
    if (v !== null) base.searchParams.set(k, v);
  });
  mk(current.searchParams.getAll('typeIds'), 'typeIds', base);
  mk(current.searchParams.getAll('brandIds'), 'brandIds', base);
  function addSkeleton(n) {
    const created = [];
    for (let i=0;i<n;i++) {
      const s = document.createElement('div');
      s.className = 'card skeleton';
      s.innerHTML = `
        <div class="img"></div>
        <div class="name"></div>
        <div class="price"></div>
        <div class="qty"></div>
      `;
      grid.appendChild(s);
      created.push(s);
    }
    return created;
  }
  async function loadMore() {
    if (!more || busy) return;
    busy = true;
    try {
      const url = new URL(base.toString());
      url.searchParams.set('page', String(nextPage));
      url.searchParams.set('pageSize', '36');
      const skeletons = addSkeleton(6);
      const res = await fetch(url.toString());
      const data = await res.json();
      const items = Array.isArray(data.products) ? data.products : [];
      for (const s of skeletons) { if (s && s.parentNode) s.parentNode.removeChild(s); }
      for (const p of items) {
        const card = document.createElement('div');
        card.className = 'card';
        const priceText = canPrice ? ('$' + Number(p.price_usd).toFixed(2) + (rate > 0 ? (' ₺' + (Number(p.price_usd) * rate).toFixed(2)) : '')) : '';
        const imgHtml = `<img loading="lazy" decoding="async" fetchpriority="low" sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 16vw" onerror="this.src='/static/avatar-default.svg'" onload="this.classList.add('loaded')" src="/static/uploads/products/${p.id}.jpg" alt="${p.name}" style="width:100%;height:100%;object-fit:cover;border-radius:6px;"/>`;
        card.innerHTML = `
          ${canPrice ? (Number(p.total_qty || 0) <= 3 ? `<div class="badge low">Stok: ${Number(p.total_qty || 0)}</div>` : `<div class="badge">Stok: ${Number(p.total_qty || 0)}</div>`) : ''}
          <div class="tag">${p.availability_status === 'IN_STOCK' ? 'Stokta' : p.availability_status === 'INCOMING' ? 'Gelecek' : p.availability_status === 'PREORDER' ? 'Ön Sipariş' : p.availability_status === 'OUT_OF_STOCK' ? 'Stokta Yok' : p.availability_status}</div>
          ${p.incoming_eta && p.availability_status !== 'IN_STOCK' ? `<div class="badge eta">ETA: ${String(p.incoming_eta).slice(0,10)}</div>` : ''}
          <div class="img"><a href="#" class="open-modal" data-product-id="${p.id}">${imgHtml}</a></div>
          <div class="name"><a href="#" class="open-modal" data-product-id="${p.id}" style="text-decoration:none;color:inherit;">${p.name}</a></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
            ${p.color ? `<span class="chip">${p.color}</span>` : ''}
            ${p.size ? `<span class="chip">${p.size}</span>` : ''}
          </div>
          <div class="price">${priceText}</div>
          <div class="mini-actions">
            <form method="post" action="/favorites/add"><input type="hidden" name="product_id" value="${p.id}"/><button type="submit">Favori</button></form>
            <form method="post" action="/compare/add"><input type="hidden" name="product_id" value="${p.id}"/><button type="submit">Karşılaştır</button></form>
          </div>
          <form method="post" action="/cart/add" class="qty">
            <input type="hidden" name="product_id" value="${p.id}"/>
            <input type="number" name="qty" value="1" min="1" />
            <button class="add" type="submit">Sepete Ekle</button>
          </form>
        `;
        grid.appendChild(card);
      }
      more = !!data.hasNext;
      nextPage += 1;
    } catch (e) {} finally { busy = false; }
  }
  const sentinel = document.getElementById('sentinel');
  if (sentinel) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) loadMore();
      }
    });
    io.observe(sentinel);
  }
  window.addEventListener('scroll', () => {
    if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 300) loadMore();
  });
});
