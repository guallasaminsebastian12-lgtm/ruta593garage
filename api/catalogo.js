module.exports = async function handler(req, res) {
  const csvUrl = process.env.SHEETS_CSV_URL;
  if (!csvUrl) {
    return res.status(500).send("Falta configurar SHEETS_CSV_URL en Vercel");
  }
  try {
    const response = await fetch(csvUrl);
    if (!response.ok) {
      return res.status(502).send("Error al obtener el inventario");
    }
    const csvText = await response.text();
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=15, stale-while-revalidate=30");
    return res.status(200).send(csvText);
  } catch (error) {
    return res.status(500).send("Error interno al conectar con la hoja");
  }
};
  return rows;
}
