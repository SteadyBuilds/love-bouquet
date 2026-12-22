const safeJson = obj => JSON.stringify(obj)
  .replace(/</g, "\\u003c")
  .replace(/>/g, "\\u003e")
  .replace(/&/g, "\\u0026")
  .replace(/\u2028/g, "\\u2028")
  .replace(/\u2029/g, "\\u2029");

const clean = (v, max) =>
  String(v || "").replace(/[\x00-\x1f\x7f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export async function onRequestGet({ request, env, params }) {
  const id = String(params.id || "").toLowerCase();
  const origin = new URL(request.url).origin;
  if (!/^[a-z0-9]{4,12}$/.test(id) || !env.GIFTS) {
    return Response.redirect(origin + "/", 302);
  }
  const raw = await env.GIFTS.get("g:" + id);
  if (!raw) return Response.redirect(origin + "/", 302);

  let parsed;
  try { parsed = JSON.parse(raw); } catch { return Response.redirect(origin + "/", 302); }
  const gift = {
    id,
    to: clean(parsed.to, 30),
    from: clean(parsed.from, 30),
    msg: clean(parsed.msg, 120),
  };

  const title = gift.to ? `For ${gift.to} \u2014 A Bouquet That Never Fades` : "A Bouquet That Never Fades";
  const desc = gift.msg
    ? (gift.from ? `${gift.msg} \u2014 ${gift.from}` : gift.msg)
    : (gift.from
      ? `${gift.from} sent you a bouquet. All the words belong to you.`
      : "All the words belong to you. Tap any petal to read it up close.");
  const pageUrl = `${origin}/g/${id}`;
  const imgUrl = `${origin}/preview.jpg`;

  const assetRes = await env.ASSETS.fetch(new Request(origin + "/", { headers: { Accept: "text/html" } }));
  const setContent = val => ({ element(el) { el.setAttribute("content", val); } });

  const transformed = new HTMLRewriter()
    .on("title", { element(el) { el.setInnerContent(title); } })
    .on('meta[name="description"]', setContent(desc))
    .on('meta[property="og:title"]', setContent(title))
    .on('meta[property="og:description"]', setContent(desc))
    .on('meta[property="og:url"]', setContent(pageUrl))
    .on('meta[property="og:image"]', setContent(imgUrl))
    .on('meta[name="twitter:title"]', setContent(title))
    .on('meta[name="twitter:description"]', setContent(desc))
    .on('meta[name="twitter:image"]', setContent(imgUrl))
    .on("head", {
      element(el) {
        el.append(`<script id="bq-gift-data">window.__BQ_GIFT__=${safeJson(gift)};</script>`, { html: true });
      },
    })
    .transform(assetRes);

  const headers = new Headers(transformed.headers);
  headers.set("Content-Type", "text/html; charset=utf-8");
  headers.set("Cache-Control", "public, max-age=3600, s-maxage=86400");
  headers.delete("content-length");
  return new Response(transformed.body, { status: 200, headers });
}
