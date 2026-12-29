import { WA, money, placeholder } from './config.js';
import {
  state,
  byId,
  setCatalog,
  getRelatedProducts,
  toggleFav,
  getCartQty,
  addToCart,
  changeQty,
  removeCartItem,
  emptyCart,
  getCartItems,
  snapshotCart,
  diffCartChanges
} from './state.js';
import { fetchCatalog } from './api.js';
import {
  $,
  toast,
  shareProduct,
  save,
  buildCats,
  buildBrands,
  render,
  syncCardFav,
  syncCardCart,
  syncAllCardsCart,
  renderProductPage,
  isProductPageOpen,
  renderLote,
  renderSkeletons,
  renderAvailCount,
  renderLoadError,
  openO,
  closeO,
  filterDot,
  setActive
} from './ui.js';

if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}

const DEFAULT_TITLE = document.title;

const filterDraft = {
  brand: state.st.brand,
  sort: state.st.sort
};

let historyDepth = 0;
let savedCatalogScrollY = 0;
let hdrScrolled = false;
let pdSelectedQty = 1;
let navigatingBack = false;
let closingToCatalog = false;
let postCloseScrollY = null;
let backSafetyTimer;

let modalHistoryPushed = false;
let ignoringPop = false;
let confirmEmpty = false;
let emptyTimer;

const REVALIDATE_INTERVAL_MS = 60_000;
const CHECKOUT_TIMEOUT_MS = 3500;

let initialRouteHandled = false;
let isLoadingCatalog = false;
let isRefreshing = false;
let isCheckingOut = false;
let lastLoadedAt = 0;
let loteNotice = null;
let catalogGridDirty = true;

function renderCatalogNow() {
  render();
  catalogGridDirty = false;
}

function buildCartDiffNotice(diff, includePrices = true) {
  const lines = [];
  diff.removed.forEach(r => {
    lines.push(`${r.name} ya se agotó y se quitó del carrito.`);
  });
  diff.reduced.forEach(r => {
    lines.push(
      `${r.name}: stock disponible reducido a ${r.newQty} ${r.newQty === 1 ? 'unidad' : 'unidades'} (tenías ${r.prevQty}).`
    );
  });
  if (includePrices) {
    diff.priceChanged.forEach(r => {
      lines.push(`${r.name}: precio actualizado a ${money(r.newPrice)}.`);
    });
  }
  return lines;
}

function openWhatsAppUrl(waUrl) {
  const win = window.open(waUrl, '_blank');
  if (win) {
    try {
      win.opener = null;
    } catch {}
  } else {
    window.location.href = waUrl;
  }
}

function buildCheckoutWhatsAppUrl(items) {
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

  return `https://wa.me/${WA}?text=${encodeURIComponent(m)}`;
}

function updateHeaderScroll() {
  const hdr = $('hdr');
  if (!hdr) return;
  if (
    !hdrScrolled &&
    window.scrollY > 96 &&
    document.documentElement.scrollHeight - window.innerHeight > 180
  ) {
    hdrScrolled = true;
    hdr.classList.add('scrolled');
  } else if (hdrScrolled && window.scrollY < 20) {
    hdrScrolled = false;
    hdr.classList.remove('scrolled');
  }
}

function buildProductUrl(id) {
  const url = new URL(location.href);
  url.searchParams.set('auto', id);
  return url.pathname + url.search + url.hash;
}

function buildCatalogUrl() {
  const url = new URL(location.href);
  url.searchParams.delete('auto');
  return url.pathname + url.search + url.hash;
}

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

function refreshOpenProductView() {
  if (!isProductPageOpen() || !state.detailId) return;
  const p = byId(state.detailId);
  if (!p) return;
  const rem = p.isSold ? 0 : Math.max(0, p.stock - getCartQty(p.id));
  pdSelectedQty = rem > 0 ? Math.min(Math.max(1, pdSelectedQty), rem) : 1;
  renderProductPage(p, getRelatedProducts(p, 4), pdSelectedQty);
}

export function openProductPage(id, opts = {}) {
  const { fromPopstate = false, replace = false, preserveScroll = false } = opts;
  const p = byId(id);
  if (!p) {
    toast('Ese modelo ya no está disponible');
    if (new URLSearchParams(location.search).has('auto')) {
      history.replaceState({ view: 'catalog' }, '', buildCatalogUrl());
    }
    return false;
  }

  const wasInCatalog = !isProductPageOpen();
  if (wasInCatalog && !replace) {
    savedCatalogScrollY = window.scrollY;
  }

  const isSameProduct =
    !wasInCatalog && state.detailId && state.detailId.toLowerCase() === p.id.toLowerCase();

  if (!fromPopstate) {
    if (replace) {
      history.replaceState(
        { view: 'product', productId: p.id, depth: historyDepth },
        '',
        buildProductUrl(p.id)
      );
    } else if (!isSameProduct) {
      historyDepth++;
      history.pushState(
        { view: 'product', productId: p.id, depth: historyDepth },
        '',
        buildProductUrl(p.id)
      );
    }
  }

  if (!isSameProduct || !preserveScroll) {
    pdSelectedQty = 1;
  } else {
    const rem = p.isSold ? 0 : Math.max(0, p.stock - getCartQty(p.id));
    pdSelectedQty = rem > 0 ? Math.min(Math.max(1, pdSelectedQty), rem) : 1;
  }

  state.detailId = p.id;
  $('catalogView').hidden = true;
  $('productDetailView').hidden = false;
  document.title = `${p.name} | Ruta 593 Garage`;

  renderProductPage(p, getRelatedProducts(p, 4), pdSelectedQty);

  if (!preserveScroll) {
    window.scrollTo(0, 0);
  }
  updateHeaderScroll();
  return true;
}

function showCatalogDom(targetScrollY) {
  $('productDetailView').hidden = true;
  $('catalogView').hidden = false;
  if (catalogGridDirty) {
    renderCatalogNow();
  }
  state.detailId = null;
  pdSelectedQty = 1;
  document.title = DEFAULT_TITLE;
  window.scrollTo(0, targetScrollY);
  updateHeaderScroll();
}

function closeProductPage(opts = {}) {
  const { restoreScroll = true, includeModal = false } = opts;
  const targetY = restoreScroll ? savedCatalogScrollY : 0;

  if (!isProductPageOpen() && !includeModal) return;
  if (navigatingBack) return;

  if (includeModal && document.querySelector('.ov.open')) {
    resetEmptyConfirm();
    closeO();
  }

  const steps = historyDepth + (includeModal && modalHistoryPushed ? 1 : 0);
  historyDepth = 0;
  if (includeModal) modalHistoryPushed = false;

  showCatalogDom(targetY);

  if (steps > 0) {
    navigatingBack = true;
    closingToCatalog = true;
    postCloseScrollY = targetY;
    clearTimeout(backSafetyTimer);
    backSafetyTimer = setTimeout(() => {
      navigatingBack = false;
      closingToCatalog = false;
      postCloseScrollY = null;
    }, 400);
    history.go(-steps);
  } else if (new URLSearchParams(location.search).has('auto') || history.state?.view === 'product') {
    history.replaceState({ view: 'catalog' }, '', buildCatalogUrl());
  }
}

function openModal(id) {
  if (!modalHistoryPushed) {
    history.pushState(
      {
        modal: id,
        view: isProductPageOpen() ? 'product' : 'catalog',
        productId: state.detailId,
        depth: historyDepth
      },
      ''
    );
    modalHistoryPushed = true;
  }
  openO(id);
}

function closeModal() {
  if (!document.querySelector('.ov.open')) return;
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

window.addEventListener('popstate', e => {
  if (closingToCatalog) {
    clearTimeout(backSafetyTimer);
    closingToCatalog = false;
    navigatingBack = false;
    historyDepth = 0;
    modalHistoryPushed = false;
    if (new URLSearchParams(location.search).has('auto') || e.state?.view === 'product') {
      history.replaceState({ view: 'catalog' }, '', buildCatalogUrl());
    }
    if (postCloseScrollY !== null) {
      window.scrollTo(0, postCloseScrollY);
      postCloseScrollY = null;
    }
    updateHeaderScroll();
    return;
  }

  if (ignoringPop) {
    ignoringPop = false;
    if (!document.querySelector('.ov.open') && isProductPageOpen() && state.detailId && !byId(state.detailId)) {
      toast('Este modelo ya no está disponible');
      closeProductPage({ restoreScroll: true });
    }
    return;
  }

  if (document.querySelector('.ov.open')) {
    const wasFilterOpen = $('ovFilter').classList.contains('open');
    modalHistoryPushed = false;
    resetEmptyConfirm();
    closeO();
    if (wasFilterOpen) syncFilterUI();
    if (isProductPageOpen() && state.detailId && !byId(state.detailId)) {
      toast('Este modelo ya no está disponible');
      closeProductPage({ restoreScroll: true });
    }
    return;
  }

  modalHistoryPushed = false;

  const autoId = e.state?.productId || new URLSearchParams(location.search).get('auto');
  if (autoId) {
    const p = byId(autoId);
    if (p) {
      historyDepth = typeof e.state?.depth === 'number' ? e.state.depth : Math.max(1, historyDepth - 1);
      openProductPage(p.id, { fromPopstate: true });
      return;
    }
    history.replaceState({ view: 'catalog' }, '', buildCatalogUrl());
  }

  historyDepth = 0;
  if (isProductPageOpen()) {
    showCatalogDom(savedCatalogScrollY);
  }
});

function setFav(id) {
  const isFav = toggleFav(id);
  toast(isFav ? 'Guardado en favoritos' : 'Quitado de guardados');
  save();
  syncCardFav(id);
  refreshOpenProductView();
}

function addCart(id, qtyN = 1) {
  const res = addToCart(id, qtyN);
  if (res.msg) toast(res.msg);
  if (!res.ok) return false;
  loteNotice = null;
  save();
  syncCardCart(id);
  return true;
}

function qty(id, d) {
  const res = changeQty(id, d);
  if (!res.changed) return;
  if (res.msg) toast(res.msg);
  loteNotice = null;
  if (!state.cart.length) resetEmptyConfirm();
  save();
  renderLote();
  syncCardCart(id);
  refreshOpenProductView();
}

async function checkout() {
  if (isCheckingOut) return;
  const currentItems = getCartItems();
  if (!currentItems.length) return;

  isCheckingOut = true;
  loteNotice = null;

  const btn = document.querySelector('#loteFoot [data-act="checkout"]');
  let prevBtnHTML = '';
  if (btn) {
    prevBtnHTML = btn.innerHTML;
    btn.disabled = true;
    btn.textContent = 'Verificando stock...';
  }

  let freshItems = null;
  try {
    freshItems = await fetchCatalog({ timeoutMs: CHECKOUT_TIMEOUT_MS, fresh: true });
  } catch {
    // Si falla la red o vence el timeout, no bloqueamos la venta
    if (btn && btn.isConnected) {
      btn.disabled = false;
      btn.innerHTML = prevBtnHTML;
    }
    isCheckingOut = false;
    openWhatsAppUrl(buildCheckoutWhatsAppUrl(getCartItems()));
    return;
  }

  try {
    const prevCart = snapshotCart();
    setCatalog(freshItems);
    lastLoadedAt = Date.now();
    const diff = diffCartChanges(prevCart);

    renderAvailCount();
    buildCats();
    buildBrands();
    save();
    if (!catalogGridDirty) {
      renderCatalogNow();
    }
    if (isProductPageOpen() && state.detailId && byId(state.detailId)) {
      refreshOpenProductView();
    }

    if (diff.hasAnyChange) {
      loteNotice = buildCartDiffNotice(diff, true);
      if (!state.cart.length) resetEmptyConfirm();
      renderLote(loteNotice);
      toast(
        diff.hasStockChange
          ? 'Stock actualizado: revisa tu carrito'
          : 'Precio actualizado: revisa tu carrito'
      );
      return;
    }

    if (btn && btn.isConnected) {
      btn.disabled = false;
      btn.innerHTML = prevBtnHTML;
    }

    const validItems = getCartItems();
    if (validItems.length) {
      openWhatsAppUrl(buildCheckoutWhatsAppUrl(validItems));
    }
  } finally {
    isCheckingOut = false;
  }
}

window.addEventListener('scroll', updateHeaderScroll, { passive: true });

document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (t) {
    const id = t.dataset.id;
    const v = t.dataset.v;
    const { st } = state;

    switch (t.dataset.act) {
      case 'open':
        openProductPage(id);
        break;
      case 'pdBack':
        closeProductPage({ restoreScroll: true });
        break;
      case 'pdQty': {
        const p = byId(state.detailId);
        if (!p || p.isSold) break;
        const remaining = Math.max(0, p.stock - getCartQty(p.id));
        if (remaining <= 0) break;
        const next = pdSelectedQty + (Number(t.dataset.d) || 0);
        if (next < 1 || next > remaining) break;
        pdSelectedQty = next;
        renderProductPage(p, getRelatedProducts(p, 4), pdSelectedQty);
        break;
      }
      case 'pdAdd': {
        const p = byId(id || state.detailId);
        if (!p || p.isSold) {
          toast('Modelo agotado');
          break;
        }
        const qtyToAdd = Math.floor(Number(pdSelectedQty));
        const inCart = getCartQty(p.id);
        if (!Number.isInteger(qtyToAdd) || qtyToAdd < 1 || inCart + qtyToAdd > p.stock) {
          toast(`Stock máximo disponible: ${p.stock}`);
          refreshOpenProductView();
          break;
        }
        if (addCart(p.id, qtyToAdd)) {
          pdSelectedQty = 1;
          renderProductPage(p, getRelatedProducts(p, 4), pdSelectedQty);
        }
        break;
      }
      case 'openInfo':
        openModal('ovInfo');
        break;
      case 'fav':
        setFav(id);
        break;
      case 'add':
        addCart(id, 1);
        break;
      case 'share':
        shareProduct(id);
        break;
      case 'qty':
        qty(id, +t.dataset.d);
        break;
      case 'rm':
        loteNotice = null;
        removeCartItem(id);
        if (!state.cart.length) resetEmptyConfirm();
        save();
        renderLote();
        syncCardCart(id);
        refreshOpenProductView();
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
        setActive('#cats .cat', 'v', v);
        renderCatalogNow();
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
        buildCats();
        filterDot();
        renderCatalogNow();
        if (isProductPageOpen()) {
          closeProductPage({ restoreScroll: false, includeModal: true });
        } else {
          closeModal();
        }
        break;
      case 'resetF':
        filterDraft.brand = 'TODAS';
        filterDraft.sort = 'default';
        $('hideSold').checked = false;
        setActive('#sortC .fc2', 'v', 'default');
        setActive('#brandC .fc2', 'v', 'TODAS');
        break;
      case 'clearAllF':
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
        renderCatalogNow();
        break;
      case 'goHome':
        st.onlyFavs = false;
        $('navHome').classList.add('on');
        $('navFav').classList.remove('on');
        renderCatalogNow();
        break;
      case 'retryLoad':
        $('avail').textContent = 'Cargando...';
        load();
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
        loteNotice = null;
        emptyCart();
        save();
        renderLote();
        syncAllCardsCart();
        refreshOpenProductView();
        toast('Carrito vaciado');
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

const brandEl = document.querySelector('.brand');
if (brandEl) {
  brandEl.addEventListener('click', () => {
    if (isProductPageOpen()) {
      closeProductPage({ restoreScroll: true });
    } else if (state.st.onlyFavs) {
      state.st.onlyFavs = false;
      $('navHome').classList.add('on');
      $('navFav').classList.remove('on');
      renderCatalogNow();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });
}

let qt;
$('q').addEventListener('input', e => {
  if (isProductPageOpen()) {
    closeProductPage({ restoreScroll: false });
  }
  state.st.search = e.target.value;
  $('xs').classList.toggle('on', !!state.st.search);
  clearTimeout(qt);
  qt = setTimeout(renderCatalogNow, 160);
});

$('xs').addEventListener('click', () => {
  if (isProductPageOpen()) {
    closeProductPage({ restoreScroll: false });
  }
  state.st.search = '';
  $('q').value = '';
  $('xs').classList.remove('on');
  renderCatalogNow();
});

$('openF').addEventListener('click', () => {
  syncFilterUI();
  openModal('ovFilter');
});
$('openLote').addEventListener('click', () => {
  resetEmptyConfirm();
  renderLote(loteNotice);
  loteNotice = null;
  openModal('ovLote');
});
$('navInfo').addEventListener('click', () => openModal('ovInfo'));
$('navHome').addEventListener('click', () => {
  const wasOnProduct = isProductPageOpen();
  const wasOnlyFavs = state.st.onlyFavs;
  state.st.onlyFavs = false;
  $('navHome').classList.add('on');
  $('navFav').classList.remove('on');
  if (wasOnlyFavs) {
    renderCatalogNow();
  }
  if (wasOnProduct) {
    closeProductPage({ restoreScroll: !wasOnlyFavs });
  }
});
$('navFav').addEventListener('click', () => {
  const wasOnProduct = isProductPageOpen();
  state.st.onlyFavs = wasOnProduct ? true : !state.st.onlyFavs;
  $('navFav').classList.toggle('on', state.st.onlyFavs);
  $('navHome').classList.toggle('on', !state.st.onlyFavs);
  renderCatalogNow();
  if (wasOnProduct) {
    closeProductPage({ restoreScroll: false });
  }
});

const infoWa = document.querySelector('#ovInfo .sf a');
if (infoWa) {
  infoWa.href = `https://wa.me/${WA}?text=${encodeURIComponent('Hola Ruta 593 Garage, tengo una consulta sobre el catálogo.')}`;
}

async function load(opts = {}) {
  const { silent = false } = opts;
  if (isLoadingCatalog) return;
  isLoadingCatalog = true;

  if (!silent) {
    renderSkeletons();
  }

  try {
    const items = await fetchCatalog();
    const prevScrollY = window.scrollY;
    setCatalog(items);
    lastLoadedAt = Date.now();
    renderAvailCount();
    buildCats();
    buildBrands();
    save();

    if ($('ovLote').classList.contains('open')) {
      renderLote(loteNotice);
      loteNotice = null;
    }

    if (!initialRouteHandled) {
      initialRouteHandled = true;
      const initialAuto = new URLSearchParams(location.search).get('auto');
      if (initialAuto) {
        catalogGridDirty = true;
        if (!openProductPage(initialAuto, { replace: true })) {
          renderCatalogNow();
        }
      } else {
        renderCatalogNow();
      }
    } else if (isProductPageOpen() && state.detailId) {
      if (!catalogGridDirty) {
        renderCatalogNow();
      }
      const current = byId(state.detailId);
      if (current) {
        const rem = current.isSold ? 0 : Math.max(0, current.stock - getCartQty(current.id));
        pdSelectedQty = rem > 0 ? Math.min(Math.max(1, pdSelectedQty), rem) : 1;
        renderProductPage(current, getRelatedProducts(current, 4), pdSelectedQty);
        if (window.scrollY !== prevScrollY) window.scrollTo(0, prevScrollY);
      } else if (!document.querySelector('.ov.open')) {
        toast('Este modelo ya no está disponible');
        closeProductPage({ restoreScroll: true });
      }
    } else {
      renderCatalogNow();
      if (silent && window.scrollY !== prevScrollY) {
        window.scrollTo(0, prevScrollY);
      }
    }
  } catch (err) {
    console.error(err);
    if (!silent && !state.all.length) {
      renderLoadError();
    }
  } finally {
    isLoadingCatalog = false;
  }
}

async function revalidateStockSilently() {
  if (
    !state.all.length ||
    !lastLoadedAt ||
    Date.now() - lastLoadedAt <= REVALIDATE_INTERVAL_MS ||
    isRefreshing ||
    isLoadingCatalog ||
    isCheckingOut
  ) {
    return;
  }

  isRefreshing = true;
  try {
    const items = await fetchCatalog({ timeoutMs: 8000, fresh: true });
    if (isCheckingOut) return;

    const prevScrollY = window.scrollY;
    const prevCart = snapshotCart();
    setCatalog(items);
    lastLoadedAt = Date.now();
    const diff = diffCartChanges(prevCart);

    renderAvailCount();
    buildCats();
    buildBrands();
    save();

    if (!catalogGridDirty) {
      renderCatalogNow();
    }

    if (diff.hasStockChange) {
      loteNotice = buildCartDiffNotice(diff, false);
      if (!state.cart.length) resetEmptyConfirm();
      toast('Carrito actualizado por cambios de stock');
    }

    if ($('ovLote').classList.contains('open')) {
      renderLote(loteNotice);
      loteNotice = null;
    }

    if (isProductPageOpen() && state.detailId) {
      const current = byId(state.detailId);
      if (current) {
        const rem = current.isSold ? 0 : Math.max(0, current.stock - getCartQty(current.id));
        pdSelectedQty = rem > 0 ? Math.min(Math.max(1, pdSelectedQty), rem) : 1;
        renderProductPage(current, getRelatedProducts(current, 4), pdSelectedQty);
        if (window.scrollY !== prevScrollY) window.scrollTo(0, prevScrollY);
      } else if (!document.querySelector('.ov.open')) {
        toast('Este modelo ya no está disponible');
        closeProductPage({ restoreScroll: true });
      }
    } else if (window.scrollY !== prevScrollY) {
      window.scrollTo(0, prevScrollY);
      updateHeaderScroll();
    }
  } catch {
    // Revalidación silenciosa: si falla la red, conservamos la vista actual
  } finally {
    isRefreshing = false;
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    revalidateStockSilently();
  }
});

window.addEventListener('pageshow', e => {
  if (e.persisted) {
    navigatingBack = false;
    closingToCatalog = false;
    ignoringPop = false;
    revalidateStockSilently();
  }
});

save();
load();
