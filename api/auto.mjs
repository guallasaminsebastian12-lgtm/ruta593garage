import {
  fetchSheetRows,
  getLastGoodRows,
  findCatalogItemById,
  buildCloudinaryOgImage
} from "./_lib/catalog.mjs";

const PREVIEW_BOT_RE =
  /WhatsApp|facebookexternalhit|Facebot|Twitterbot|TelegramBot|Discordbot|Slackbot|LinkedInBot|Pinterest|Googlebot/i;

const esc = s =>
  String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));

export function isPreviewBot(userAgent) {
  return PREVIEW_BOT_RE.test(String(userAgent ?? ""));
}

export default async function handler(req, res) {
  const id = String(req.query?.id || "").trim();
  const target = id ? `/?auto=${encodeURIComponent(id)}` : "/";
  const ua = String(req.headers?.["user-agent"] || "");

  if (!isPreviewBot(ua)) {
    res.setHeader("Location", target);
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Vary", "User-Agent");
    return res.status(302).end();
  }

  const host = String(req.headers?.host || "ruta593garage.vercel.app");
  const forwardedProto = String(req.headers?.["x-forwarded-proto"] || "")
    .split(",")[0]
    .trim();
  const proto =
    forwardedProto || (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
  const origin = `${proto}://${host}`;
  const fallbackImage = `${origin}/assets/og-cover.png`;

  let title = "Ruta 593 Garage | Catálogo Diecast Ecuador";
  let desc = "Hot Wheels y autos de colección en Ecuador. Pide por WhatsApp.";
  let image = fallbackImage;

  if (id) {
    let rows = null;
    try {
      rows = await fetchSheetRows(6000);
    } catch {
      rows = getLastGoodRows();
    }
    try {
      const item = rows ? findCatalogItemById(rows, id) : undefined;
      if (item) {
        const precio = item.price > 0 ? `$${item.price.toFixed(2)}` : "Consultar precio";
        title = `${item.name || "Modelo"} | Ruta 593 Garage`;
        desc = `${precio} • ${item.tipo} • ${item.isSold ? "Agotado" : "Disponible"} • Pídelo por WhatsApp`;
        image = buildCloudinaryOgImage(item.foto, fallbackImage);
      }
    } catch {
      image = fallbackImage;
    }
  }

  const shareUrl = id ? `${origin}/a/${encodeURIComponent(id)}` : origin;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "private, max-age=0, s-maxage=0, must-revalidate");
  res.setHeader("Vary", "User-Agent");
  return res.status(200).send(`<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Ruta 593 Garage">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="${esc(shareUrl)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(image)}">
<meta http-equiv="refresh" content="0;url=${esc(target)}">
</head><body><script>location.replace(${JSON.stringify(target)})</script></body></html>`);
}
