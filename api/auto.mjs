// Vista previa para WhatsApp/Facebook: /a/ID  ->  og tags del auto  ->  redirige a /?auto=ID
const g = (r, ks) => { for (const k of ks) { if (r[k] != null && String(r[k]).trim() !== "") return String(r[k]).trim(); } return ""; };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function parsePrice(raw) {
  const s = String(raw ?? "").replace(/[^0-9.,]/g, "");
  if (!s) return 0;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  let norm = s;
  if (lastComma > -1 && lastDot > -1) {
    norm = lastDot > lastComma
      ? s.replace(/,/g, "")
      : s.replace(/\./g, "").replace(",", ".");
  } else if (lastComma > -1) {
    const parts = s.split(",");
    norm = parts.length > 2 || /^[1-9]\d{0,2},\d{3}$/.test(s)
      ? s.replace(/,/g, "")
      : s.replace(",", ".");
  } else if (s.indexOf(".") !== lastDot) {
    norm = s.replace(/\./g, "");
  }
  return parseFloat(norm) || 0;
}

export default async function handler(req, res) {
  const id = String(req.query.id || "").trim();
  const host = String(req.headers.host || "localhost:3000");
  const forwardedProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
  const proto = forwardedProto || (host.startsWith("localhost") ? "http" : "https");
  const origin = `${proto}://${host}`;
  let title = "Ruta 593 Garage | Catálogo Diecast Ecuador";
  let desc = "Hot Wheels y autos de colección en Ecuador. Pide por WhatsApp.";
  let image = "";

  try {
    const data = await (await fetch(`${origin}/api/catalogo`)).json();
    const rows = Array.isArray(data) ? data : (data.productos || data.items || []);

    // Misma regla de ID que el catálogo: id de la hoja o número de fila; duplicados con sufijo -2, -3...
    const seen = new Set();
    const list = rows
      .map((row, i) => ({
        row,
        id: g(row, ["id", "ID", "Id"]) || String(i + 1).padStart(3, "0"),
        name: g(row, ["modelo", "Modelo", "MODELO"]),
        price: parsePrice(g(row, ["Precio", "precio", "PRECIO"]))
      }))
      .filter(p => p.name || p.price > 0)
      .map(p => { let key = p.id, n = 2; while (seen.has(key)) key = `${p.id}-${n++}`; seen.add(key); return { ...p, key }; });

    const item = list.find(p => p.key.toLowerCase() === id.toLowerCase());
    if (item) {
      const r = item.row;
      const name = (item.name || "Modelo").split(" - ")[0].trim();
      const tipo = g(r, ["Tipo", "tipo", "TIPO"]) || "Hot Wheels";
      const estado = g(r, ["Estado", "estado", "ESTADO"]).toUpperCase();
      const stock = parseInt(g(r, ["Stock", "stock", "STOCK"]), 10);
      const sold = estado.includes("AGOTADO") || estado.includes("VENDIDO") || (!isNaN(stock) && stock <= 0);
      const precio = item.price > 0 ? `$${item.price.toFixed(2)}` : "Consultar precio";

      title = `${name} | Ruta 593 Garage`;
      desc = `${precio} • ${tipo} • ${sold ? "Agotado" : "Disponible"} • Pídelo por WhatsApp`;

      const foto = g(r, ["foto", "Foto", "FOTO"]);
      if (foto.startsWith("https://res.cloudinary.com/") && foto.includes("/upload/")) {
        image = foto.replace("/upload/", "/upload/c_pad,w_1200,h_630,b_white,f_jpg,q_auto/");
      }
    }
  } catch (e) { /* si falla, queda la tarjeta genérica */ }

  const target = `/?auto=${encodeURIComponent(id)}`;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
  res.status(200).send(`<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Ruta 593 Garage">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
${image ? `<meta property="og:image" content="${esc(image)}">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">` : ""}
<meta property="og:url" content="${esc(origin + "/a/" + encodeURIComponent(id))}">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${esc(target)}">
</head><body><script>location.replace(${JSON.stringify(target)})</script></body></html>`);
}
