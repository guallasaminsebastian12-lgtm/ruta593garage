import { API, titleCase, photoUrl, photoSrcset } from './config.js';
import { parsePrice, normalizeRow, normalizeRows } from './core/catalog-core.mjs';

export { parsePrice };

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

function enrichItem(base) {
  const vehicleBrand =
    base.marca || extractVehicleBrand(base.name) || extractVehicleBrand(base.fullModel);
  return {
    id: base.id,
    order: base.order,
    fullModel: base.fullModel,
    name: base.name,
    series: base.series,
    hasExplicitSeries: base.hasExplicitSeries,
    vehicleBrand,
    tipoKey: base.tipo.toUpperCase(),
    tipoLabel: titleCase(base.tipo),
    price: base.price,
    isSold: base.isSold,
    stock: base.stock,
    fabricante: base.fabricante,
    photo: photoUrl(base.foto, base.name, 'card'),
    photoSrcset: photoSrcset(base.foto, base.name),
    photoSm: photoUrl(base.foto, base.name, 'thumb'),
    photoLg: photoUrl(base.foto, base.name, 'detail')
  };
}

export function normalize(r, i) {
  return enrichItem(normalizeRow(r, i));
}

export async function fetchCatalog(opts = {}) {
  const isNum = typeof opts === 'number';
  const timeoutMs = isNum ? opts : (opts.timeoutMs ?? 10000);
  const fresh = !isNum && Boolean(opts.fresh);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res;
  try {
    res = await fetch(API, {
      signal: controller.signal,
      ...(fresh ? { cache: 'no-store' } : {})
    });
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) throw new Error('HTTP ' + res.status);

  const data = await res.json();
  const rows = Array.isArray(data) ? data : (data.productos || data.items || []);
  return normalizeRows(rows).map(enrichItem);
}
