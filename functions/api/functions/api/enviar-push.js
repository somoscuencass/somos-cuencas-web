// Cloudflare Pages Function: /api/enviar-push
// Permite al administrador (alejoblancop@gmail.com) enviar avisos Push por FCM
// usando Web Crypto API + FIREBASE_SERVICE_ACCOUNT (sin dependencias pesadas).

const FIREBASE_API_KEY = "AIzaSyDaHQSv6R0Lp5cercT73ZM3-1EZ9nwutw0";
const ADMIN_EMAIL = "alejoblancop@gmail.com";

function jsonRes(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" }
  });
}

function base64UrlEncode(input) {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : new Uint8Array(input);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function pemToArrayBuffer(pem) {
  const clean = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

async function getServiceAccountAccessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64UrlEncode(JSON.stringify({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600
  }));

  const signingInput = `${header}.${claim}`;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(sa.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(signingInput));
  const jwt = `${signingInput}.${base64UrlEncode(sigBuf)}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}`
  });
  const tokenJson = await tokenRes.json();
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error("No se pudo obtener token OAuth2 de Firebase Service Account.");
  }
  return tokenJson.access_token;
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const authHeader = request.headers.get("Authorization") || "";
    const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!idToken) return jsonRes({ ok: false, error: "Token requerido." }, 401);

    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken })
      }
    );
    const lookupJson = await lookupRes.json();
    const user = lookupJson && lookupJson.users && lookupJson.users[0];
    if (!user || user.email !== ADMIN_EMAIL) {
      return jsonRes({ ok: false, error: "Solo el administrador puede enviar avisos push." }, 403);
    }

    if (!env.FIREBASE_SERVICE_ACCOUNT) {
      return jsonRes({ ok: false, error: "Falta configurar FIREBASE_SERVICE_ACCOUNT en Cloudflare." }, 500);
    }

    const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
    const accessToken = await getServiceAccountAccessToken(sa);

    const body = await request.json();
    const title = String(body.title || "Somos Cuencas").slice(0, 100);
    const msgBody = String(body.body || "").slice(0, 240);
    const url = String(body.url || "/participa.html").slice(0, 220);
    const tokens = Array.isArray(body.tokens) ? body.tokens.filter(Boolean) : [];

    if (!msgBody || !tokens.length) {
      return jsonRes({ ok: false, error: "Indica un mensaje y al menos un suscriptor." }, 400);
    }

    let sent = 0;
    const fcmEndpoint = `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`;

    for (const fcmToken of tokens) {
      const r = await fetch(fcmEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          message: {
            token: fcmToken,
            notification: { title, body: msgBody },
            webpush: {
              fcm_options: { link: url }
            },
            data: { url }
          }
        })
      });
      if (r.ok) sent += 1;
    }

    return jsonRes({ ok: true, sent, total: tokens.length }, 200);
  } catch (err) {
    return jsonRes({ ok: false, error: err.message || "Error enviando notificaciones push." }, 500);
  }
}
