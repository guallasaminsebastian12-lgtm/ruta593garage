import { API, titleCase, photoUrl } from './config.js';

export function normalize(r, i) {
  const g = ks => {
    for (const k of ks) {
      if (r[k] != null && String(r[k]).trim() !== '') return String(r[k]).trim();
    }
    return '';
  };

  const fullModel = g(['modelo', 'Modelo', 'MODELO']) || 'Modelo sin nombre';
  const tipo = g(['Tipo', 'tipo', 'TIPO']) || 'Otros';
  const price = parseFloat(g(['Precio', 'precio', 'PRECIO']).replace(/[^0-9.,]/g, '').replace(',', '.')) || 0;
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

  return {
    id: g(['id', 'ID', 'Id']) || String(i + 1).padStart(3, '0'),
    fullModel,
    name,
    series,
    tipoKey: tipo.toUpperCase(),
    tipoLabel: titleCase(tipo),
    price,
    isSold,
    stock: isSold ? 0 : (isNaN(stock) || stock < 1 ? 1 : stock),
    fabricante: g(['fabricante', 'Fabricante', 'FABRICANTE']) || 'Hot Wheels',
    photo: photoUrl(g(['foto', 'Foto', 'FOTO']), name)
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
