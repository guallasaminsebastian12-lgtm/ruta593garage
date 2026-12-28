import { WA, money, placeholder } from './config.js';
import {
  state,
  byId,
  setCatalog,
  toggleFav,
  addToCart,
  changeQty,
  removeCartItem,
  emptyCart,
  getCartItems
} from './state.js';
import { fetchCatalog } from './api.js';
import {
  $,
  toast,
  save,
  buildCats,
  buildBrands,
  render,
  renderDetail,
  renderLote,
  renderSkeletons,
  renderAvailCount,
  renderLoadError,
  openO,
  closeO,
  isDetailOpen,
  filterDot,
  setActive
} from './ui.js';

const filterDraft = {
  brand: state.st.brand,
  sort: state.st.sort
};

let modalHistoryPushed = false;
let ignoringPop = false;
let pendingUrlClean = false;
let confirmEmpty = false;
let emptyTimer;

function resetEmptyConfirm() {
  confirmEmpty = false;
  clearTimeout(emptyTimer);
  const btn = $('btnEmptyLote');
  if (btn) btn.textContent = 'Vaciar';
}

function syncFilterUI() {
  filterDraft.brand = state.st.brand;
  filterDraft.sort = state.st.sort;
  $('hideSold').checked = state.st.hideSold;
  setActive('#sortC .fc2', 'v', state.st.sort);
  setActive('#brandC .fc2', 'v', state.st.brand);
}

function openModal(id) {
  if (!modalHistoryPushed) {
    history.pushState({ modal: id }, '');
    modalHistoryPushed = true;
  }
  openO(id);
}

function closeModal() {
  const wasFilterOpen = $('ovFilter').classList.contains('open');
  resetEmptyConfirm();
  closeO();
  if (wasFilterOpen) syncFilterUI();
  if (modalHistoryPushed) {
    modalHistoryPushed = false;
    ignoringPop = true;
    history.back();
  }
}

window.addEventListener('popstate', () => {
  if (ignoringPop) {
    ignoringPop = false;
    if (pendingUrlClean) {
      pendingUrlClean = false;
      clearShared();
    }
    return;
  }
  modalHistoryPushed = false;
  if (document.querySelector('.ov.open')) {
    const wasFilterOpen = $('ovFilter').classList.contains('open');
    resetEmptyConfirm();
    closeO();
    if (wasFilterOpen) syncFilterUI();
  }
});

function clearShared() {
  if (state.st.shared !== null || new URLSearchParams(location.search).has('auto')) {
    state.st.shared = null;
    const url = new URL(location.href);
    url.searchParams.delete('auto');
    history.replaceState({}, '', url.pathname + url.search + url.hash);
  }
}

function setFav(id) {
  const isFav = toggleFav(id);
  toast(isFav ? 'Guardado en favoritos' : 'Quitado de guardados');
  save();
  render();
  if (isDetailOpen()) renderDetail(id);
}

function addCart(id) {
  const res = addToCart(id);
  if (res.msg) toast(res.msg);
  if (!res.ok) return false;
  save();
  render();
  return true;
}

function qty(id, d) {
  const res = changeQty(id, d);
  if (!res.changed) return;
  if (res.msg) toast(res.msg);
  if (!state.cart.length) resetEmptyConfirm();
  save();
  renderLote();
  render();
}

function checkout() {
  const items = getCartItems();
  if (!items.length) return;

  let total = 0;
  const hasPendingPrice = items.some(p => p.price <= 0);
  const lines = items.map(p => {
    const t = p.price > 0 ? p.price * p.qty : 0;
    total += t;
    return `• ${p.qty}x *${p.fullModel}* (#${p.id}) — ${money(t)}`;
  });

  const prefLines = [];
  if (state.prefs.delivery) prefLines.push(`Entrega: ${state.prefs.delivery}`);
  if (state.prefs.payment) prefLines.push(`Pago: ${state.prefs.payment}`);

  const m = [
    'Hola *Ruta 593 Garage*, quiero hacer este pedido:',
    '',
    ...lines,
    '',
    `*Total estimado:* ${money(total)}`,
    ...(hasPendingPrice ? ['Nota: hay piezas con precio por confirmar.'] : []),
    ...(prefLines.length ? ['', ...prefLines] : []),
    '',
    '¿Me confirmas disponibilidad y datos para el pago?'
  ].join('\n');

  window.open(`https://wa.me/${WA}?text=${encodeURIComponent(m)}`, '_blank', 'noopener');
}

async function share(id) {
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

window.addEventListener(
  'scroll',
  () => {
    $('hdr').classList.toggle('scrolled', window.scrollY > 48);
  },
  { passive: true }
);

document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (t) {
    const id = t.dataset.id;
    const v = t.dataset.v;
    const { st } = state;

    switch (t.dataset.act) {
      case 'open':
        renderDetail(id);
        openModal('ovDetail');
        break;
      case 'openInfo':
        openModal('ovInfo');
        break;
      case 'openLoteFromDetail':
        closeO();
        renderLote();
        openModal('ovLote');
        break;
      case 'fav':
        setFav(id);
        break;
      case 'add':
        addCart(id);
        break;
      case 'addClose':
        if (addCart(id)) closeModal();
        break;
      case 'share':
        share(id);
        break;
      case 'qty':
        qty(id, +t.dataset.d);
        break;
      case 'rm':
        removeCartItem(id);
        if (!state.cart.length) resetEmptyConfirm();
        save();
        renderLote();
        render();
        break;
      case 'prefD':
        state.prefs.delivery = state.prefs.delivery === v ? '' : v;
        setActive('#loteFoot [data-act="prefD"]', 'v', state.prefs.delivery);
        break;
      case 'prefP':
        state.prefs.payment = state.prefs.payment === v ? '' : v;
        setActive('#loteFoot [data-act="prefP"]', 'v', state.prefs.payment);
        break;
      case 'checkout':
        checkout();
        break;
      case 'cat':
        st.cat = v;
        clearShared();
        setActive('#cats .cat', 'v', v);
        render();
        break;
      case 'brand':
        filterDraft.brand = v;
        setActive('#brandC .fc2', 'v', v);
        break;
      case 'sort':
        filterDraft.sort = v;
        setActive('#sortC .fc2', 'v', v);
        break;
      case 'applyF':
        st.brand = filterDraft.brand;
        st.sort = filterDraft.sort;
        st.hideSold = $('hideSold').checked;
        if (modalHistoryPushed) {
          state.st.shared = null;
          pendingUrlClean = true;
        } else {
          clearShared();
        }
        buildCats();
        filterDot();
        closeModal();
        render();
        break;
      case 'resetF':
        filterDraft.brand = 'TODAS';
        filterDraft.sort = 'default';
        $('hideSold').checked = false;
        setActive('#sortC .fc2', 'v', 'default');
        setActive('#brandC .fc2', 'v', 'TODAS');
        break;
      case 'clearAllF':
        clearShared();
        st.search = '';
        st.cat = 'TODOS';
        st.brand = 'TODAS';
        st.sort = 'default';
        st.hideSold = false;
        st.onlyFavs = false;
        $('q').value = '';
        $('xs').classList.remove('on');
        $('navHome').classList.add('on');
        $('navFav').classList.remove('on');
        syncFilterUI();
        buildCats();
        filterDot();
        render();
        break;
      case 'goHome':
        clearShared();
        st.onlyFavs = false;
        $('navHome').classList.add('on');
        $('navFav').classList.remove('on');
        render();
        break;
      case 'emptyLote':
        if (!state.cart.length) break;
        if (!confirmEmpty) {
          confirmEmpty = true;
          t.textContent = '¿Seguro?';
          clearTimeout(emptyTimer);
          emptyTimer = setTimeout(resetEmptyConfirm, 3000);
          break;
        }
        resetEmptyConfirm();
        emptyCart();
        save();
        renderLote();
        render();
        toast('Carrito vaciado');
        break;
      case 'clearShared':
        clearShared();
        render();
        break;
      case 'close':
        closeModal();
        break;
    }
    return;
  }
  if (e.target.classList.contains('ov')) closeModal();
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
});

document.addEventListener(
  'error',
  e => {
    const i = e.target;
    if (i.tagName === 'IMG' && !i.dataset.fb) {
      i.dataset.fb = 1;
      i.removeAttribute('srcset');
      i.src = placeholder(i.alt);
    }
  },
  true
);

let qt;
$('q').addEventListener('input', e => {
  clearShared();
  state.st.search = e.target.value;
  $('xs').classList.toggle('on', !!state.st.search);
  clearTimeout(qt);
  qt = setTimeout(render, 160);
});

$('xs').addEventListener('click', () => {
  clearShared();
  state.st.search = '';
  $('q').value = '';
  $('xs').classList.remove('on');
  render();
});

$('openF').addEventListener('click', () => {
  syncFilterUI();
  openModal('ovFilter');
});
$('openLote').addEventListener('click', () => {
  resetEmptyConfirm();
  renderLote();
  openModal('ovLote');
});
$('navInfo').addEventListener('click', () => openModal('ovInfo'));
$('navHome').addEventListener('click', () => {
  clearShared();
  state.st.onlyFavs = false;
  $('navHome').classList.add('on');
  $('navFav').classList.remove('on');
  render();
});
$('navFav').addEventListener('click', () => {
  clearShared();
  state.st.onlyFavs = !state.st.onlyFavs;
  $('navFav').classList.toggle('on', state.st.onlyFavs);
  $('navHome').classList.toggle('on', !state.st.onlyFavs);
  render();
});

const infoWa = document.querySelector('#ovInfo .sf a');
if (infoWa) {
  infoWa.href = `https://wa.me/${WA}?text=${encodeURIComponent('Hola Ruta 593 Garage, tengo una consulta sobre el catálogo.')}`;
}

async function load() {
  renderSkeletons();
  try {
    const items = await fetchCatalog();
    setCatalog(items);
    renderAvailCount();
    buildCats();
    buildBrands();
    save();
    render();
  } catch (err) {
    console.error(err);
    renderLoadError();
  }
}

save();
load();
