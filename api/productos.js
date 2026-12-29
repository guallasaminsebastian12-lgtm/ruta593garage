module.exports = async function handler(req, res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  res.setHeader("CDN-Cache-Control", "no-store");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return res.status(405).send("Método no permitido");
  }

  const csvUrl = process.env.SHEETS_CSV_URL;
  if (!csvUrl) {
    return res.status(500).send("Configuración de inventario no disponible");
  }

  try {
    const upstreamUrl = new URL(csvUrl.trim());
    upstreamUrl.searchParams.set("_t", String(Math.floor(Date.now() / 30000)));

    const response = await fetch(upstreamUrl.toString(), {
      cache: "no-store",
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) {
      return res.status(502).send("Error al obtener el inventario");
    }
    const csvText = await response.text();
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    if (req.method === "HEAD") {
      return res.status(200).end();
    }
    return res.status(200).send(csvText);
  } catch (error) {
    return res.status(500).send("Error interno al conectar con la hoja");
  }
};
