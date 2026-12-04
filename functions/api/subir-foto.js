// Cloudflare Pages Function: /api/subir-foto
// Recibe una foto comprimida desde la PWA Participa, verifica el token de Firebase Auth
// y la guarda en el bucket R2 enlazado como FOTOS_CUENCAS.

const FIREBASE_API_KEY = "AIzaSyDaHQSv6R0Lp5cercT73ZM3-1EZ9nwutw0";
const R2_PUBLIC_BASE = "https://pub-1abdd15afd85479caca305b2856ba585.r2.dev";
const MAX_BYTES = 1.5 * 1024 * 1024; // 1.5 MB máximo (las fotos ya vienen comprimidas a ~120 KB)

const ALLOWED_TYPES = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png"
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization"
    }
  });
}

export async function onRequestOptions() {
  return jsonResponse({ ok: true }, 204);
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    if (!env || !env.FOTOS_CUENCAS) {
      return jsonResponse({ ok: false, error: "El enlace R2 FOTOS_CUENCAS no está configurado en Cloudflare Pages." }, 500);
    }

    // 1. Verificar sesión de Firebase Auth mediante el token Bearer
    const authHeader = request.headers.get("Authorization") || "";
    const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!idToken) {
      return jsonResponse({ ok: false, error: "Debes iniciar sesión antes de subir una fotografía." }, 401);
    }

    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken })
      }
    );

    if (!verifyRes.ok) {
      return jsonResponse({ ok: false, error: "Sesión no válida o expirada. Vuelve a iniciar sesión." }, 401);
    }

    const verifyData = await verifyRes.json();
    const user = verifyData && Array.isArray(verifyData.users) ? verifyData.users[0] : null;
    if (!user || !user.localId) {
      return jsonResponse({ ok: false, error: "No se pudo verificar tu cuenta de usuario." }, 401);
    }

    // 2. Leer el archivo multipart/form-data
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return jsonResponse({ ok: false, error: "No se recibió ningún archivo de imagen." }, 400);
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return jsonResponse({ ok: false, error: "Formato no permitido. Usa WebP, JPEG o PNG." }, 400);
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      return jsonResponse({ ok: false, error: "La imagen excede el tamaño máximo permitido (1.5 MB)." }, 400);
    }

    // 3. Generar ruta ordenada en R2: aportes/YYYY-MM/<uid-corto>-<uuid>.webp
    const now = new Date();
    const ym = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    const uidPrefix = String(user.localId).replace(/[^a-zA-Z0-9]/g, "").slice(0, 8) || "comunidad";
    const randomId = crypto.randomUUID();
    const key = `aportes/${ym}/${uidPrefix}-${randomId}.${ext}`;

    const buffer = await file.arrayBuffer();
    await env.FOTOS_CUENCAS.put(key, buffer, {
      httpMetadata: {
        contentType: file.type,
        cacheControl: "public, max-age=31536000, immutable"
      },
      customMetadata: {
        uid: user.localId,
        uploadedAt: now.toISOString()
      }
    });

    return jsonResponse({
      ok: true,
      key,
      url: `${R2_PUBLIC_BASE}/${key}`
    }, 200);
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: "Error interno al guardar la imagen en R2."
    }, 500);
  }
}
