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

function syncFilterUI() {
  filterDraft.brand = state.st.brand;
  filterDraft.sort = state.st.sort;
  $('hideSold').checked = state.st.hideSold;
  setActive('#sortC .fc2', 'v', state.st.sort);
  setActive('#brandC .fc2', 'v', state.st.brand);
}

function closeModal() {
  const wasFilterOpen = $('ovFilter').classList.contains('open');
  closeO();
  if (wasFilterOpen) syncFilterUI();
}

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

  const m = [
    'Hola *Ruta 593 Garage*, quiero hacer este pedido:',
    '',
    ...lines,
    '',
    `*Total estimado:* ${money(total)}`,
    ...(hasPendingPrice ? ['Nota: hay piezas con precio por confirmar.'] : []),
    '¿Me confirmas disponibilidad y datos para el pago?'
  ].join('\n');

  window.open(`https://wa.me/${WA}?text=${encodeURIComponent(m)}`, '_blank', 'noopener');
}

async function share(id) {
  const p = byId(id);
  const url = `${location.origin}/a/${encodeURIComponent(id)}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: `${p.name} | Ruta 593 Garage`, url });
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
        openO('ovDetail');
        break;
      case 'openInfo':
        openO('ovInfo');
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
        save();
        renderLote();
        render();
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
        clearShared();
        filterDot();
        closeModal();
        render();
        break;
      case 'resetF':
        st.brand = 'TODAS';
        st.sort = 'default';
        st.hideSold = false;
        syncFilterUI();
        filterDot();
        render();
        break;
      case 'emptyLote':
        emptyCart();
        save();
        renderLote();
        render();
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
  openO('ovFilter');
});
$('openLote').addEventListener('click', () => {
  renderLote();
  openO('ovLote');
});
$('navInfo').addEventListener('click', () => openO('ovInfo'));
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
