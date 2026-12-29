import { API, titleCase, photoUrl, photoSrcset } from './config.js';

const VEHICLE_BRAND_PATTERNS = [
  [/\balfa\s+romeo\b/i, 'Alfa Romeo'],
  [/\baston\s+martin\b/i, 'Aston Martin'],
  [/\b(?:land|range)\s+rover\b/i, 'Land Rover'],
  [/\bmercedes(?:[-\s]+(?:benz|amg))?\b/i, 'Mercedes-Benz'],
  [/\brolls[-\s]+royce\b/i, 'Rolls-Royce'],
  [/\bred\s+bull\b/i, 'Red Bull Racing'],
  [/\bmini\s+cooper\b/i, 'Mini'],
  [/\bacura\b/i, 'Acura'],
  [/\balpine\b/i, 'Alpine'],
  [/\baudi\b/i, 'Audi'],
  [/\bbentley\b/i, 'Bentley'],
  [/\bbmw\b/i, 'BMW'],
  [/\bbugatti\b/i, 'Bugatti'],
  [/\bbuick\b/i, 'Buick'],
  [/\bcadillac\b/i, 'Cadillac'],
  [/\b(?:chevrolet|chevy)\b/i, 'Chevrolet'],
  [/\bchrysler\b/i, 'Chrysler'],
  [/\bcitroen\b/i, 'Citroën'],
  [/\bcupra\b/i, 'Cupra'],
  [/\bdatsun\b/i, 'Datsun'],
  [/\bdelorean\b/i, 'DeLorean'],
  [/\bdodge\b/i, 'Dodge'],
  [/\bducati\b/i, 'Ducati'],
  [/\bferrari\b/i, 'Ferrari'],
  [/\bfiat\b/i, 'Fiat'],
  [/\bford\b/i, 'Ford'],
  [/\bgmc\b/i, 'GMC'],
  [/\bhonda\b/i, 'Honda'],
  [/\bhummer\b/i, 'Hummer'],
  [/\bhyundai\b/i, 'Hyundai'],
  [/\binfiniti\b/i, 'Infiniti'],
  [/\bjaguar\b/i, 'Jaguar'],
  [/\bjeep\b/i, 'Jeep'],
  [/\bkawasaki\b/i, 'Kawasaki'],
  [/\bkia\b/i, 'Kia'],
  [/\bkoenigsegg\b/i, 'Koenigsegg'],
  [/\blamborghini\b/i, 'Lamborghini'],
  [/\blancia\b/i, 'Lancia'],
  [/\blexus\b/i, 'Lexus'],
  [/\blincoln\b/i, 'Lincoln'],
  [/\blotus\b/i, 'Lotus'],
  [/\blucid\b/i, 'Lucid'],
  [/\bmaserati\b/i, 'Maserati'],
  [/\bmazda\b/i, 'Mazda'],
  [/\bmclaren\b/i, 'McLaren'],
  [/\bmercury\b/i, 'Mercury'],
  [/\bmitsubishi\b/i, 'Mitsubishi'],
  [/\bnissan\b/i, 'Nissan'],
  [/\boldsmobile\b/i, 'Oldsmobile'],
  [/\bopel\b/i, 'Opel'],
  [/\bpagani\b/i, 'Pagani'],
  [/\bpeugeot\b/i, 'Peugeot'],
  [/\bplymouth\b/i, 'Plymouth'],
  [/\bpontiac\b/i, 'Pontiac'],
  [/\bporsche\b/i, 'Porsche'],
  [/\bram\b/i, 'RAM'],
  [/\brenault\b/i, 'Renault'],
  [/\brimac\b/i, 'Rimac'],
  [/\brivian\b/i, 'Rivian'],
  [/\bsaab\b/i, 'Saab'],
  [/\bscion\b/i, 'Scion'],
  [/\bseat\b/i, 'SEAT'],
  [/\bshelby\b/i, 'Shelby'],
  [/\bsubaru\b/i, 'Subaru'],
  [/\bsuzuki\b/i, 'Suzuki'],
  [/\btesla\b/i, 'Tesla'],
  [/\btoyota\b/i, 'Toyota'],
  [/\b(?:volkswagen|vw)\b/i, 'Volkswagen'],
  [/\bvolvo\b/i, 'Volvo'],
  [/\byamaha\b/i, 'Yamaha'],
  [/\b(?:camaro|corvette|chevelle|silverado|impala|el\s+camino)\b/i, 'Chevrolet'],
  [/\b(?:mustang|bronco|f-?150)\b/i, 'Ford'],
  [/\b(?:charger|challenger|viper)\b/i, 'Dodge'],
  [/\b(?:skyline|fairlady|silvia)\b/i, 'Nissan'],
  [/\b(?:huracan|aventador|countach)\b/i, 'Lamborghini'],
  [/\b(?:911|cayman|taycan)\b/i, 'Porsche'],
  [/\b(?:supra|celica|tacoma|tundra)\b/i, 'Toyota'],
  [/\b(?:civic|integra|nsx|s2000)\b/i, 'Honda']
];

export function extractVehicleBrand(text) {
  const clean = String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!clean) return '';
  for (const [rx, label] of VEHICLE_BRAND_PATTERNS) {
    if (rx.test(clean)) return label;
  }
  return '';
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

export function normalize(r, i) {
  const g = ks => {
    for (const k of ks) {
      if (r[k] != null && String(r[k]).trim() !== '') return String(r[k]).trim();
    }
    return '';
  };

  const fullModel = g(['modelo', 'Modelo', 'MODELO']) || 'Modelo sin nombre';
  const tipo = g(['Tipo', 'tipo', 'TIPO']) || 'Otros';
  const rawSerie = g(['Serie', 'serie', 'SERIE']);
  const price = parsePrice(g(['Precio', 'precio', 'PRECIO']));
  const stock = parseInt(g(['Stock', 'stock', 'STOCK']), 10);
  const estado = g(['Estado', 'estado', 'ESTADO']).toUpperCase();
  const isSold = estado.includes('AGOTADO') || estado.includes('VENDIDO') || (!isNaN(stock) && stock <= 0);

  let name = fullModel;
  let series = rawSerie || tipo;
  let hasExplicitSeries = Boolean(rawSerie);
  if (fullModel.includes(' - ')) {
    const p = fullModel.split(' - ');
    name = p[0].trim() || fullModel;
    const extractedSeries = p.slice(1).join(' - ').trim();
    if (extractedSeries) {
      series = extractedSeries;
      hasExplicitSeries = true;
    }
  }

  const vehicleBrand = extractVehicleBrand(name) || extractVehicleBrand(fullModel);
  const rawFoto = g(['foto', 'Foto', 'FOTO']);

  return {
    id: g(['id', 'ID', 'Id']) || String(i + 1).padStart(3, '0'),
    order: i,
    fullModel,
    name,
    series,
    hasExplicitSeries,
    vehicleBrand,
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
