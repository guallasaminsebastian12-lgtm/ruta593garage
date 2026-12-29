import { PAL, STORAGE_KEYS, NEW_COUNT } from './config.js';
import { extractVehicleBrand } from './api.js';

const readJ = k => {
  try {
    const v = JSON.parse(localStorage.getItem(k));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

const writeJ = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};

export const normText = s =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export const state = {
  all: [],
  cats: [],
  catColor: {},
  cart: readJ(STORAGE_KEYS.CART),
  favs: readJ(STORAGE_KEYS.FAVS),
  detailId: null,
  prefs: {
    delivery: '',
    payment: ''
  },
  st: {
    search: '',
    cat: 'TODOS',
    brand: 'TODAS',
    sort: 'default',
    hideSold: false,
    onlyFavs: false
  }
};

export const byId = id => {
  if (id == null) return undefined;
  const target = String(id).toLowerCase();
  return state.all.find(p => p.id.toLowerCase() === target);
};

export function persistState() {
  writeJ(STORAGE_KEYS.CART, state.cart);
  writeJ(STORAGE_KEYS.FAVS, state.favs);
}

export function setCatalog(items) {
  const newIds = new Set(
    items
      .filter(p => !p.isSold)
      .sort((a, b) => b.order - a.order)
      .slice(0, NEW_COUNT)
      .map(p => p.id)
  );
  state.all = items.map(p => ({
    ...p,
    isNew: newIds.has(p.id),
    searchText: normText(`${p.fullModel} ${p.series} ${p.fabricante} ${p.vehicleBrand || ''} ${p.tipoLabel} #${p.id}`)
  }));

  const byLowerId = new Map(state.all.map(p => [p.id.toLowerCase(), p]));

  const seenFavs = new Set();
  state.favs = state.favs
    .map(id => byLowerId.get(String(id).toLowerCase())?.id)
    .filter(id => id && !seenFavs.has(id) && seenFavs.add(id));

  const mergedCart = new Map();
  state.cart.forEach(c => {
    const p = byLowerId.get(String(c?.id ?? '').toLowerCase());
    if (!p || p.isSold) return;
    const prev = mergedCart.get(p.id) || 0;
    mergedCart.set(p.id, Math.min(Math.max(1, (c.qty | 0) + prev), p.stock));
  });
  state.cart = [...mergedCart.entries()].map(([id, qty]) => ({ id, qty }));

  const m = new Map();
  state.all.forEach(p => {
    const e = m.get(p.tipoKey) || { key: p.tipoKey, label: p.tipoLabel, n: 0, avail: 0 };
    e.n++;
    if (!p.isSold) e.avail++;
    m.set(p.tipoKey, e);
  });

  state.cats = [...m.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
  state.catColor = {};
  state.cats.forEach((c, i) => {
    state.catColor[c.key] = PAL[i % PAL.length];
  });

  if (state.st.cat !== 'TODOS' && !m.has(state.st.cat)) {
    state.st.cat = 'TODOS';
  }
}

export function getBrands() {
  return ['TODAS', ...new Set(state.all.map(p => p.fabricante.toUpperCase()))].sort((a, c) =>
    a === 'TODAS' ? -1 : c === 'TODAS' ? 1 : a.localeCompare(c)
  );
}

export function filtered() {
  const { st, favs } = state;
  let l = [...state.all];

  if (st.onlyFavs) l = l.filter(p => favs.includes(p.id));
  if (st.cat !== 'TODOS') l = l.filter(p => p.tipoKey === st.cat);
  if (st.brand !== 'TODAS') l = l.filter(p => p.fabricante.toUpperCase() === st.brand);
  if (st.hideSold) l = l.filter(p => !p.isSold);

  const q = normText(st.search).trim();
  if (q) {
    const tokens = q.split(/\s+/);
    l = l.filter(p => tokens.every(tok => p.searchText.includes(tok)));
  }

  const cmp = {
    default: (a, b) => b.order - a.order,
    'price-asc': (a, b) => (a.price - b.price) || (b.order - a.order),
    'price-desc': (a, b) => (b.price - a.price) || (b.order - a.order),
    'name-asc': (a, b) => a.name.localeCompare(b.name)
  }[st.sort] || ((a, b) => b.order - a.order);

  return l.sort((a, b) => (a.isSold - b.isSold) || cmp(a, b));
}

export function getRelatedProducts(currentItem, limit = 4) {
  const item = typeof currentItem === 'string' ? byId(currentItem) : currentItem;
  if (!item || limit <= 0) return [];

  const curId = item.id.toLowerCase();
  const curBrand = (item.vehicleBrand || extractVehicleBrand(item.name) || '').toLowerCase();
  const curSeries = item.hasExplicitSeries ? normText(item.series) : '';
  const curSeriesGroup = curSeries.includes(':') ? curSeries.split(':')[0].trim() : '';
  const curFab = item.fabricante.toUpperCase();

  return state.all
    .filter(p => p.id.toLowerCase() !== curId)
    .map(p => {
      let score = p.isSold ? 0 : 1000;
      const pBrand = (p.vehicleBrand || extractVehicleBrand(p.name) || '').toLowerCase();
      const pSeries = p.hasExplicitSeries ? normText(p.series) : '';
      const pSeriesGroup = pSeries.includes(':') ? pSeries.split(':')[0].trim() : '';

      if (curSeries && pSeries && curSeries === pSeries) score += 55;
      else if (curSeriesGroup && pSeriesGroup && curSeriesGroup === pSeriesGroup) score += 22;

      if (curBrand && pBrand && curBrand === pBrand) score += 42;
      if (p.tipoKey === item.tipoKey) score += 25;
      if (p.fabricante.toUpperCase() === curFab) score += 10;
      if (item.price > 0 && p.price > 0 && Math.abs(p.price - item.price) <= item.price * 0.35) {
        score += 5;
      }
      return { p, score };
    })
    .sort((a, b) => (b.score - a.score) || (b.p.order - a.p.order))
    .slice(0, limit)
    .map(x => x.p);
}

export function toggleFav(id) {
  const canonical = byId(id)?.id ?? String(id);
  const target = canonical.toLowerCase();
  const exists = state.favs.some(f => f.toLowerCase() === target);
  state.favs = exists
    ? state.favs.filter(f => f.toLowerCase() !== target)
    : [...state.favs, canonical];
  return !exists;
}

export function getCartQty(id) {
  if (id == null) return 0;
  const target = String(id).toLowerCase();
  const entry = state.cart.find(c => c.id.toLowerCase() === target);
  return entry ? entry.qty : 0;
}

export function addToCart(id, qty = 1) {
  const p = byId(id);
  if (!p || p.isSold) return { ok: false, msg: 'Modelo agotado' };

  const addN = Math.floor(Number(qty));
  if (!Number.isFinite(addN) || addN < 1) {
    return { ok: false, msg: 'Cantidad inválida' };
  }

  const e = state.cart.find(c => c.id.toLowerCase() === p.id.toLowerCase());
  const currentQty = e ? e.qty : 0;

  if (currentQty >= p.stock) {
    return { ok: false, msg: `Stock máximo disponible: ${p.stock}` };
  }
  if (currentQty + addN > p.stock) {
    const rem = p.stock - currentQty;
    return {
      ok: false,
      msg: rem > 0 ? `Solo puedes agregar ${rem} más (stock: ${p.stock})` : `Stock máximo disponible: ${p.stock}`
    };
  }

  if (e) {
    e.qty += addN;
    return { ok: true, qty: e.qty, msg: `Cantidad actualizada (${e.qty})` };
  }

  state.cart.push({ id: p.id, qty: addN });
  return {
    ok: true,
    qty: addN,
    msg: addN > 1 ? `${addN} unidades agregadas al carrito` : 'Agregado al carrito'
  };
}

export function changeQty(id, d) {
  const target = String(id ?? '').toLowerCase();
  const i = state.cart.findIndex(c => c.id.toLowerCase() === target);
  const p = byId(id);
  if (i < 0) return { changed: false };

  const n = state.cart[i].qty + d;
  if (n <= 0) {
    state.cart.splice(i, 1);
    return { changed: true };
  }
  if (p && n <= p.stock) {
    state.cart[i].qty = n;
    return { changed: true };
  }
  return { changed: true, msg: 'Stock máximo alcanzado' };
}

export function removeCartItem(id) {
  const target = String(id ?? '').toLowerCase();
  state.cart = state.cart.filter(c => c.id.toLowerCase() !== target);
}

export function emptyCart() {
  state.cart = [];
}

export function getCartItems() {
  return state.cart
    .map(c => {
      const p = byId(c.id);
      return p ? { ...p, qty: c.qty } : null;
    })
    .filter(Boolean);
}

export function snapshotCart() {
  return state.cart.map(c => {
    const p = byId(c.id);
    return {
      id: c.id,
      qty: c.qty,
      name: p?.name || `#${c.id}`,
      price: p ? p.price : null
    };
  });
}

export function diffCartChanges(prevSnapshot) {
  const removed = [];
  const reduced = [];
  const priceChanged = [];

  for (const prev of Array.isArray(prevSnapshot) ? prevSnapshot : []) {
    const nextP = byId(prev.id);
    const nextQty = getCartQty(prev.id);

    if (!nextP || nextP.isSold || nextP.stock <= 0 || nextQty <= 0) {
      removed.push({
        id: prev.id,
        name: nextP?.name || prev.name,
        prevQty: prev.qty
      });
      continue;
    }

    if (nextQty < prev.qty) {
      reduced.push({
        id: nextP.id,
        name: nextP.name,
        prevQty: prev.qty,
        newQty: nextQty
      });
    }

    if (prev.price !== null && Math.abs(nextP.price - prev.price) > 0.001) {
      priceChanged.push({
        id: nextP.id,
        name: nextP.name,
        prevPrice: prev.price,
        newPrice: nextP.price
      });
    }
  }

  const hasStockChange = removed.length > 0 || reduced.length > 0;
  const hasAnyChange = hasStockChange || priceChanged.length > 0;

  return {
    removed,
    reduced,
    priceChanged,
    hasStockChange,
    hasAnyChange
  };
}
