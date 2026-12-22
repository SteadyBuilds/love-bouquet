const ALLOWED = new Set(["gift_open", "share_click", "first_tap"]);
const BOT_RE = /bot|crawler|spider|whatsapp|telegram|facebookexternalhit|slackbot|discordbot|preview|curl|wget/i;

export async function onRequestPost({ request, env }) {
  if (!env.GIFTS) return new Response(null, { status: 204 });
  const ua = request.headers.get("user-agent") || "";
  if (!ua || BOT_RE.test(ua)) return new Response(null, { status: 204 });

  let raw = "";
  try { raw = await request.text(); } catch { return new Response(null, { status: 204 }); }
  if (raw.length > 256) return new Response(null, { status: 204 });

  let e = "";
  try { e = String(JSON.parse(raw).e || ""); } catch { return new Response(null, { status: 204 }); }
  if (!ALLOWED.has(e)) return new Response(null, { status: 400 });

  const key = "c:" + e;
  try {
    const n = (Number(await env.GIFTS.get(key)) || 0) + 1;
    await env.GIFTS.put(key, String(n));
  } catch {}
  return new Response(null, { status: 204 });
}
