import { escapeHTML, toHTML } from "@portabletext/to-html";
import type { APIRoute } from "astro";
import { extractPlainText, type PortableTextBlock } from "emdash";
import { isWritingSeries, publications, writingEntryPath } from "../../utils/writing";
import { getPublishedWriting } from "../../utils/writing-queries";
import { escapeXml } from "../../utils/xml";

function absoluteUrl(value: unknown, base: URL, protocols: readonly string[]) {
	if (typeof value !== "string" || !value.trim()) return;
	const url = URL.parse(value, base);
	if (url && protocols.includes(url.protocol)) return url.href;
}

function renderWriting(content: PortableTextBlock[], postUrl: URL) {
	function image(value: { asset?: { url?: string; _ref?: string }; alt?: string; caption?: string }) {
		const asset = value.asset;
		const media = asset?.url || (asset?._ref && `/_emdash/api/media/file/${encodeURIComponent(asset._ref)}`);
		const src = absoluteUrl(media, new URL(postUrl.origin), ["https:", "http:"]);
		if (!src) return "";
		const photo = `<img src="${escapeHTML(src)}" alt="${escapeHTML(value.alt ?? "")}" />`;
		return value.caption ? `<figure>${photo}<figcaption>${escapeHTML(value.caption)}</figcaption></figure>` : photo;
	}

	return toHTML(content, {
		onMissingComponent: false,
		components: {
			types: {
				image: ({ value }) => image(value),
				gallery: ({ value }) => Array.isArray(value.images) ? value.images.map(image).join("\n") : "",
				break: () => "<hr />",
			},
			marks: {
				link: ({ value, children }) => {
					const href = absoluteUrl(value?.href, postUrl, ["https:", "http:", "mailto:", "tel:"]);
					return href ? `<a href="${escapeHTML(href)}">${children}</a>` : children;
				},
			},
			unknownType: () => "",
		},
	});
}

export const GET: APIRoute = async ({ cache, params, request, site, url }) => {
	const series = params.series;
	if (!isWritingSeries(series)) return new Response(null, { status: 404 });

	const { collection, feed } = publications[series];
	const { entries, error, cacheHint } = await getPublishedWriting(series, { limit: 50 });
	if (error) {
		console.error(`Could not load the ${collection} feed`, error);
		return new Response("Feed temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
	}
	if (cache?.enabled) cache.set(cacheHint);

	const origin = site?.origin ?? url.origin;
	const items = entries.map(({ id, data }) => {
		const postUrl = new URL(writingEntryPath(series, id), origin);
		const link = escapeXml(postUrl.href);
		const content = data.content ?? [];
		const text = Array.from(extractPlainText(content).replace(/\s+/g, " ").trim());
		const summary = text.length > 320 ? `${text.slice(0, 320).join("").trimEnd()}…` : text.join("");
		const pubDate = data.publishedAt?.toUTCString();
		return `    <item>
      <title>${escapeXml(data.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="false">${escapeXml(data.id)}</guid>
      ${pubDate ? `<pubDate>${pubDate}</pubDate>` : ""}
      <comments>${link}#comments</comments>
      <description>${escapeXml(escapeHTML(summary))}</description>
      <content:encoded>${escapeXml(renderWriting(content, postUrl))}</content:encoded>
    </item>`;
	}).join("\n");
	const feedXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${escapeXml(feed.title)}</title>
    <link>${escapeXml(new URL(feed.landingPath, origin).href)}</link>
    <description>${escapeXml(feed.description)}</description>
    <language>en-us</language>
    <atom:link href="${escapeXml(new URL(feed.path, origin).href)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(feedXml));
	const etag = `"${Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")}"`;
	const headers = {
		"Content-Type": "application/rss+xml; charset=utf-8",
		"Cache-Control": "public, no-cache",
		ETag: etag,
	};
	const validators = request.headers.get("If-None-Match")?.split(",");
	if (validators?.some(value => ["*", etag, `W/${etag}`].includes(value.trim()))) {
		return new Response(null, { status: 304, headers });
	}
	return new Response(feedXml, { headers });
};
