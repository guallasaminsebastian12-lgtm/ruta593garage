// Reglas de catálogo compartidas entre el navegador (js/api.js) y Vercel (api/_lib/catalog.mjs).
// Debe seguir siendo JavaScript puro sin APIs del navegador ni de Node.

export const getField = (row, keys) => {
  if (!row || typeof row !== 'object') return '';
  for (const k of keys) {
    if (row[k] != null && String(row[k]).trim() !== '') {
      return String(row[k]).trim();
    }
  }
  return '';
};

// Lista blanca: únicamente estas columnas salen de la hoja hacia el público.
export const PUBLIC_COLUMNS = Object.freeze({
  id: ['id', 'ID', 'Id'],
  modelo: ['modelo', 'Modelo', 'MODELO'],
  Tipo: ['Tipo', 'tipo', 'TIPO'],
  Precio: ['Precio', 'precio', 'PRECIO'],
  Stock: ['Stock', 'stock', 'STOCK'],
  Estado: ['Estado', 'estado', 'ESTADO'],
  fabricante: ['fabricante', 'Fabricante', 'FABRICANTE'],
  foto: ['foto', 'Foto', 'FOTO'],
  serie: ['serie', 'Serie', 'SERIE'],
  marca: ['marca', 'Marca', 'MARCA']
});

export function pickPublicColumns(row) {
  const out = {};
  for (const [key, aliases] of Object.entries(PUBLIC_COLUMNS)) {
    const value = getField(row, aliases);
    if (value) out[key] = value;
  }
  return out;
}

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

export function normalizeRow(r, i) {
  const fullModel = getField(r, PUBLIC_COLUMNS.modelo) || 'Modelo sin nombre';
  const tipo = getField(r, PUBLIC_COLUMNS.Tipo) || 'Otros';
  const rawSerie = getField(r, PUBLIC_COLUMNS.serie);
  const price = parsePrice(getField(r, PUBLIC_COLUMNS.Precio));
  const rawStock = parseInt(getField(r, PUBLIC_COLUMNS.Stock), 10);
  const estado = getField(r, PUBLIC_COLUMNS.Estado).toUpperCase();
  const isSold =
    estado.includes('AGOTADO') ||
    estado.includes('VENDIDO') ||
    (!Number.isNaN(rawStock) && rawStock <= 0);

  let name = fullModel;
  let series = rawSerie || tipo;
  let hasExplicitSeries = Boolean(rawSerie);
  if (fullModel.includes(' - ')) {
    const parts = fullModel.split(' - ');
    name = parts[0].trim() || fullModel;
    const extractedSeries = parts.slice(1).join(' - ').trim();
    if (extractedSeries) {
      series = extractedSeries;
      hasExplicitSeries = true;
    }
  }

  return {
    id: getField(r, PUBLIC_COLUMNS.id) || String(i + 1).padStart(3, '0'),
    order: i,
    fullModel,
    name,
    series,
    hasExplicitSeries,
    tipo,
    price,
    isSold,
    stock: isSold ? 0 : (Number.isNaN(rawStock) || rawStock < 1 ? 1 : rawStock),
    fabricante: getField(r, PUBLIC_COLUMNS.fabricante) || 'Hot Wheels',
    marca: getField(r, PUBLIC_COLUMNS.marca),
    foto: getField(r, PUBLIC_COLUMNS.foto)
  };
}

// Misma regla de IDs en ambos lados: id de la hoja o número de fila; duplicados con sufijo -2, -3...
export function normalizeRows(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const seen = new Set();
  return list
    .map((r, i) => normalizeRow(r, i))
    .filter(p => p.fullModel !== 'Modelo sin nombre' || p.price > 0)
    .map(p => {
      let id = p.id;
      let n = 2;
      while (seen.has(id)) id = `${p.id}-${n++}`;
      seen.add(id);
      return id === p.id ? p : { ...p, id };
    });
}
