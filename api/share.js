const SITE_ORIGIN = "https://elite-pc-ec.vercel.app";
const DEFAULT_LOGO_URL = `${SITE_ORIGIN}/logo.png`;
const DEFAULT_TITLE = "ELITE PC EC | Hardware • Gaming • Peripherals";
const DEFAULT_DESC = "Catálogo de componentes de PC y periféricos gaming en Quito.";
const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,32}$/;
const CLOUDINARY_PREFIX = "https://res.cloudinary.com/zmkofihi/image/upload/";

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function norm(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function num(s) {
  s = String(s || "").replace(/[^0-9.,]/g, "");
  const c = s.lastIndexOf(",");
  const p = s.lastIndexOf(".");
  if (c > -1 && p > -1) {
    s = c > p ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (c > -1) {
    s = /,\d{1,2}$/.test(s) ? s.replace(",", ".") : s.replace(/,/g, "");
  }
  return parseFloat(s);
}

function parseCSV(text) {
  const filas = [];
  let f = [];
  let c = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          c += '"';
          i++;
        } else {
          q = false;
        }
      } else {
        c += ch;
      }
    } else if (ch === '"') {
      q = true;
    } else if (ch === ",") {
      f.push(c);
      c = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      f.push(c);
      c = "";
      filas.push(f);
      f = [];
    } else {
      c += ch;
    }
  }
  if (c !== "" || f.length) {
    f.push(c);
    filas.push(f);
  }
  return filas;
}

function estadoPublico(estado, stock) {
  const e = norm(estado);
  if (e.includes("agotado") || e.includes("no disponible") || stock <= 0) {
    return "Agotado";
  }
  return "Disponible";
}

function formatPriceNumber(val) {
  return Number(val).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function getOgPhoto(rawUrl) {
  const clean = String(rawUrl || "").trim();
  if (
    !clean.startsWith(CLOUDINARY_PREFIX) ||
    clean.includes("..") ||
    /\s/.test(clean)
  ) {
    return {
      url: DEFAULT_LOGO_URL,
      type: "image/png",
      isOgCard: false
    };
  }

  let rest = clean.slice(CLOUDINARY_PREFIX.length);
  const hasTrim = rest.startsWith("e_trim/");
  if (hasTrim) {
    rest = rest.slice("e_trim/".length);
  }
  // Si hubiera transformaciones previas antes de v1234/, conservar la ruta del asset
  const versionMatch = rest.match(/(v\d+\/.+)$/);
  // La extensión del archivo prevalece sobre f_jpg en Cloudinary: se fuerza .jpg
  // para que WhatsApp no reciba PNG/WebP pesados (>300 KB).
  const assetPath = (versionMatch ? versionMatch[1] : rest)
    .replace(/[?#].*$/, "")
    .replace(/\.[a-zA-Z0-9]{2,5}$/, "") + ".jpg";

  const transform = hasTrim
    ? "e_trim/f_jpg,q_80,c_pad,w_1200,h_630,b_white"
    : "f_jpg,q_80,c_pad,w_1200,h_630,b_white";

  return {
    url: `${CLOUDINARY_PREFIX}${transform}/${assetPath}`,
    type: "image/jpeg",
    isOgCard: true
  };
}

function buildOgDescription(specs, estado, stock) {
  const stockText =
    estado === "Agotado" ? "Agotado" : `Disponible (Stock: ${stock})`;
  const cleanSpecs = String(specs || "Componente original con garantía ELITE PC EC.")
    .replace(/\s+/g, " ")
    .trim();

  const suffix = ` · ${stockText}`;
  const maxSpecsLen = Math.max(20, 155 - suffix.length);
  const shortSpecs =
    cleanSpecs.length > maxSpecsLen
      ? `${cleanSpecs.slice(0, maxSpecsLen - 1).trimEnd()}…`
      : cleanSpecs;

  return `${shortSpecs}${suffix}`;
}

function renderHtml({
  ogType,
  title,
  description,
  imageUrl,
  imageType,
  includeDimensions,
  ogUrl,
  redirectPath
}) {
  const safeOgType = escapeHtml(ogType);
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeImg = escapeHtml(imageUrl);
  const safeImgType = escapeHtml(imageType);
  const safeOgUrl = escapeHtml(ogUrl);
  const safeRedirectAttr = escapeHtml(redirectPath);

  const dimensionTags = includeDimensions
    ? `\n  <meta property="og:image:width" content="1200">\n  <meta property="og:image:height" content="630">`
    : "";

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeTitle}</title>
  <meta property="og:type" content="${safeOgType}">
  <meta property="og:site_name" content="ELITE PC EC">
  <meta property="og:title" content="${safeTitle}">
  <meta property="og:description" content="${safeDesc}">
  <meta property="og:image" content="${safeImg}">
  <meta property="og:image:type" content="${safeImgType}">${dimensionTags}
  <meta property="og:url" content="${safeOgUrl}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${safeTitle}">
  <meta name="twitter:description" content="${safeDesc}">
  <meta name="twitter:image" content="${safeImg}">
  <meta http-equiv="refresh" content="0;url=${safeRedirectAttr}">
  <script>window.location.replace(${JSON.stringify(redirectPath)});</script>
</head>
<body>
  <p>Redirigiendo al catálogo de <a href="${safeRedirectAttr}">ELITE PC EC</a>...</p>
</body>
</html>`;
}

function sendGeneralFallback(req, res) {
  const html = renderHtml({
    ogType: "website",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESC,
    imageUrl: DEFAULT_LOGO_URL,
    imageType: "image/png",
    includeDimensions: false,
    ogUrl: SITE_ORIGIN,
    redirectPath: "/"
  });
  if (req.method === "HEAD") {
    return res.status(200).end();
  }
  return res.status(200).send(html);
}

module.exports = async function handler(req, res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return res.status(405).send("Método no permitido");
  }

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader(
    "Cache-Control",
    "public, s-maxage=300, stale-while-revalidate=600"
  );

  const rawItem = Array.isArray(req.query?.item)
    ? req.query.item[0]
    : req.query?.item;
  const itemParam = typeof rawItem === "string" ? rawItem.trim() : "";

  if (!VALID_ID_REGEX.test(itemParam)) {
    return sendGeneralFallback(req, res);
  }

  const csvUrl = process.env.SHEETS_CSV_URL;
  if (!csvUrl) {
    return sendGeneralFallback(req, res);
  }

  try {
    const response = await fetch(csvUrl, {
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) {
      return sendGeneralFallback(req, res);
    }

    const csvText = await response.text();
    const filas = parseCSV(csvText).filter(r => r.some(x => x.trim()));
    if (!filas.length) {
      return sendGeneralFallback(req, res);
    }

    const cab = filas.shift().map(norm);
    const col = n => cab.indexOf(n);
    const targetLower = itemParam.toLowerCase();

    let found = null;
    for (const r of filas) {
      const g = n => (col(n) < 0 ? "" : (r[col(n)] || "").trim());
      const id = g("id");
      if (!id || !VALID_ID_REGEX.test(id)) continue;
      if (id.toLowerCase() !== targetLower) continue;

      const producto = g("producto");
      const precio = num(g("precio"));
      const estadoRaw = g("estado");
      const oculto = norm(estadoRaw).includes("oculto");
      if (!producto || norm(producto) === "producto" || isNaN(precio) || oculto) {
        continue;
      }

      const stock = parseInt(g("stock"), 10) || 0;
      found = {
        id,
        producto,
        especificaciones: g("especificaciones"),
        precio,
        stock,
        estado: estadoPublico(estadoRaw, stock),
        foto: g("foto")
      };
      break;
    }

    if (!found) {
      return sendGeneralFallback(req, res);
    }

    const encodedSafeId = encodeURIComponent(found.id);
    const redirectPath = `/?item=${encodedSafeId}`;
    const ogUrl = `${SITE_ORIGIN}/p/${encodedSafeId}`;
    const precioFormateado = formatPriceNumber(found.precio);
    const photo = getOgPhoto(found.foto);

    const html = renderHtml({
      ogType: "product",
      title: `${found.producto} — $${precioFormateado} | ELITE PC EC`,
      description: buildOgDescription(
        found.especificaciones,
        found.estado,
        found.stock
      ),
      imageUrl: photo.url,
      imageType: photo.type,
      includeDimensions: photo.isOgCard,
      ogUrl,
      redirectPath
    });

    if (req.method === "HEAD") {
      return res.status(200).end();
    }
    return res.status(200).send(html);
  } catch (error) {
    return sendGeneralFallback(req, res);
  }
};
