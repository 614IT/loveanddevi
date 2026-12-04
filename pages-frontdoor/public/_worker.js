// Love and Devi — Pages front door.
// loveanddevi.pages.dev forwards every request to the "loveanddevi" Worker
// (EmDash CMS + D1/R2) through the APP service binding.
// Set MAINTENANCE="on" (wrangler.toml [env.production.vars]) to show the
// branded holding page on public pages while the admin and assets stay reachable.

const MAINTENANCE_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#102319">
<title>We'll Be Right Back — Love and Devi</title><link rel="icon" href="/favicon.ico">
<style>
:root{color-scheme:dark;font-family:Inter,Arial,sans-serif;background:#102319;color:#f9f6ef}
*{box-sizing:border-box}body{position:relative;isolation:isolate;display:grid;grid-template-rows:auto 1fr;min-height:100svh;margin:0;padding:clamp(1.5rem,5vw,5rem);background:#102319;color:#f9f6ef;font:400 1rem/1.65 Inter,Arial,sans-serif}
picture,picture::after{position:absolute;inset:0}picture{z-index:-1}picture::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#101e14ed 2%,#101e14c9 29%,#101e1480 49%,#12301e20 82%)}
img{width:100%;height:100%;object-fit:cover;object-position:44% center}.wordmark{font-weight:800;letter-spacing:.04em;text-transform:uppercase;text-shadow:0 2px 16px #0009}
main{align-self:center;max-width:34rem;padding-block:3rem 4rem}p{margin:0 0 .7rem;color:#f3d77b;letter-spacing:.16em;text-transform:uppercase;font-size:.78rem;font-weight:700}h1{margin:0;font:400 clamp(2.6rem,5.5vw,5rem)/1.05 Georgia,serif;text-wrap:balance;text-shadow:0 2px 18px #0008}a{display:inline-flex;align-items:center;min-height:44px;margin-top:1.25rem;color:#ffe4a8;text-underline-offset:.25em}a:hover{color:#fff4d6}a:focus-visible{outline:2px solid currentColor;outline-offset:5px}
@media(max-width:700px){picture::after{background:linear-gradient(180deg,#101e14b5 0%,#101e1440 30%,#101e14e6 72%,#101e14fa 100%)}main{align-self:end;padding-block:4rem 1rem}}
</style></head>
<body><picture aria-hidden="true"><source media="(max-width:700px)" srcset="/images/optimized/home-hero-768.webp"><img src="/images/optimized/home-hero-1500.webp" alt="" fetchpriority="high"></picture>
<header class="wordmark">Love and Devi</header><main><h1>We'll Be Right Back</h1><a href="mailto:loveanddevi@gmail.com">Email Love and Devi</a></main></body></html>`;

const ALWAYS_PASS = /^\/(_emdash|_astro|_image|images|styles|fonts)(\/|$)|\.(ico|png|jpe?g|webp|avif|svg|css|js|woff2?|txt|xml)$/i;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (env.MAINTENANCE === "on" && !ALWAYS_PASS.test(url.pathname)) {
      return new Response(MAINTENANCE_HTML, {
        status: 503,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
          "retry-after": "3600",
          "x-robots-tag": "noindex",
        },
      });
    }
    return env.APP.fetch(request);
  },
};
