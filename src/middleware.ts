import { hasPermission } from "@emdash-cms/auth";
import { defineMiddleware } from "astro:middleware";
import { getPluginSetting } from "emdash";
import noticeTemplate from "./components/SiteStatusNotice.html?raw";
import { siteStatuses, siteStatusPluginId } from "./utils/site-status";

const assetAndAdminPaths = ["/_emdash", "/_astro", "/_image", "/files", "/images", "/styles"];

export const onRequest = defineMiddleware(async ({ cache, isPrerendered, locals, request, url }, next) => {
	const path = url.pathname;
	if (isPrerendered || path === "/favicon.ico"
		|| assetAndAdminPaths.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
		return next();
	}

	const mode = await getPluginSetting(siteStatusPluginId, "mode");
	if (mode !== "maintenance" && mode !== "construction") return next();

	if (cache?.enabled) cache.set(false);
	if (hasPermission(locals.user, "content:edit_any")) {
		const response = await next();
		response.headers.set("Cache-Control", "private, no-store");
		return response;
	}

	const body = request.method === "HEAD" ? null : noticeTemplate
		.replace("{{title}}", siteStatuses[mode]);
	return new Response(body, {
		status: 503,
		headers: {
			"Content-Type": "text/html; charset=utf-8",
			"Cache-Control": "no-store",
			"Retry-After": "900",
		},
	});
});
