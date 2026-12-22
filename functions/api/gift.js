const ALPHA = "abcdefghjkmnpqrstuvwxyz23456789";
const clean = (v, max) =>
  String(v || "").replace(/[\x00-\x1f\x7f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

const makeId = () => {
  const b = new Uint8Array(6);
  crypto.getRandomValues(b);
  return Array.from(b, x => ALPHA[x % ALPHA.length]).join("");
};

export async function onRequestPost({ request, env }) {
  if (!env.GIFTS) return Response.json({ error: "KV binding GIFTS not configured" }, { status: 503 });
  const raw = await request.text();
  if (raw.length > 2048) return Response.json({ error: "Payload too large" }, { status: 413 });
  let data;
  try { data = JSON.parse(raw); } catch { return Response.json({ error: "Invalid JSON" }, { status: 400 }); }

  const to = clean(data.to, 30);
  const from = clean(data.from, 30);
  const msg = clean(data.msg, 120);
  if (!to && !from && !msg) return Response.json({ error: "Add a name or message first" }, { status: 400 });

  let id = "";
  for (let i = 0; i < 4; i++) {
    const cand = makeId();
    if (!(await env.GIFTS.get("g:" + cand))) { id = cand; break; }
  }
  if (!id) return Response.json({ error: "Could not allocate ID" }, { status: 500 });

  await env.GIFTS.put("g:" + id, JSON.stringify({ to, from, msg, ts: Date.now() }));
  try {
    const n = (Number(await env.GIFTS.get("c:gift_created")) || 0) + 1;
    await env.GIFTS.put("c:gift_created", String(n));
  } catch {}

  const url = new URL(request.url).origin + "/g/" + id;
  return Response.json({ id, url }, { headers: { "Cache-Control": "no-store" } });
}
