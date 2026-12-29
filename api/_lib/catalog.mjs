import {
  getField,
  parsePrice,
  PUBLIC_COLUMNS,
  pickPublicColumns,
  normalizeRows
} from "../../js/core/catalog-core.mjs";

export { getField, parsePrice, PUBLIC_COLUMNS, pickPublicColumns };

// Última respuesta buena de la hoja en esta instancia caliente (respaldo si Sheets falla o tarda).
const LAST_GOOD_MAX_AGE_MS = 60 * 60 * 1000;
let lastGood = null;

export function parseCSV(text) {
  const rows = [];
  let row = [];
  let cur = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cur);
      cur = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(cur);
      rows.push(row);
      row = [];
      cur = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(cur);
      rows.push(row);
      row = [];
      cur = "";
    } else {
      cur += ch;
    }
  }

  if (cur.length > 0 || row.length > 0) {
    row.push(cur);
    rows.push(row);
  }

  return rows;
}

// Devuelve SOLO columnas públicas (lista blanca). Cualquier columna interna de la hoja se descarta aquí.
export async function fetchSheetRows(timeoutMs = 6000) {
  const csvUrl = process.env.SHEETS_CSV_URL;
  if (!csvUrl) {
    const err = new Error("Falta configurar SHEETS_CSV_URL en Vercel");
    err.code = "MISSING_ENV";
    throw err;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let csvText;
  try {
    const response = await fetch(csvUrl, { signal: controller.signal });
    if (!response.ok) {
      const err = new Error(`Error al obtener el inventario (HTTP ${response.status})`);
      err.code = "UPSTREAM_ERROR";
      throw err;
    }
    csvText = (await response.text()).replace(/^\uFEFF/, "");
  } catch (cause) {
    if (cause?.code) throw cause;
    const isTimeout = cause?.name === "AbortError";
    const err = new Error(
      isTimeout
        ? "Tiempo de espera agotado al consultar el inventario"
        : "Error de red al consultar el inventario"
    );
    err.code = isTimeout ? "UPSTREAM_TIMEOUT" : "UPSTREAM_ERROR";
    throw err;
  } finally {
    clearTimeout(timer);
  }

  const rows = parseCSV(csvText);
  let publicRows = [];
  if (rows.length >= 2) {
    const headers = rows[0].map(h => String(h).trim());
    publicRows = rows
      .slice(1)
      .map(cols => {
        const raw = {};
        headers.forEach((header, idx) => {
          if (header) raw[header] = (cols[idx] || "").trim();
        });
        return pickPublicColumns(raw);
      })
      .filter(item => item.modelo && item.modelo.toLowerCase() !== "modelo");
  }

  lastGood = { rows: publicRows, at: Date.now() };
  return publicRows;
}

export function getLastGoodRows(maxAgeMs = LAST_GOOD_MAX_AGE_MS) {
  if (!lastGood || Date.now() - lastGood.at > maxAgeMs) return null;
  return lastGood.rows;
}

export const normalizeCatalogItems = normalizeRows;

export function findCatalogItemById(rows, targetId) {
  const needle = String(targetId ?? "").trim().toLowerCase();
  if (!needle) return undefined;
  return normalizeRows(rows).find(p => p.id.toLowerCase() === needle);
}

export function buildCloudinaryOgImage(rawUrl, fallbackUrl = "") {
  const raw = String(rawUrl ?? "").trim();
  if (!raw) return fallbackUrl;

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return fallbackUrl;
  }

  if (!/^https?:$/i.test(parsed.protocol)) return fallbackUrl;
  if (parsed.hostname !== "res.cloudinary.com" || !parsed.pathname.includes("/upload/")) {
    return parsed.toString();
  }

  const uploadMarker = "/upload/";
  const markerIdx = parsed.pathname.indexOf(uploadMarker);
  const prefix = parsed.pathname.slice(0, markerIdx);
  const rest = parsed.pathname.slice(markerIdx + uploadMarker.length);
  const segments = rest.split("/").filter(Boolean);
  if (!segments.length) return fallbackUrl;

  const versionIdx = segments.findIndex(seg => /^v\d+$/.test(seg));
  let assetSegments;
  if (versionIdx > -1) {
    assetSegments = segments.slice(versionIdx);
  } else {
    let idx = 0;
    const isTransformSeg = seg =>
      seg.includes(",") || /^[a-z]{1,3}_[a-z0-9:._-]+$/i.test(seg);
    while (idx < segments.length - 1 && isTransformSeg(segments[idx])) {
      idx++;
    }
    assetSegments = segments.slice(idx);
  }

  if (!assetSegments.length) return fallbackUrl;

  const ogTransform = "c_pad,w_1200,h_630,b_white,f_jpg,q_auto";
  parsed.pathname = `${prefix}/upload/${ogTransform}/${assetSegments.join("/")}`;
  parsed.search = "";
  return parsed.toString();
}
