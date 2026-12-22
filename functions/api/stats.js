const same = (a, b) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

export async function onRequestGet({ request, env }) {
  if (!env.STATS_KEY) {
    return Response.json({ error: "Set STATS_KEY env var in Cloudflare Pages" }, { status: 403 });
  }
  const provided = new URL(request.url).searchParams.get("key") || "";
  if (!same(provided, String(env.STATS_KEY))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!env.GIFTS) return Response.json({ error: "KV binding GIFTS not configured" }, { status: 503 });

  const keys = ["gift_created", "gift_open", "share_click", "first_tap"];
  const out = {};
  for (const k of keys) out[k] = Number(await env.GIFTS.get("c:" + k)) || 0;
  return Response.json(out, { headers: { "Cache-Control": "no-store" } });
}
