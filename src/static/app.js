// Simple utilities
function debounce(fn, ms) {
  let t;
  return function (...args) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), ms);
  };
}

function updateQuery(params) {
  const url = new URL(window.location.href);
  Object.keys(params).forEach(k => {
    const v = params[k];
    if (v === null || v === undefined || v === '') url.searchParams.delete(k);
    else if (Array.isArray(v)) {
      url.searchParams.delete(k);
      v.forEach(x => url.searchParams.append(k, String(x)));
    } else url.searchParams.set(k, String(v));
  });
  url.searchParams.set('page', '1');
  window.location.href = url.toString();
}

// Catalog enhancements
function initCatalogFilters() {
  const toolbar = document.querySelector('.content .toolbar');
  if (!toolbar) return;
  const qInput = toolbar.querySelector('input[name="q"]');
  const minUsd = toolbar.querySelector('input[name="minUsd"]');
  const maxUsd = toolbar.querySelector('input[name="maxUsd"]');
  const orderSel = toolbar.querySelector('select[name="order"]');
  const chips = document.querySelectorAll('.chips .chip.selectable');
  const minRange = document.getElementById('minRange');
  const maxRange = document.getElementById('maxRange');
  const rangeMinLabel = document.getElementById('rangeMinLabel');
  const rangeMaxLabel = document.getElementById('rangeMaxLabel');
  const selectedWrap = document.querySelector('.selected-chips');
  const clearBtn = document.getElementById('clearFilters');

  if (qInput) {
    const onQ = debounce(() => {
      updateQuery({ q: qInput.value });
    }, 400);
    qInput.addEventListener('input', onQ);
  }

  if (orderSel) {
    orderSel.addEventListener('change', () => {
      updateQuery({ order: orderSel.value });
    });
  }

  function clampRanges() {
    let minV = Number(minRange.value);
    let maxV = Number(maxRange.value);
    if (minV > maxV) {
      const tmp = minV; minV = maxV; maxV = tmp;
      minRange.value = String(minV); maxRange.value = String(maxV);
    }
    if (rangeMinLabel) rangeMinLabel.textContent = '$' + minV.toFixed(0);
    if (rangeMaxLabel) rangeMaxLabel.textContent = '$' + maxV.toFixed(0);
    if (minUsd) minUsd.value = String(minV);
    if (maxUsd) maxUsd.value = String(maxV);
  }

  const onRange = debounce(() => {
    clampRanges();
    updateQuery({ minUsd: minUsd.value, maxUsd: maxUsd.value });
  }, 300);

  if (minRange && maxRange) {
    clampRanges();
    minRange.addEventListener('input', clampRanges);
    maxRange.addEventListener('input', clampRanges);
    minRange.addEventListener('change', onRange);
    maxRange.addEventListener('change', onRange);
  }

  function parseCurrentSelection() {
    const url = new URL(window.location.href);
    const typeIds = url.searchParams.getAll('typeIds').map(Number).filter(Boolean);
    const brandIds = url.searchParams.getAll('brandIds').map(Number).filter(Boolean);
    return { typeIds, brandIds };
  }

  const sel = parseCurrentSelection();
  chips.forEach(ch => {
    const id = Number(ch.dataset.id);
    const kind = ch.dataset.type;
    if (kind === 'type' && sel.typeIds.includes(id)) ch.classList.add('active');
    if (kind === 'brand' && sel.brandIds.includes(id)) ch.classList.add('active');
    ch.addEventListener('click', (ev) => {
      ev.preventDefault();
      const current = parseCurrentSelection();
      if (kind === 'type') {
        const arr = current.typeIds.slice();
        const idx = arr.indexOf(id);
        if (idx >= 0) arr.splice(idx, 1); else arr.push(id);
        updateQuery({ typeIds: arr });
      } else if (kind === 'brand') {
        const arr = current.brandIds.slice();
        const idx = arr.indexOf(id);
        if (idx >= 0) arr.splice(idx, 1); else arr.push(id);
        updateQuery({ brandIds: arr });
      }
    });
  });

  if (selectedWrap) {
    selectedWrap.addEventListener('click', (ev) => {
      const target = ev.target.closest('.chip.selectable');
      if (!target) return;
      ev.preventDefault();
      const id = Number(target.dataset.id);
      const kind = target.dataset.type;
      const current = parseCurrentSelection();
      if (kind === 'type') {
        const arr = current.typeIds.slice();
        const idx = arr.indexOf(id);
        if (idx >= 0) arr.splice(idx, 1);
        updateQuery({ typeIds: arr });
      } else if (kind === 'brand') {
        const arr = current.brandIds.slice();
        const idx = arr.indexOf(id);
        if (idx >= 0) arr.splice(idx, 1);
        updateQuery({ brandIds: arr });
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      window.location.href = '/catalog';
    });
  }

  const copyBtn = document.getElementById('copyLink');
  if (copyBtn) {
    copyBtn.addEventListener('click', async (ev) => {
      ev.preventDefault();
      try {
        await navigator.clipboard.writeText(window.location.href);
        showToast('Link kopyalandı');
      } catch (e) {}
    });
  }
}

// Tree Toggle for Sidebar
function toggleTree(el, event) {
  if (event) {
    event.stopPropagation();
    event.preventDefault();
  }
  const header = el.closest('.tree-header');
  if (!header) return;
  const children = header.nextElementSibling;
  if (children && children.classList.contains('tree-children')) {
    children.classList.toggle('show');
    el.classList.toggle('expanded');
  }
}

function toggleTreeHeader(event) {
  const header = event.currentTarget;
  if (!header) return;
  // If clicking on the link itself, do nothing here (let link handle)
  const linkClicked = event.target.closest('.sidebar-link');
  if (linkClicked) return;
  const toggle = header.querySelector('.tree-toggle');
  const children = header.nextElementSibling;
  if (children && children.classList.contains('tree-children')) {
    children.classList.toggle('show');
    if (toggle) toggle.classList.toggle('expanded');
  }
}

// Home Tabs
function initHomeTabs() {
  const btnCategories = document.getElementById('btn-tab-categories');
  const btnBrands = document.getElementById('btn-tab-brands');
  const tabCategories = document.getElementById('tab-categories');
  const tabBrands = document.getElementById('tab-brands');

  if (btnCategories && btnBrands && tabCategories && tabBrands) {
    btnCategories.addEventListener('click', () => {
      btnCategories.classList.add('active');
      btnBrands.classList.remove('active');
      tabCategories.style.display = 'block';
      tabCategories.classList.add('active');
      tabBrands.style.display = 'none';
      tabBrands.classList.remove('active');
    });

    btnBrands.addEventListener('click', () => {
      btnBrands.classList.add('active');
      btnCategories.classList.remove('active');
      tabBrands.style.display = 'block';
      tabBrands.classList.add('active');
      tabCategories.style.display = 'none';
      tabCategories.classList.remove('active');
    });
  }
}

// Catalog Tabs
function initCatalogTabs() {
  const btnTypes = document.getElementById('btn-tab-types');
  const btnBrands = document.getElementById('btn-tab-brands');
  const tabTypes = document.getElementById('tab-types');
  const tabBrands = document.getElementById('tab-brands');
  if (btnTypes && btnBrands && tabTypes && tabBrands) {
    btnTypes.addEventListener('click', () => {
      btnTypes.classList.add('active');
      btnBrands.classList.remove('active');
      tabTypes.style.display = 'block';
      tabTypes.classList.add('active');
      tabBrands.style.display = 'none';
      tabBrands.classList.remove('active');
    });
    btnBrands.addEventListener('click', () => {
      btnBrands.classList.add('active');
      btnTypes.classList.remove('active');
      tabBrands.style.display = 'block';
      tabBrands.classList.add('active');
      tabTypes.style.display = 'none';
      tabTypes.classList.remove('active');
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initCatalogFilters();
  initHomeTabs();
  initCatalogTabs();
});

function onCatalogCategoryClick(e, paramName, id) {
  e.preventDefault();
  const header = e.currentTarget.parentElement;
  const toggle = header.querySelector('.tree-toggle');
  const children = header.nextElementSibling;
  if (children && children.classList.contains('tree-children') && !children.classList.contains('show')) {
    children.classList.add('show');
    if (toggle) toggle.classList.add('expanded');
  }
  const url = new URL(window.location.href);
  const arr = url.searchParams.getAll(paramName).map(Number).filter(Boolean);
  const val = Number(id);
  const idx = arr.indexOf(val);
  if (idx >= 0) arr.splice(idx, 1); else arr.push(val);
  updateQuery({ [paramName]: arr });
}

// Modal and toast
let backdrop, toastEl;
function ensureUIRoots() {
  backdrop = document.getElementById('modalBackdrop');
  if (!backdrop) {
    backdrop = document.createElement('div');
    backdrop.id = 'modalBackdrop';
    backdrop.className = 'modal-backdrop';
    document.body.appendChild(backdrop);
  }
  toastEl = document.getElementById('toast');
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.id = 'toast';
    toastEl.className = 'toast';
    document.body.appendChild(toastEl);
  }
}

function showToast(msg) {
  ensureUIRoots();
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  setTimeout(() => { toastEl.classList.remove('show'); }, 2000);
}

async function refreshMiniCart() {
  const el = document.getElementById('miniCart');
  if (!el) return;
  try {
    const res = await fetch('/cart/summary', { headers: { 'Accept': 'application/json' } });
    if (!res.ok) return;
    const data = await res.json();
    el.textContent = `${Number(data.count||0)} ürün • $${Number(data.total_usd||0).toFixed(2)}`;
  } catch (e) {}
}

function closeModal() {
  if (backdrop) {
    backdrop.style.display = 'none';
    backdrop.innerHTML = '';
  }
}

async function openProductModal(id) {
  ensureUIRoots();
  const url = '/product/' + encodeURIComponent(id);
  try {
    const res = await fetch(url);
    const data = await res.json();
    if (!data || !data.product) return;
    const p = data.product;
    const canSee = !!window.CAN_SEE_PRICE;
    backdrop.innerHTML = `
      <div class="modal">
        <header><div>${p.name}</div><button class="close" id="modalClose">Kapat</button></header>
        <div class="content">
          <div class="img"><img loading="lazy" decoding="async" fetchpriority="low" sizes="(max-width: 768px) 70vw, 280px" onerror="this.src='/static/avatar-default.svg'" src="/static/uploads/products/${p.id}.jpg" alt="${p.name}" style="width:100%;height:100%;object-fit:cover;border-radius:10px;"/></div>
          <div>
            <div style="margin-bottom:8px;">SKU: ${p.sku}</div>
            <div style="margin-bottom:8px;">Durum: ${p.availability_status}</div>
            ${p.incoming_eta && p.availability_status !== 'IN_STOCK' ? `<div style="margin-bottom:8px;">ETA: ${String(p.incoming_eta).slice(0,10)}</div>` : ''}
            ${canSee ? `<div style="margin-bottom:10px; color: var(--orange); font-weight:700;">$${Number(p.price_usd).toFixed(2)}</div>` : ''}
            <div style="margin-bottom:8px;">${p.description || ''}</div>
            <div style="margin:8px 0;">
              ${(Array.isArray(data.attributes) ? data.attributes : []).map(a => `<span class="chip">${a.name}: ${a.value}</span>`).join(' ')}
            </div>
            ${canSee ? `
              <div style="margin:8px 0;">
                <table class="stock-table">
                  <thead><tr><th>Depo</th><th>Stok</th></tr></thead>
                  <tbody>
                    ${(Array.isArray(data.inventory) ? data.inventory : []).map(i => `<tr><td>${i.warehouse}</td><td>${i.qty_on_hand}</td></tr>`).join('')}
                  </tbody>
                </table>
              </div>
            ` : ''}
          </div>
        </div>
        <footer>
          <form id="modalAddToCart" method="post" action="/cart/add">
            <input type="hidden" name="product_id" value="${p.id}"/>
            <input type="number" name="qty" value="1" min="1" style="width:80px; padding:6px; border:1px solid #d7dee8; border-radius:6px;"/>
            <button type="submit">Sepete Ekle</button>
          </form>
          <button id="modalCancel">Vazgeç</button>
        </footer>
      </div>
    `;
    backdrop.style.display = 'flex';
    document.getElementById('modalClose').addEventListener('click', closeModal);
    document.getElementById('modalCancel').addEventListener('click', closeModal);
    const addForm = document.getElementById('modalAddToCart');
    if (addForm) {
      addForm.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const formData = new FormData(addForm);
        try {
          const res = await fetch('/cart/add', {
            method: 'POST',
            body: formData,
            headers: { 'Accept': 'text/html' },
            redirect: 'manual'
          });
          showToast('Sepete eklendi');
          closeModal();
        } catch (e) {
          showToast('Sepete eklenemedi');
        }
      });
    }
  } catch (e) {}
}

document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-product-id].open-modal');
  if (t) {
    ev.preventDefault();
    const id = Number(t.dataset.productId);
    if (id) openProductModal(id);
  }
});

document.addEventListener('submit', async (ev) => {
  const form = ev.target;
  if (!(form instanceof HTMLFormElement)) return;
  const isFav = form.action.includes('/favorites/');
  const isCmp = form.action.includes('/compare/');
  const isMini = form.closest('.mini-actions');
  const isCartAdd = form.action.includes('/cart/add');
  if (!isMini || (!isFav && !isCmp)) return;
  ev.preventDefault();
  const fd = new FormData(form);
  try {
    const res = await fetch(form.action, { method: 'POST', body: fd, headers: { 'Accept': 'application/json' } });
    const data = await res.json();
    if (isFav) {
      const pid = Number(fd.get('product_id'));
      const has = Array.isArray(data.favorites) && data.favorites.includes(pid);
      const wrap = form.parentElement;
      if (wrap) {
        wrap.innerHTML = has
          ? `<form method="post" action="/favorites/remove"><input type="hidden" name="product_id" value="${pid}"/><button type="submit">Favoriden Çıkar</button></form>`
          : `<form method="post" action="/favorites/add"><input type="hidden" name="product_id" value="${pid}"/><button type="submit">Favori</button></form>`;
      }
      showToast(has ? 'Favorilere eklendi' : 'Favoriden çıkarıldı');
    } else if (isCmp) {
      const pid = Number(fd.get('product_id'));
      const has = Array.isArray(data.compare) && data.compare.includes(pid);
      const wrap = form.parentElement;
      if (wrap) {
        wrap.innerHTML = has
          ? `<form method="post" action="/compare/remove"><input type="hidden" name="product_id" value="${pid}"/><button type="submit">Karşılaştırmadan Çıkar</button></form>`
          : `<form method="post" action="/compare/add"><input type="hidden" name="product_id" value="${pid}"/><button type="submit">Karşılaştır</button></form>`;
      }
      showToast(has ? 'Karşılaştırmaya eklendi' : 'Karşılaştırmadan çıkarıldı');
    }
  } catch (e) {
    showToast('İşlem başarısız');
  }
});

document.addEventListener('submit', async (ev) => {
  const form = ev.target;
  if (!(form instanceof HTMLFormElement)) return;
  if (!form.action.includes('/cart/add')) return;
  ev.preventDefault();
  const fd = new FormData(form);
  try {
    const res = await fetch('/cart/add', { method: 'POST', body: fd, headers: { 'Accept': 'application/json' } });
    const data = await res.json();
    if (data && data.ok) {
      showToast('Sepete eklendi');
      refreshMiniCart();
    } else {
      showToast('Sepete eklenemedi');
    }
  } catch (e) {
    showToast('Sepete eklenemedi');
  }
});

document.addEventListener('DOMContentLoaded', () => {
  refreshMiniCart();
});

function initCheckoutValidation() {
  const form = document.getElementById('checkoutForm');
  if (!form) return;
  form.addEventListener('submit', (ev) => {
    const fields = form.querySelectorAll('[data-required]');
    let ok = true;
    fields.forEach(inp => {
      const name = inp.getAttribute('name');
      const errEl = form.querySelector(`[data-error-for="${name}"]`);
      let msg = '';
      const val = (inp.value || '').trim();
      if (!val) msg = 'Bu alan zorunlu';
      if (name === 'email' && val) {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!re.test(val)) msg = 'Geçerli bir e-posta girin';
      }
      if (name === 'phone' && val) {
        const re = /^[0-9\s\-\+]{7,}$/;
        if (!re.test(val)) msg = 'Geçerli bir telefon girin';
      }
      if (errEl) errEl.textContent = msg;
      if (msg) ok = false;
    });
    if (!ok) {
      ev.preventDefault();
      showToast('Lütfen zorunlu alanları doldurun');
      return;
    }
    ev.preventDefault();
    ensureUIRoots();
    const fd = new FormData(form);
    const summary = `
      <div class="modal">
        <header><div>Adres Onayı</div><button class="close" id="modalClose">Kapat</button></header>
        <div class="content" style="grid-template-columns: 1fr;">
          <div>
            <div>Ad Soyad: ${fd.get('full_name') || ''}</div>
            <div>Telefon: ${fd.get('phone') || ''}</div>
            <div>E-posta: ${fd.get('email') || ''}</div>
            <div>Adres: ${fd.get('address') || ''}</div>
            <div>İlçe/Şehir: ${fd.get('district') || ''} / ${fd.get('city') || ''}</div>
            <div>Posta Kodu: ${fd.get('zip') || ''}</div>
            <div>Not: ${fd.get('notes') || ''}</div>
          </div>
        </div>
        <footer>
          <button id="confirmCheckout">Onayla</button>
          <button id="modalCancel">Vazgeç</button>
        </footer>
      </div>
    `;
    backdrop.innerHTML = summary;
    backdrop.style.display = 'flex';
    document.getElementById('modalClose').addEventListener('click', closeModal);
    document.getElementById('modalCancel').addEventListener('click', closeModal);
    document.getElementById('confirmCheckout').addEventListener('click', () => {
      closeModal();
      form.submit();
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initCheckoutValidation();
});

function initAdminProductsBulk() {
  const table = document.getElementById('adminProductsTable');
  if (!table) return;
  const selectAll = document.getElementById('selectAll');
  const bulkActivate = document.getElementById('bulkActivate');
  const bulkDeactivate = document.getElementById('bulkDeactivate');
  const bulkPrice = document.getElementById('bulkPrice');
  const bulkPercent = document.getElementById('bulkPercent');
  if (selectAll) {
    selectAll.addEventListener('change', () => {
      table.querySelectorAll('input.sel').forEach(cb => { cb.checked = selectAll.checked; });
    });
  }
  function getSelectedIds() {
    return Array.from(table.querySelectorAll('input.sel:checked')).map(cb => Number(cb.value)).filter(Boolean);
  }
  async function post(url, body) {
    const fd = new FormData();
    Object.keys(body).forEach(k => {
      const v = body[k];
      if (Array.isArray(v)) v.forEach(x => fd.append(k, String(x)));
      else fd.append(k, String(v));
    });
    const res = await fetch(url, { method: 'POST', body: fd, headers: { 'Accept': 'application/json' } });
    return res.json();
  }
  if (bulkActivate) {
    bulkActivate.addEventListener('click', async () => {
      const ids = getSelectedIds();
      if (!ids.length) return showToast('Ürün seçin');
      const r = await post('/admin/products/bulk/activate', { ids });
      if (r && r.ok) { showToast('Aktif edildi'); window.location.reload(); } else showToast('İşlem başarısız');
    });
  }
  if (bulkDeactivate) {
    bulkDeactivate.addEventListener('click', async () => {
      const ids = getSelectedIds();
      if (!ids.length) return showToast('Ürün seçin');
      const r = await post('/admin/products/bulk/deactivate', { ids });
      if (r && r.ok) { showToast('Pasif edildi'); window.location.reload(); } else showToast('İşlem başarısız');
    });
  }
  if (bulkPrice) {
    bulkPrice.addEventListener('click', async () => {
      const ids = getSelectedIds();
      const percent = Number(bulkPercent?.value || 0);
      if (!ids.length) return showToast('Ürün seçin');
      if (!Number.isFinite(percent) || percent < -80 || percent > 200) return showToast('Yüzde -80 ile 200 arasında olmalı');
      const r = await post('/admin/products/bulk/price-adjust', { ids, percent });
      if (r && r.ok) { showToast('Fiyat güncellendi'); window.location.reload(); } else showToast('İşlem başarısız');
    });
  }
  const bulkPriceByBrand = document.getElementById('bulkPriceByBrand');
  const bulkBrand = document.getElementById('bulkBrand');
  if (bulkPriceByBrand) {
    bulkPriceByBrand.addEventListener('click', async () => {
      const brandId = Number(bulkBrand?.value || 0);
      const percent = Number(bulkPercent?.value || 0);
      if (!brandId) return showToast('Marka seçin');
      if (!Number.isFinite(percent) || percent < -80 || percent > 200) return showToast('Yüzde -80 ile 200 arasında olmalı');
      const r = await post('/admin/products/bulk/price-by-brand', { brandId, percent });
      if (r && r.ok) { showToast('Marka fiyat güncellendi'); window.location.reload(); } else showToast('İşlem başarısız');
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initAdminProductsBulk();
});

document.addEventListener('submit', (ev) => {
  const form = ev.target;
  if (!(form instanceof HTMLFormElement)) return;
  if (form.classList.contains('cart-line')) {
    const qtyInput = form.querySelector('input[name="qty"]');
    if (!qtyInput) return;
    const v = Number(qtyInput.value);
    if (!Number.isFinite(v) || v < 0 || v > 1000) {
      ev.preventDefault();
      qtyInput.style.borderColor = '#ffb4b4';
      showToast('Adet 0-1000 arasında olmalı');
    } else {
      qtyInput.style.borderColor = '#d7dee8';
    }
  }
});

document.addEventListener('submit', async (ev) => {
  const form = ev.target;
  if (!(form instanceof HTMLFormElement)) return;
  const isUpdate = form.classList.contains('cart-line');
  const isRemove = form.classList.contains('cart-remove');
  if (!isUpdate && !isRemove) return;
  ev.preventDefault();
  const fd = new FormData(form);
  try {
    const res = await fetch(form.action, { method: 'POST', body: fd, headers: { 'Accept': 'application/json' } });
    const data = await res.json();
    if (!data || !data.ok) return;
    if (isUpdate) {
      const pid = Number(fd.get('product_id'));
      const cell = document.querySelector('.line-total[data-product-id="'+pid+'"]');
      if (cell) cell.textContent = '$' + Number(data.line_total_usd || 0).toFixed(2);
    }
    if (isRemove) {
      const tr = form.closest('tr');
      if (tr) tr.parentNode.removeChild(tr);
    }
    const sum = document.getElementById('cartSummary');
    const rate = sum ? Number(sum.dataset.rate || 0) : 0;
    const subEl = document.getElementById('subUsd');
    const discEl = document.getElementById('discUsd');
    const totEl = document.getElementById('totUsd');
    if (subEl) subEl.textContent = Number(data.subtotal_usd || 0).toFixed(2);
    if (discEl) discEl.textContent = Number(data.discount_usd || 0).toFixed(2);
    if (totEl) totEl.textContent = Number(data.total_usd || 0).toFixed(2);
    if (rate > 0) {
      const el = document.getElementById('totTry');
      if (el) el.textContent = (Number(data.total_usd || 0) * rate).toFixed(2);
    }
    refreshMiniCart();
  } catch (e) {}
});
