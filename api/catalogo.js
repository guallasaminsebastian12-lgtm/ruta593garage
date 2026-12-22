function parseCSV(text) {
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
    } else {
      if (ch === '"') {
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
  }

  if (cur.length > 0 || row.length > 0) {
    row.push(cur);
    rows.push(row);
  }

  return rows;
}

module.exports = async function handler(req, res) {
  const csvUrl = process.env.SHEETS_CSV_URL;
  if (!csvUrl) {
    return res.status(500).json({ error: "Falta configurar SHEETS_CSV_URL en Vercel" });
  }

  try {
    const response = await fetch(csvUrl);
    if (!response.ok) {
      return res.status(502).json({ error: "Error al obtener el inventario" });
    }

    const csvText = (await response.text()).replace(/^\uFEFF/, "");
    const rows = parseCSV(csvText);

    if (rows.length < 2) {
      return res.status(200).json({ items: [] });
    }

    const headers = rows[0].map(h => h.trim());
    const items = rows.slice(1)
      .map(cols => {
        const obj = {};
        headers.forEach((header, idx) => {
          obj[header] = (cols[idx] || "").trim();
        });
        return obj;
      })
      .filter(item => {
        const modelo = (item.modelo || item.Modelo || item.MODELO || "").trim();
        return modelo !== "" && modelo.toLowerCase() !== "modelo";
      });

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=15, stale-while-revalidate=30");
    return res.status(200).json({ items });
  } catch (error) {
    return res.status(500).json({ error: "Error interno al procesar el catálogo" });
  }
};
