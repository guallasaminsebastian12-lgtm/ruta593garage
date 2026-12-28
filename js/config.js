export const WA = '593961323817';
export const API = '/api/catalogo';
export const PAL = ['#FF4D00', '#2563EB', '#D97706', '#16A34A', '#9333EA', '#0891B2', '#DB2777'];
export const NEW_COUNT = 30;

export const STORAGE_KEYS = {
  CART: 'r593_cart',
  FAVS: 'r593_favs'
};

export const HEART = on =>
  `<svg viewBox="0 0 24 24" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;

export const PLUS =
  `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`;

export const TRASH =
  `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>`;

export const WAICON =
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.2 14.1c-.2.6-1.2 1.1-1.7 1.2-.4.1-1 .1-1.6-.1-.4-.1-.9-.3-1.5-.6-2.6-1.1-4.3-3.8-4.4-3.9-.1-.2-1.1-1.4-1.1-2.7s.7-1.9.9-2.2c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.1.1.3 0 .4l-.4.6-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.5 1.9 1 .9 1.9 1.2 2.2 1.3.3.1.4.1.6-.1l.8-1c.2-.3.4-.2.6-.1l1.8.9c.3.1.5.2.5.3.1.2.1.7-.1 1.3z"/></svg>`;

export const esc = s =>
  String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

export const money = v => (v > 0 ? `$${v.toFixed(2)}` : 'Consultar');

export const titleCase = s =>
  s.toLowerCase().replace(/(^|\s)\S/g, m => m.toUpperCase());

export function placeholder(label) {
  const t = esc(String(label).slice(0, 22));
  return (
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="400" height="500" fill="#EFF0F3"/><text x="200" y="245" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="16" fill="#121316">RUTA 593 GARAGE</text><text x="200" y="272" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#666B75">${t}</text></svg>`
    )
  );
}

const CLD_VARIANTS = {
  thumb: 'f_auto,q_auto:eco,c_limit,w_160',
  card: 'f_auto,q_auto:eco,c_limit,w_420',
  card2x: 'f_auto,q_auto:eco,c_limit,w_720',
  detail: 'f_auto,q_auto:good,c_limit,w_960'
};

const isTransformableCloudinary = u =>
  Boolean(
    u &&
      u.startsWith('https://res.cloudinary.com/') &&
      u.includes('/upload/') &&
      !/\/upload\/[^/]*(f_auto|q_auto|w_\d+)/.test(u)
  );

export function photoUrl(u, label, variant = 'card') {
  if (u && u.startsWith('https://res.cloudinary.com/')) {
    if (isTransformableCloudinary(u)) {
      const tr = CLD_VARIANTS[variant] || CLD_VARIANTS.card;
      return u.replace('/upload/', `/upload/${tr}/`);
    }
    return u;
  }
  return placeholder(label);
}

export function photoSrcset(u, label) {
  if (!isTransformableCloudinary(u)) return '';
  return `${photoUrl(u, label, 'card')} 420w, ${photoUrl(u, label, 'card2x')} 720w`;
}
