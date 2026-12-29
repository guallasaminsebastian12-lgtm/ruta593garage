import { fetchSheetRows, getLastGoodRows } from "./_lib/catalog.mjs";

export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  try {
    const items = await fetchSheetRows(6000);
    res.setHeader("Cache-Control", "public, s-maxage=20, stale-while-revalidate=60");
    return res.status(200).json({ items });
  } catch (error) {
    const fallback = error?.code === "MISSING_ENV" ? null : getLastGoodRows();
    if (fallback) {
      res.setHeader("Cache-Control", "public, s-maxage=5, stale-while-revalidate=30");
      res.setHeader("X-Catalog-Stale", "1");
      return res.status(200).json({ items: fallback, stale: true });
    }

    res.setHeader("Cache-Control", "no-store");
    if (error?.code === "MISSING_ENV") {
      return res.status(500).json({ error: "Falta configurar SHEETS_CSV_URL en Vercel" });
    }
    if (error?.code === "UPSTREAM_ERROR" || error?.code === "UPSTREAM_TIMEOUT") {
      return res.status(502).json({ error: "Error al obtener el inventario" });
    }
    return res.status(500).json({ error: "Error interno al procesar el catálogo" });
  }
}
