import type { APIRoute } from "astro";
import { getEmDashCollection, getSeoMeta } from "emdash";
import { getRequestContext, runWithContext } from "emdash/request-context";
import { getPublishedProducts, productPath } from "../utils/shop";
import { writingEntryPath } from "../utils/writing";
import { getPublishedWriting } from "../utils/writing-queries";
import { escapeXml } from "../utils/xml";

export const GET: APIRoute = async ({ cache, site, url }) => {
	const publish = { status: "published" } as const;
	const read = () => Promise.all([
		getEmDashCollection("pages", publish),
		getEmDashCollection("emvb_pages", publish),
		getPublishedWriting("poems"),
		getPublishedWriting("blog-entries"),
	]);
	const context = getRequestContext();
	const results = context?.editMode || context?.preview
		? await runWithContext({ ...context, editMode: false, preview: undefined }, read)
		: await read();
	if (results.some(result => result.error)) {
		return new Response("Sitemap temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
	}
	if (cache?.enabled) for (const result of results) cache.set(result.cacheHint);

	const [native, visual, poems, blog] = results;
	const origin = site?.origin ?? url.origin;
	const pagePath = (slug: string) => slug === "home" ? "/" : `/${encodeURIComponent(slug)}`;
	const pages = new Map([...native.entries, ...visual.entries].map(entry => [entry.id, entry]));
	const paths = new Set(["/poems", "/blog-entries"]);
	if (visual.entries.some(entry => entry.id === "shop")) {
		const products = await getPublishedProducts();
		if (products.error) {
			return new Response("Sitemap temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
		}
		if (cache?.enabled) cache.set(products.cacheHint);
		for (const entry of products.entries) {
			if (entry.data.local_example) continue;
			const path = productPath(entry.id);
			if (!getSeoMeta(entry, { siteUrl: origin, path }).robots?.includes("noindex")) paths.add(path);
		}
	}
	for (const entry of pages.values()) {
		const path = pagePath(entry.id);
		if (path === "/pricing" || path === "/poems" || path === "/blog-entries") continue;
		if (getSeoMeta(entry, { siteUrl: origin, path }).robots?.includes("noindex")) continue;
		paths.add(path);
	}
	for (const [series, entries] of [["poems", poems.entries], ["blog-entries", blog.entries]] as const) {
		for (const entry of entries) {
			const path = writingEntryPath(series, entry.id);
			if (!getSeoMeta(entry, { siteUrl: origin, path }).robots?.includes("noindex")) paths.add(path);
		}
	}

	const links = [...paths].sort().map(path => `  <url><loc>${escapeXml(new URL(path, origin).href)}</loc></url>`);
	return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${links.join("\n")}
</urlset>`, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
