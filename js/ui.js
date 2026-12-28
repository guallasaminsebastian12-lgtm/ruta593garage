import { WA, HEART, PLUS, TRASH, WAICON, esc, money } from './config.js';
import { state, byId, persistState, getBrands, filtered, getCartItems } from './state.js';

export const $ = id => document.getElementById(id);

let tt;
export function toast(m) {
  const t = $('toast');
  t.textContent = m;
  t.classList.add('show');
  clearTimeout(tt);
  tt = setTimeout(() => t.classList.remove('show'), 2200);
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
  const ce = state.cart.find(c => c.id === p.id);
  const id = esc(p.id);
  const isShared = state.st.shared && state.st.shared.toLowerCase() === p.id.toLowerCase();
  const srcsetAttr = p.photoSrcset
    ? ` srcset="${esc(p.photoSrcset)}" sizes="(min-width:1024px) 260px, (min-width:680px) 31vw, 46vw"`
    : '';
  const loadAttr =
    idx < 4
      ? `decoding="async"${idx < 2 ? ' fetchpriority="high"' : ''}`
      : 'loading="lazy" decoding="async"';

  return `<article class="card${p.isSold ? ' sold' : ''}${isShared ? ' hl' : ''}">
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
      ${p.isSold ? '<span class="addb off">Agotado</span>' : `<button type="button" class="addb${ce ? ' in' : ''}" data-act="add" data-id="${id}" aria-label="Agregar al carrito">${ce ? `✓ ${ce.qty}` : PLUS}</button>`}
    </div>
  </div></article>`;
}

export function render() {
  const { st } = state;
  const items = filtered();
  const sharedFound = st.shared && items.length === 1 && items[0].id.toLowerCase() === st.shared.toLowerCase();

  $('banner').style.display = st.shared ? 'block' : 'none';
  $('bannerT').textContent = sharedFound ? 'Mostrando modelo compartido' : 'Ese modelo ya no está disponible';
  $('viewT').textContent = st.onlyFavs ? 'Tus modelos guardados' : 'Catálogo disponible';
  $('count').textContent = `${items.length} ${items.length === 1 ? 'pieza' : 'piezas'}`;

  if (items.length) {
    $('grid').innerHTML = items.map(cardHTML).join('');
    return;
  }

  if (st.onlyFavs) {
    $('grid').innerHTML = `<div class="empty">Aún no has guardado modelos con el corazón.<div class="eact"><button type="button" class="ebtn" data-act="goHome">Ver catálogo disponible</button></div></div>`;
    return;
  }

  const qTrim = st.search.trim();
  const waAsk = qTrim
    ? `<a class="ebtn wa" target="_blank" rel="noopener" href="https://wa.me/${WA}?text=${encodeURIComponent(`Hola Ruta 593 Garage, ¿tienen o pueden conseguir el modelo "${qTrim}"?`)}">${WAICON.replace('width="18" height="18"', 'width="15" height="15"')}Preguntar por WhatsApp</a>`
    : '';
  $('grid').innerHTML = `<div class="empty">No encontramos modelos con esos filtros.<div class="eact"><button type="button" class="ebtn" data-act="clearAllF">Limpiar búsqueda y filtros</button>${waAsk}</div></div>`;
}

export function renderDetail(id) {
  const p = byId(id);
  if (!p) return;
  state.detailId = p.id;

  const fav = state.favs.includes(p.id);
  const ce = state.cart.find(c => c.id === p.id);
  const i = esc(p.id);
  const detailPhoto = p.photoLg || p.photo;

  $('detailBody').innerHTML = `<div class="dm"><img src="${esc(detailPhoto)}" alt="${esc(p.name)}" decoding="async">
    <div class="dact"><button type="button" data-act="share" data-id="${i}" aria-label="Compartir"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="13.5" x2="15.4" y2="17.5"/><line x1="15.4" y1="6.5" x2="8.6" y2="10.5"/></svg></button>
    <button type="button" class="${fav ? 'on' : ''}" data-act="fav" data-id="${i}" aria-label="Guardar"><span style="width:16px;height:16px;display:block">${HEART(fav)}</span></button></div></div>
    <div class="dh"><h2 class="dn">${esc(p.name)}</h2><div class="dp">${money(p.price)}</div></div>
    <div class="chips">
      <div class="chip"><small>Fabricante</small>${esc(p.fabricante)}</div>
      <div class="chip"><small>Serie</small>${esc(p.series)}</div>
      <div class="chip"><small>Categoría</small>${esc(p.tipoLabel)}</div>
      <div class="chip ${p.isSold ? '' : 'hi'}"><small>Disponibilidad</small>${p.isSold ? 'Agotado' : p.stock === 1 ? 'Última unidad' : p.stock + ' en stock'}</div>
      <div class="chip" style="grid-column:1/-1"><small>Código de inventario</small>#${i}</div></div>`;

  const shareUrl = `${location.origin}/a/${encodeURIComponent(p.id)}`;
  const msg = encodeURIComponent(
    `Hola Ruta 593 Garage, me interesa este modelo:\n• *${p.fullModel}* (Código #${p.id}) - ${money(p.price)}\n${shareUrl}`
  );

  let cartBtn;
  if (p.isSold) {
    cartBtn = '<button type="button" class="pb" disabled>Modelo agotado</button>';
  } else if (ce && ce.qty >= p.stock) {
    cartBtn = `<button type="button" class="pb d" data-act="openLoteFromDetail">✓ En tu carrito (${ce.qty}) · Ver carrito</button>`;
  } else if (ce) {
    cartBtn = `<button type="button" class="pb" data-act="addClose" data-id="${i}">✓ En carrito (${ce.qty}) · Agregar +1</button>`;
  } else {
    cartBtn = `<button type="button" class="pb" data-act="addClose" data-id="${i}">Agregar al carrito</button>`;
  }

  $('detailFoot').innerHTML = `<a class="wac" target="_blank" rel="noopener" href="https://wa.me/${WA}?text=${msg}" aria-label="Consultar por WhatsApp">${WAICON.replace('width="18" height="18"', 'width="22" height="22"')}</a>
    ${cartBtn}`;
}

export function renderLote() {
  const items = getCartItems();
  const n = items.reduce((a, b) => a + b.qty, 0);
  $('loteCount').textContent = n ? `· ${n} ${n === 1 ? 'auto' : 'autos'}` : '';
  const emptyBtn = $('btnEmptyLote');
  if (emptyBtn) emptyBtn.style.visibility = items.length ? 'visible' : 'hidden';

  if (!items.length) {
    $('loteBody').innerHTML = '<div class="empty">🛒<br><b>Tu carrito está vacío</b><br>Agrega los autos que quieras y envía el pedido completo por WhatsApp.</div>';
    $('loteFoot').innerHTML = '<button type="button" class="pb d" data-act="close">Seguir viendo autos</button>';
    return;
  }

  let total = 0;
  $('loteBody').innerHTML = items
    .map(p => {
      const i = esc(p.id);
      const sub = p.price > 0 ? p.price * p.qty : 0;
      total += sub;
      const thumb = p.photoSm || p.photo;
      return `<div class="li"><img src="${esc(thumb)}" alt="${esc(p.name)}" loading="lazy" decoding="async">
    <div class="lm"><div class="lt"><b>${esc(p.name)}</b><button type="button" class="rm" data-act="rm" data-id="${i}" aria-label="Quitar">${TRASH}</button></div>
    <span class="ls"><i style="display:inline-block;width:6px;height:6px;border-radius:50%;background:${state.catColor[p.tipoKey] || '#999'};margin-right:.3rem"></i>${esc(p.tipoLabel)} • #${i} • ${money(p.price)} c/u</span>
    <div class="lb"><div class="q"><button type="button" data-act="qty" data-id="${i}" data-d="-1" aria-label="Menos">−</button><em>${p.qty}</em><button type="button" data-act="qty" data-id="${i}" data-d="1" aria-label="Más">+</button></div><span class="lp">${money(sub)}</span></div></div></div>`;
    })
    .join('');

  const { delivery, payment } = state.prefs;
  const deliveryOpts = ['Quito (entrega local)', 'Servientrega (provincia)']
    .map(v => `<button type="button" class="fc2${delivery === v ? ' on' : ''}" data-act="prefD" data-v="${esc(v)}">${esc(v)}</button>`)
    .join('');
  const paymentOpts = ['Deuna', 'Transferencia', 'Efectivo']
    .map(v => `<button type="button" class="fc2${payment === v ? ' on' : ''}" data-act="prefP" data-v="${esc(v)}">${esc(v)}</button>`)
    .join('');

  $('loteFoot').innerHTML = `<div class="lopts">
    <div class="lopt"><small>Entrega</small>${deliveryOpts}</div>
    <div class="lopt"><small>Pago</small>${paymentOpts}</div>
  </div>
  <div class="sum"><div class="sr"><span>Autos (${n})</span><span>${money(total)}</span></div><div class="sr"><span>Envío</span><span>Se coordina por WhatsApp</span></div><div class="sr t"><span>Total estimado</span><span>${money(total)}</span></div></div>
  <button type="button" class="pb g" data-act="checkout">${WAICON}Enviar pedido por WhatsApp</button>
  <button type="button" class="keep" data-act="close">Seguir viendo autos</button>`;
}

export function renderSkeletons() {
  $('grid').innerHTML = '<div class="sk"></div>'.repeat(6);
}

export function renderAvailCount() {
  $('avail').textContent = `${state.all.filter(p => !p.isSold).length} disp.`;
}

export function renderLoadError() {
  $('avail').textContent = 'Sin conexión';
  $('grid').innerHTML = '<div class="empty">No se pudo cargar el catálogo en este momento. Intenta recargar la página.</div>';
}

export const openO = id => {
  $(id).classList.add('open');
  document.body.style.overflow = 'hidden';
};

export const closeO = () => {
  document.querySelectorAll('.ov').forEach(o => o.classList.remove('open'));
  document.body.style.overflow = '';
};

export const isDetailOpen = () => $('ovDetail').classList.contains('open');

export function filterDot() {
  const { st } = state;
  $('openF').classList.toggle('on', st.brand !== 'TODAS' || st.sort !== 'default' || st.hideSold);
}

export function setActive(sel, attr, val) {
  document.querySelectorAll(sel).forEach(b => b.classList.toggle('on', b.dataset[attr] === val));
}
