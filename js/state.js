import { PAL, STORAGE_KEYS, NEW_COUNT } from './config.js';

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
    onlyFavs: false,
    shared: new URLSearchParams(location.search).get('auto')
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
    searchText: normText(`${p.fullModel} ${p.series} ${p.fabricante} ${p.tipoLabel} #${p.id}`)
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

  const shared = st.shared && l.find(p => p.id.toLowerCase() === st.shared.toLowerCase());
  if (shared) return [shared];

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

export function toggleFav(id) {
  const canonical = byId(id)?.id ?? String(id);
  const target = canonical.toLowerCase();
  const exists = state.favs.some(f => f.toLowerCase() === target);
  state.favs = exists
    ? state.favs.filter(f => f.toLowerCase() !== target)
    : [...state.favs, canonical];
  return !exists;
}

export function addToCart(id) {
  const p = byId(id);
  if (!p || p.isSold) return { ok: false };

  const e = state.cart.find(c => c.id.toLowerCase() === p.id.toLowerCase());
  if (e) {
    if (e.qty >= p.stock) {
      return { ok: false, msg: `Stock máximo disponible: ${p.stock}` };
    }
    e.qty++;
    return { ok: true, msg: `Cantidad actualizada (${e.qty})` };
  }

  state.cart.push({ id: p.id, qty: 1 });
  return { ok: true, msg: 'Agregado al carrito' };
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
