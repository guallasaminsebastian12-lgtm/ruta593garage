import { WA, HEART, PLUS, TRASH, WAICON, esc, money } from './config.js';
import { extractVehicleBrand } from './api.js';
import { state, byId, persistState, getBrands, filtered, getCartItems, getCartQty } from './state.js';

export const $ = id => document.getElementById(id);

const SHARE_ICON =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';

const TRUCK_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M10 17h4V5H2v12h3"/><path d="M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5v8h1"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>';

let tt;
export function toast(m) {
  const t = $('toast');
  t.textContent = m;
  t.classList.add('show');
  clearTimeout(tt);
  tt = setTimeout(() => t.classList.remove('show'), 2200);
}

export async function shareProduct(id) {
  const p = byId(id);
  const canonicalId = p ? p.id : String(id ?? '');
  const url = `${location.origin}/a/${encodeURIComponent(canonicalId)}`;
  const title = p ? `${p.name} | Ruta 593 Garage` : 'Ruta 593 Garage';
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  if (navigator.clipboard) {
    navigator.clipboard.writeText(url).then(
      () => toast('Enlace copiado'),
      () => toast(url)
    );
  } else {
    toast(url);
  }
}

export function save() {
  persistState();
  const count = state.cart.reduce((a, c) => a + c.qty, 0);
  const subtotal = getCartItems().reduce((a, p) => a + (p.price > 0 ? p.price * p.qty : 0), 0);
  $('loteN').textContent = count;
  const lbl = $('loteLabel');
  if (lbl) {
    lbl.textContent = count > 0 && subtotal > 0 ? `Carrito · $${subtotal.toFixed(2)}` : 'Carrito';
  }
  const d = $('favN');
  d.textContent = state.favs.length;
  d.classList.toggle('on', state.favs.length > 0);
}

export function buildCats() {
  const { all, cats, catColor, st } = state;
  const totalCount = st.hideSold ? all.filter(p => !p.isSold).length : all.length;
  $('cats').innerHTML =
    `<button type="button" class="cat ${st.cat === 'TODOS' ? 'on' : ''}" data-act="cat" data-v="TODOS">Todos <em>${totalCount}</em></button>` +
    cats
      .map(c => {
        const n = st.hideSold ? c.avail : c.n;
        return `<button type="button" class="cat ${st.cat === c.key ? 'on' : ''}" data-act="cat" data-v="${esc(c.key)}"><i style="background:${catColor[c.key]}"></i>${esc(c.label)} <em>${n}</em></button>`;
      })
      .join('');
}

export function buildBrands() {
  const b = getBrands();
  $('brandC').innerHTML = b
    .map(x => `<button type="button" class="fc2 ${state.st.brand === x ? 'on' : ''}" data-act="brand" data-v="${esc(x)}">${esc(x)}</button>`)
    .join('');
}

function cardHTML(p, idx) {
  const fav = state.favs.includes(p.id);
  const inCart = getCartQty(p.id);
  const id = esc(p.id);
  const srcsetAttr = p.photoSrcset
    ? ` srcset="${esc(p.photoSrcset)}" sizes="(min-width:1024px) 260px, (min-width:680px) 31vw, 46vw"`
    : '';
  const loadAttr =
    idx < 4
      ? `decoding="async"${idx < 2 ? ' fetchpriority="high"' : ''}`
      : 'loading="lazy" decoding="async"';

  return `<article class="card${p.isSold ? ' sold' : ''}" data-id="${id}">
  <div class="media" data-act="open" data-id="${id}">
    <img src="${esc(p.photo)}"${srcsetAttr} alt="${esc(p.name)}" ${loadAttr}>
    <button type="button" class="fav${fav ? ' on' : ''}" data-act="fav" data-id="${id}" aria-label="Guardar">${HEART(fav)}</button>
    ${!p.isSold && p.isNew ? '<span class="flag new">Nuevo</span>' : ''}
    ${p.isSold ? '<span class="flag red">Agotado</span>' : p.stock === 1 ? '<span class="flag">Última</span>' : ''}
  </div>
  <div class="info">
    <div class="catline"><i style="background:${state.catColor[p.tipoKey] || '#999'}"></i>${esc(p.tipoLabel)}</div>
    <h2 class="nm" data-act="open" data-id="${id}">${esc(p.name)}</h2>
    <div class="foot"><span class="price">${money(p.price)}</span>
      ${p.isSold ? '<span class="addb off">Agotado</span>' : `<button type="button" class="addb${inCart ? ' in' : ''}" data-act="add" data-id="${id}" aria-label="Agregar al carrito">${inCart ? `✓ ${inCart}` : PLUS}</button>`}
    </div>
  </div></article>`;
}

const emptyFavsHTML = () =>
  '<div class="empty">Aún no has guardado modelos con el corazón.<div class="eact"><button type="button" class="ebtn" data-act="goHome">Ver catálogo disponible</button></div></div>';

function findGridCard(id) {
  const grid = $('grid');
  if (!grid || id == null) return null;
  const target = String(id).toLowerCase();
  for (const card of grid.querySelectorAll('.card[data-id]')) {
    if (card.dataset.id.toLowerCase() === target) return card;
  }
  return null;
}

function applyCardCartBtn(card, id) {
  if (!card) return;
  const btn = card.querySelector('button.addb');
  if (!btn) return;
  const inCart = getCartQty(id);
  btn.classList.toggle('in', inCart > 0);
  btn.innerHTML = inCart > 0 ? `✓ ${inCart}` : PLUS;
}

export function syncCardFav(id) {
  const p = byId(id);
  const canonicalId = p ? p.id : String(id ?? '');
  const target = canonicalId.toLowerCase();
  const isFav = state.favs.some(f => f.toLowerCase() === target);

  const favBadge = $('favN');
  if (favBadge) {
    favBadge.textContent = state.favs.length;
    favBadge.classList.toggle('on', state.favs.length > 0);
  }

  const card = findGridCard(canonicalId);

  if (state.st.onlyFavs && !isFav) {
    if (card) card.remove();
    const grid = $('grid');
    const remaining = grid ? grid.querySelectorAll('.card[data-id]').length : 0;
    const countEl = $('count');
    if (countEl) {
      countEl.textContent = `${remaining} ${remaining === 1 ? 'pieza' : 'piezas'}`;
    }
    if (grid && remaining === 0) {
      grid.innerHTML = emptyFavsHTML();
    }
    return;
  }

  if (state.st.onlyFavs && isFav && !card) {
    render();
    return;
  }

  if (!card) return;
  const favBtn = card.querySelector('.fav');
  if (favBtn) {
    favBtn.classList.toggle('on', isFav);
    favBtn.setAttribute('aria-label', isFav ? 'Quitar de guardados' : 'Guardar');
    favBtn.innerHTML = HEART(isFav);
  }
}

export function syncCardCart(id) {
  const p = byId(id);
  const canonicalId = p ? p.id : String(id ?? '');
  applyCardCartBtn(findGridCard(canonicalId), canonicalId);
}

export function syncAllCardsCart() {
  const grid = $('grid');
  if (!grid) return;
  grid.querySelectorAll('.card[data-id]').forEach(card => {
    applyCardCartBtn(card, card.dataset.id);
  });
}

export function render() {
  const { st } = state;
  const items = filtered();

  $('viewT').textContent = st.onlyFavs ? 'Tus modelos guardados' : 'Catálogo disponible';
  $('count').textContent = `${items.length} ${items.length === 1 ? 'pieza' : 'piezas'}`;

  if (items.length) {
    $('grid').innerHTML = items.map(cardHTML).join('');
    return;
  }

  if (st.onlyFavs) {
    $('grid').innerHTML = emptyFavsHTML();
    return;
  }

  const qTrim = st.search.trim();
  const waAsk = qTrim
    ? `<a class="ebtn wa" target="_blank" rel="noopener" href="https://wa.me/${WA}?text=${encodeURIComponent(`Hola Ruta 593 Garage, ¿tienen o pueden conseguir el modelo "${qTrim}"?`)}">${WAICON.replace('width="18" height="18"', 'width="15" height="15"')}Preguntar por WhatsApp</a>`
    : '';
  $('grid').innerHTML = `<div class="empty">No encontramos modelos con esos filtros.<div class="eact"><button type="button" class="ebtn" data-act="clearAllF">Limpiar búsqueda y filtros</button>${waAsk}</div></div>`;
}

function relatedCardHTML(r) {
  const rid = esc(r.id);
  const srcsetAttr = r.photoSrcset
    ? ` srcset="${esc(r.photoSrcset)}" sizes="(min-width:900px) 250px, 46vw"`
    : '';
  return `<article class="pd-rel-card${r.isSold ? ' sold' : ''}" data-act="open" data-id="${rid}">
    <div class="pd-rel-media" data-act="open" data-id="${rid}">
      <img src="${esc(r.photo)}"${srcsetAttr} alt="${esc(r.name)}" loading="lazy" decoding="async">
    </div>
    <div class="pd-rel-body">
      <h3 class="pd-rel-name" data-act="open" data-id="${rid}">${esc(r.name)}</h3>
      <div class="pd-rel-price">${money(r.price)}</div>
    </div>
  </article>`;
}

function buildProductInfoHTML(p, selectedQty) {
  const id = esc(p.id);
  const brandOrMaker = p.vehicleBrand || extractVehicleBrand(p.name) || p.fabricante;
  const inCart = getCartQty(p.id);
  const remaining = p.isSold ? 0 : Math.max(0, p.stock - inCart);
  const qty = remaining > 0 ? Math.min(Math.max(1, Math.floor(Number(selectedQty)) || 1), remaining) : 1;

  let availHTML;
  if (p.isSold || p.stock <= 0) {
    availHTML = '<span class="pd-avail sold">Agotado</span>';
  } else if (p.stock === 1) {
    availHTML = '<span class="pd-avail last">¡Última unidad disponible!</span>';
  } else {
    availHTML = `<span class="pd-avail ok">Disponible (${p.stock} en stock)</span>`;
  }

  let addBtnHTML;
  if (p.isSold || p.stock <= 0) {
    addBtnHTML = '<button type="button" class="pd-add" disabled>Agotado</button>';
  } else if (remaining <= 0) {
    addBtnHTML = `<button type="button" class="pd-add" disabled>✓ En carrito (${inCart}) · Stock máximo</button>`;
  } else if (inCart > 0) {
    addBtnHTML = `<button type="button" class="pd-add" data-act="pdAdd" data-id="${id}">+ Agregar al carrito (${inCart} en carrito)</button>`;
  } else {
    addBtnHTML = `<button type="button" class="pd-add" data-act="pdAdd" data-id="${id}">+ Agregar al carrito</button>`;
  }

  const shareUrl = `${location.origin}/a/${encodeURIComponent(p.id)}`;
  const waMsg = encodeURIComponent(
    `Hola Ruta 593 Garage, me interesa este modelo:\n• *${p.fullModel}* (Código #${p.id}) - ${money(p.price)}\n${shareUrl}`
  );

  return `<div class="pd-badges">
      <span class="pd-badge cat">${esc(p.tipoLabel)}</span>
      <span class="pd-badge brand">${esc(brandOrMaker)}</span>
      <span class="pd-badge code">#${id}</span>
    </div>
    <div class="pd-head">
      <h1 class="pd-title">${esc(p.name)}</h1>
      ${p.hasExplicitSeries ? `<p class="pd-series">${esc(p.series)}</p>` : ''}
    </div>
    <div class="pd-pricebox">
      <div class="pd-price">${money(p.price)}</div>
      ${availHTML}
    </div>
    <div class="pd-actions">
      <div class="pd-buyrow">
        <div class="pd-qty${remaining <= 0 ? ' off' : ''}" role="group" aria-label="Cantidad">
          <button type="button" data-act="pdQty" data-d="-1" aria-label="Disminuir cantidad"${remaining <= 0 || qty <= 1 ? ' disabled' : ''}>−</button>
          <span>${qty}</span>
          <button type="button" data-act="pdQty" data-d="1" aria-label="Aumentar cantidad"${remaining <= 0 || qty >= remaining ? ' disabled' : ''}>+</button>
        </div>
        ${addBtnHTML}
      </div>
      <a class="pd-wa" target="_blank" rel="noopener" href="https://wa.me/${WA}?text=${waMsg}">${WAICON}<span>Consultar por WhatsApp</span></a>
      <button type="button" id="pdShareBtn" class="pd-share">${SHARE_ICON}<span>Compartir enlace del producto</span></button>
    </div>
    <div class="pd-specs">
      <div class="pd-spec"><small>Fabricante</small><b>${esc(p.fabricante)}</b></div>
      <div class="pd-spec"><small>Serie</small><b>${esc(p.series)}</b></div>
      <div class="pd-spec"><small>Categoría</small><b>${esc(p.tipoLabel)}</b></div>
      <div class="pd-spec"><small>Código</small><b>#${id}</b></div>
    </div>
    <div class="pd-trust">
      <div class="pd-trust-item"><i>✓</i><span><b>Blísters protegidos:</b> embalaje seguro en caja reforzada.</span></div>
      <div class="pd-trust-item"><i>✓</i><span><b>Envíos y entregas:</b> entregas en Quito y Servientrega a todo el Ecuador.</span></div>
      <div class="pd-trust-item"><i>✓</i><span><b>Métodos de pago:</b> Transferencia, Deuna o Efectivo.</span></div>
    </div>`;
}

export function renderProductPage(p, relatedItems = [], selectedQty = 1) {
  if (!p) return;
  const pdView = $('productDetailView');
  if (!pdView) return;

  state.detailId = p.id;
  const id = esc(p.id);
  const fav = state.favs.includes(p.id);
  const detailPhoto = p.photoLg || p.photo;
  const brandOrMaker = p.vehicleBrand || extractVehicleBrand(p.name) || p.fabricante;
  const crumbsHTML = `<span class="pd-crumb-link" data-act="pdBack">Catálogo</span><span class="pd-crumb-sep" aria-hidden="true">/</span><span>${esc(p.tipoLabel)}</span><span class="pd-crumb-sep" aria-hidden="true">/</span><b class="pd-crumb-cur">${esc(brandOrMaker)}</b>`;
  const infoHTML = buildProductInfoHTML(p, selectedQty);
  const relList = Array.isArray(relatedItems) ? relatedItems : [];

  if (pdView.dataset.renderedId === p.id && pdView.querySelector('.pd-info')) {
    const crumbsEl = pdView.querySelector('.pd-crumbs');
    if (crumbsEl) crumbsEl.innerHTML = crumbsHTML;

    const imgEl = pdView.querySelector('.pd-media img');
    if (imgEl && imgEl.getAttribute('src') !== detailPhoto && !imgEl.dataset.fb) {
      imgEl.src = detailPhoto;
      imgEl.alt = p.name;
    }

    const favBtn = pdView.querySelector('.pd-fav');
    if (favBtn) {
      favBtn.className = `pd-fav${fav ? ' on' : ''}`;
      favBtn.setAttribute('aria-label', fav ? 'Quitar de guardados' : 'Guardar');
      favBtn.innerHTML = HEART(fav);
    }

    pdView.querySelector('.pd-info').innerHTML = infoHTML;

    const relSec = $('pdRelated');
    if (relSec) {
      relSec.hidden = !relList.length;
      const relGrid = relSec.querySelector('.pd-rel-grid');
      if (relGrid) relGrid.innerHTML = relList.map(relatedCardHTML).join('');
    }
  } else {
    pdView.dataset.renderedId = p.id;
    pdView.innerHTML = `<div class="pd-top">
      <button type="button" id="pdBackBtn" class="pd-back" data-act="pdBack">← Volver al catálogo</button>
      <nav class="pd-crumbs" aria-label="Ruta">${crumbsHTML}</nav>
    </div>
    <div class="pd-grid">
      <div class="pd-media">
        <img src="${esc(detailPhoto)}" alt="${esc(p.name)}" decoding="async">
        <button type="button" class="pd-fav${fav ? ' on' : ''}" data-act="fav" data-id="${id}" aria-label="${fav ? 'Quitar de guardados' : 'Guardar'}">${HEART(fav)}</button>
      </div>
      <div class="pd-info">${infoHTML}</div>
    </div>
    <section id="pdRelated" class="pd-related"${relList.length ? '' : ' hidden'}>
      <h2 class="pd-rel-title">TAMBIÉN TE PUEDE INTERESAR</h2>
      <div class="pd-rel-grid">${relList.map(relatedCardHTML).join('')}</div>
    </section>`;
  }

  const shareBtn = $('pdShareBtn');
  if (shareBtn) {
    shareBtn.onclick = () => shareProduct(p.id);
  }
}

export const isProductPageOpen = () => {
  const el = $('productDetailView');
  return Boolean(el && !el.hidden);
};

export function renderLote(noticeLines = null) {
  const items = getCartItems();
  const n = items.reduce((a, b) => a + b.qty, 0);
  $('loteCount').textContent = n ? `· ${n} ${n === 1 ? 'auto' : 'autos'}` : '';
  const emptyBtn = $('btnEmptyLote');
  if (emptyBtn) emptyBtn.style.visibility = items.length ? 'visible' : 'hidden';

  const noticeHTML =
    Array.isArray(noticeLines) && noticeLines.length
      ? `<div class="lote-alert" role="alert">
          <b>Actualizamos tu carrito:</b>
          ${noticeLines.map(line => `<div>• ${esc(line)}</div>`).join('')}
          ${items.length ? '<div class="lote-alert-sub">Revisa el pedido y vuelve a pulsar enviar si deseas continuar.</div>' : ''}
        </div>`
      : '';

  if (!items.length) {
    $('loteBody').innerHTML =
      noticeHTML +
      '<div class="empty">🛒<br><b>Tu carrito está vacío</b><br>Agrega los autos que quieras y envía el pedido completo por WhatsApp.</div>';
    $('loteFoot').innerHTML = '<button type="button" class="pb d" data-act="close">Seguir viendo autos</button>';
    return;
  }

  const shipHTML = `<div class="lote-ship">${TRUCK_ICON}<span>Blísters protegidos • Entregas en Quito y Servientrega</span></div>`;

  let total = 0;
  const cardsHTML = items
    .map(p => {
      const i = esc(p.id);
      const sub = p.price > 0 ? p.price * p.qty : 0;
      total += sub;
      const thumb = p.photoSm || p.photo;
      return `<div class="li"><img src="${esc(thumb)}" alt="${esc(p.name)}" loading="lazy" decoding="async">
    <div class="lm"><div class="lt"><b>${esc(p.name)}</b><button type="button" class="rm" data-act="rm" data-id="${i}" aria-label="Quitar">${TRASH}</button></div>
    <span class="ls">${esc(p.tipoLabel)} • #${i}</span>
    <div class="lb"><span class="lp">${money(sub)}</span><div class="q"><button type="button" data-act="qty" data-id="${i}" data-d="-1" aria-label="Menos">−</button><em>${p.qty}</em><button type="button" data-act="qty" data-id="${i}" data-d="1" aria-label="Más">+</button></div></div></div></div>`;
    })
    .join('');

  const { delivery, payment } = state.prefs;
  const deliveryOpts = [
    ['Quito (entrega local)', 'Quito (local)'],
    ['Servientrega (provincia)', 'Servientrega']
  ]
    .map(
      ([val, label]) =>
        `<button type="button" class="fc2${delivery === val ? ' on' : ''}" data-act="prefD" data-v="${esc(val)}">${esc(label)}</button>`
    )
    .join('');
  const paymentOpts = ['Deuna', 'Transferencia', 'Efectivo']
    .map(v => `<button type="button" class="fc2${payment === v ? ' on' : ''}" data-act="prefP" data-v="${esc(v)}">${esc(v)}</button>`)
    .join('');

  const prefsHTML = `<div class="lopts">
    <div class="lopt"><small>Entrega</small>${deliveryOpts}</div>
    <div class="lopt"><small>Pago</small>${paymentOpts}</div>
  </div>`;

  $('loteBody').innerHTML = noticeHTML + shipHTML + cardsHTML + prefsHTML;

  if (noticeHTML) {
    $('loteBody').scrollTop = 0;
  }

  $('loteFoot').innerHTML = `<div class="sum">
    <div class="sr"><span>Subtotal (${n} ${n === 1 ? 'auto' : 'autos'})</span><b>${money(total)}</b></div>
    <div class="sr"><span>Envío</span><span class="sr-ship">Se coordina por WhatsApp</span></div>
    <div class="sr t"><span>Total</span><span>${money(total)}</span></div>
  </div>
  <button type="button" class="pb g" data-act="checkout">${WAICON}Enviar pedido por WhatsApp</button>`;
}

export function renderSkeletons() {
  $('grid').innerHTML = '<div class="sk"></div>'.repeat(6);
}

export function renderAvailCount() {
  $('avail').textContent = `${state.all.filter(p => !p.isSold).length} disp.`;
}

export function renderLoadError() {
  $('avail').textContent = 'Sin conexión';
  $('grid').innerHTML =
    '<div class="empty">No se pudo cargar el catálogo en este momento.<div class="eact"><button type="button" class="ebtn" data-act="retryLoad">Reintentar</button></div></div>';
}

export const openO = id => {
  $(id).classList.add('open');
  document.body.style.overflow = 'hidden';
};

export const closeO = () => {
  document.querySelectorAll('.ov').forEach(o => o.classList.remove('open'));
  document.body.style.overflow = '';
};

export function filterDot() {
  const { st } = state;
  $('openF').classList.toggle('on', st.brand !== 'TODAS' || st.sort !== 'default' || st.hideSold);
}

export function setActive(sel, attr, val) {
  document.querySelectorAll(sel).forEach(b => b.classList.toggle('on', b.dataset[attr] === val));
}
