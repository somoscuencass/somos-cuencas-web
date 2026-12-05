// Cloudflare Pages Function: /api/subir-foto
// POST: Recibe una imagen comprimida (hasta 1.5 MB) o un documento (PDF, DOCX, XLSX, CSV hasta 20 MB)
//       desde la PWA Participa, verifica Firebase Auth y lo guarda en el bucket R2 FOTOS_CUENCAS.
// DELETE: Elimina una imagen o documento del bucket R2 cuando el autor o el administrador borran un aporte.

const FIREBASE_API_KEY = "AIzaSyDaHQSv6R0Lp5cercT73ZM3-1EZ9nwutw0";
const ADMIN_EMAIL = "alejoblancop@gmail.com";
const R2_PUBLIC_BASE = "https://pub-1abdd15afd85479caca305b2856ba585.r2.dev";

const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024; // 1.5 MB máximo para imágenes
const MAX_DOC_BYTES = 20 * 1024 * 1024;    // 20 MB máximo para documentos

const ALLOWED_IMAGE_TYPES = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png"
};

const ALLOWED_DOC_TYPES = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "text/csv": "csv",
  "application/csv": "csv"
};

const EXT_TO_MIME = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv"
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization"
    }
  });
}

async function verifyFirebaseUser(request) {
  const authHeader = request.headers.get("Authorization") || "";
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!idToken) return null;

  const verifyRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken })
    }
  );
  if (!verifyRes.ok) return null;
  const verifyData = await verifyRes.json();
  const user = verifyData && Array.isArray(verifyData.users) ? verifyData.users[0] : null;
  return user && user.localId ? user : null;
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

    const user = await verifyFirebaseUser(request);
    if (!user) {
      return jsonResponse({ ok: false, error: "Debes iniciar sesión antes de subir un archivo." }, 401);
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return jsonResponse({ ok: false, error: "No se recibió ningún archivo." }, 400);
    }

    const rawName = String(file.name || "").trim();
    const nameExt = rawName.includes(".") ? rawName.split(".").pop().toLowerCase() : "";

    const imgExt = ALLOWED_IMAGE_TYPES[file.type];
    const docExt = ALLOWED_DOC_TYPES[file.type] || (EXT_TO_MIME[nameExt] ? nameExt : "");

    if (!imgExt && !docExt) {
      return jsonResponse({
        ok: false,
        error: "Formato no permitido. Usa imágenes (WebP, JPEG, PNG) o documentos (PDF, DOC, DOCX, XLS, XLSX, CSV)."
      }, 400);
    }

    const isDoc = Boolean(docExt) && !imgExt;
    const ext = isDoc ? docExt : imgExt;
    const maxAllowed = isDoc ? MAX_DOC_BYTES : MAX_IMAGE_BYTES;

    if (file.size <= 0 || file.size > maxAllowed) {
      return jsonResponse({
        ok: false,
        error: isDoc
          ? "El documento excede el tamaño máximo permitido (20 MB). Para expedientes más pesados usa un enlace de Drive."
          : "La imagen excede el tamaño máximo permitido (1.5 MB)."
      }, 400);
    }

    const now = new Date();
    const ym = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    const uidPrefix = String(user.localId).replace(/[^a-zA-Z0-9]/g, "").slice(0, 8) || "comunidad";
    const randomId = crypto.randomUUID();
    const folder = isDoc ? "documentos" : "aportes";
    const key = `${folder}/${ym}/${uidPrefix}-${randomId}.${ext}`;
    const contentType = isDoc ? (EXT_TO_MIME[ext] || file.type || "application/octet-stream") : file.type;

    const buffer = await file.arrayBuffer();
    const httpMetadata = {
      contentType,
      cacheControl: "public, max-age=31536000, immutable"
    };
    if (isDoc && ext !== "pdf") {
      const safeDownloadName = rawName.replace(/[^a-zA-Z0-9._-]/g, "_") || `documento.${ext}`;
      httpMetadata.contentDisposition = `attachment; filename="${safeDownloadName}"`;
    }

    await env.FOTOS_CUENCAS.put(key, buffer, {
      httpMetadata,
      customMetadata: {
        uid: user.localId,
        originalName: rawName.slice(0, 140),
        uploadedAt: now.toISOString()
      }
    });

    return jsonResponse({
      ok: true,
      key,
      kind: isDoc ? "documento" : "imagen",
      url: `${R2_PUBLIC_BASE}/${key}`
    }, 200);
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: "Error interno al guardar el archivo en R2."
    }, 500);
  }
}

export async function onRequestDelete(context) {
  const { request, env } = context;

  try {
    if (!env || !env.FOTOS_CUENCAS) {
      return jsonResponse({ ok: false, error: "R2 no configurado." }, 500);
    }

    const user = await verifyFirebaseUser(request);
    if (!user) {
      return jsonResponse({ ok: false, error: "No autorizado." }, 401);
    }

    const body = await request.json().catch(() => ({}));
    const key = String(body.key || "").trim();
    if (!key || (!key.startsWith("aportes/") && !key.startsWith("documentos/"))) {
      return jsonResponse({ ok: false, error: "Clave de archivo inválida." }, 400);
    }

    const isAdmin = user.email === ADMIN_EMAIL;
    const uidPrefix = String(user.localId).replace(/[^a-zA-Z0-9]/g, "").slice(0, 8);
    const filename = key.split("/").pop() || "";
    const isOwner = uidPrefix && filename.startsWith(`${uidPrefix}-`);

    if (!isAdmin && !isOwner) {
      return jsonResponse({ ok: false, error: "No tienes permiso para eliminar este archivo." }, 403);
    }

    await env.FOTOS_CUENCAS.delete(key);
    return jsonResponse({ ok: true }, 200);
  } catch (err) {
    return jsonResponse({ ok: false, error: "Error al eliminar el archivo en R2." }, 500);
  }
}
