// Cloudflare Pages Function: /api/notificar-moderacion
// Envía alerta instantánea a Telegram y correo por Resend cuando se registra
// un aporte fotográfico o un evento comunitario pendiente de moderación.

const ADMIN_EMAIL = "alejoblancop@gmail.com";
const DEFAULT_FROM = "Somos Cuencas <onboarding@resend.dev>";

function jsonRes(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" }
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const tipo = body.tipo === "evento" ? "Evento comunitario" : "Aporte fotográfico";
    const titulo = String(body.titulo || "Sin título").slice(0, 140);
    const cuenca = String(body.cuenca || "Sin cuenca detectada").slice(0, 120);
    const autor = String(body.autor || "Participante").slice(0, 100);
    const fechaEvento = body.fechaEvento ? `\n📅 Fecha evento: ${String(body.fechaEvento)}` : "";
    const resumen = String(body.descripcion || "").slice(0, 260);
    const enlaceMod = "https://somoscuencas.com/participa.html";

    const telegramText =
      `🌊 *Nuevo ${tipo} por moderar — Somos Cuencas*\n` +
      `• *Título:* ${titulo}\n` +
      `• *Cuenca:* ${cuenca}\n` +
      `• *Autor:* ${autor}${fechaEvento}\n` +
      `• *Relato:* ${resumen}\n` +
      `👉 Revisar en: ${enlaceMod}`;

    const tasks = [];

    // 1. Notificación a Telegram
    if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
      tasks.push(
        fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: env.TELEGRAM_CHAT_ID,
            text: telegramText,
            parse_mode: "Markdown"
          })
        }).catch(() => null)
      );
    }

    // 2. Notificación por correo vía Resend
    if (env.RESEND_API_KEY) {
      const htmlBody = `
        <div style="font-family:sans-serif;line-height:1.5;color:#1C1E1D;">
          <h2 style="color:#647759;margin-bottom:8px;">Nuevo ${tipo} por moderar</h2>
          <p><strong>Título:</strong> ${titulo}</p>
          <p><strong>Cuenca:</strong> ${cuenca}</p>
          <p><strong>Autor:</strong> ${autor}</p>
          ${body.fechaEvento ? `<p><strong>Fecha del evento:</strong> ${body.fechaEvento}</p>` : ""}
          <p><strong>Contexto:</strong> ${resumen}</p>
          <p style="margin-top:16px;">
            <a href="${enlaceMod}" style="background:#647759;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:600;">
              Abrir panel de moderación
            </a>
          </p>
        </div>`;

      tasks.push(
        fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${env.RESEND_API_KEY}`
          },
          body: JSON.stringify({
            from: DEFAULT_FROM,
            to: [ADMIN_EMAIL],
            subject: `[Somos Cuencas · Moderación] ${tipo}: ${titulo}`,
            html: htmlBody
          })
        }).catch(() => null)
      );
    }

    await Promise.all(tasks);
    return jsonRes({ ok: true }, 200);
  } catch (err) {
    return jsonRes({ ok: false, error: "Error enviando alertas de moderación." }, 500);
  }
}
