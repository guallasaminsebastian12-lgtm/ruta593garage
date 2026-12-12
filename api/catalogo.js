module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Método no permitido" });
  }

  const csvUrl = process.env.SHEETS_CSV_URL;
  if (!csvUrl) {
    return res.status(500).json({ error: "Falta configurar SHEETS_CSV_URL en Vercel" });
  }

  try {
    const response = await fetch(csvUrl, {
      headers: { "User-Agent": "Ruta593Garage-CatalogProxy/1.0" }
    });

    if (!response.ok) {
      return res.status(502).json({ error: "No se pudo obtener el inventario" });
    }

    const csvText = await response.text();
    const rows = parseCSV(csvText);

    if (rows.length < 2) {
      return res.status(200).json({ items: [] });
    }

    const headers = rows[0].map((h) => h.trim());
    const allowedFields = ["id", "modelo", "Tipo", "Precio", "Stock", "Estado", "fabricante", "foto"];

    const items = rows
      .slice(1)
      .map((cols) => {
        const item = {};
        headers.forEach((header, idx) => {
          if (allowedFields.includes(header)) {
            item[header] = (cols[idx] || "").trim();
          }
        });
        if (item.foto && !item.foto.startsWith("https://res.cloudinary.com/")) {
          item.foto = "";
        }
        return item;
      })
      .filter(
        (row) =>
          row.modelo &&
          row.modelo.toLowerCase() !== "modelo" &&
          row.modelo !== ""
      );

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");

    return res.status(200).json({ items });
  } catch (err) {
    return res.status(500).json({ error: "Error interno al procesar el catálogo" });
  }
};

function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell);
        cell = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
        i++;
      } else if (ch === "\n" || ch === "\r") {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}
