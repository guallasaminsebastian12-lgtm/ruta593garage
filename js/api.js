import { API, titleCase, photoUrl, photoSrcset } from './config.js';

export function parsePrice(raw) {
  const s = String(raw ?? '').replace(/[^0-9.,]/g, '');
  if (!s) return 0;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  let norm = s;
  if (lastComma > -1 && lastDot > -1) {
    norm = lastDot > lastComma
      ? s.replace(/,/g, '')
      : s.replace(/\./g, '').replace(',', '.');
  } else if (lastComma > -1) {
    const parts = s.split(',');
    norm = parts.length > 2 || /^[1-9]\d{0,2},\d{3}$/.test(s)
      ? s.replace(/,/g, '')
      : s.replace(',', '.');
  } else if (s.indexOf('.') !== lastDot) {
    norm = s.replace(/\./g, '');
  }
  return parseFloat(norm) || 0;
}

export function normalize(r, i) {
  const g = ks => {
    for (const k of ks) {
      if (r[k] != null && String(r[k]).trim() !== '') return String(r[k]).trim();
    }
    return '';
  };

  const fullModel = g(['modelo', 'Modelo', 'MODELO']) || 'Modelo sin nombre';
  const tipo = g(['Tipo', 'tipo', 'TIPO']) || 'Otros';
  const price = parsePrice(g(['Precio', 'precio', 'PRECIO']));
  const stock = parseInt(g(['Stock', 'stock', 'STOCK']), 10);
  const estado = g(['Estado', 'estado', 'ESTADO']).toUpperCase();
  const isSold = estado.includes('AGOTADO') || estado.includes('VENDIDO') || (!isNaN(stock) && stock <= 0);

  let name = fullModel;
  let series = tipo;
  if (fullModel.includes(' - ')) {
    const p = fullModel.split(' - ');
    name = p[0].trim();
    series = p.slice(1).join(' - ').trim();
  }

  const rawFoto = g(['foto', 'Foto', 'FOTO']);

  return {
    id: g(['id', 'ID', 'Id']) || String(i + 1).padStart(3, '0'),
    order: i,
    fullModel,
    name,
    series,
    tipoKey: tipo.toUpperCase(),
    tipoLabel: titleCase(tipo),
    price,
    isSold,
    stock: isSold ? 0 : (isNaN(stock) || stock < 1 ? 1 : stock),
    fabricante: g(['fabricante', 'Fabricante', 'FABRICANTE']) || 'Hot Wheels',
    photo: photoUrl(rawFoto, name, 'card'),
    photoSrcset: photoSrcset(rawFoto, name),
    photoSm: photoUrl(rawFoto, name, 'thumb'),
    photoLg: photoUrl(rawFoto, name, 'detail')
  };
}

export async function fetchCatalog() {
  const res = await fetch(API);
  if (!res.ok) throw new Error('HTTP ' + res.status);

  const data = await res.json();
  const rows = Array.isArray(data) ? data : (data.productos || data.items || []);
  const seen = new Set();

  return rows
    .map(normalize)
    .filter(p => p.fullModel !== 'Modelo sin nombre' || p.price > 0)
    .map(p => {
      let id = p.id;
      let n = 2;
      while (seen.has(id)) id = `${p.id}-${n++}`;
      seen.add(id);
      return { ...p, id };
    });
}
