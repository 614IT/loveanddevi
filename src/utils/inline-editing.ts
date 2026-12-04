import { hasPermission } from "@emdash-cms/auth";
import type { APIContext } from "astro";

const editParam = "edit";

export function inlineEditHref(url: URL) {
	const request = new URL(url);
	request.searchParams.set(editParam, "1");
	return request.pathname + request.search;
}

export function startInlineEditing(context: APIContext, anchor: string) {
	const { url, locals, cookies, cache, redirect } = context;
	if (url.searchParams.get(editParam) !== "1") return;

	const target = new URL(url);
	target.searchParams.delete(editParam);
	if (hasPermission(locals.user, "content:edit_any")) {
		// EmDash's toolbar reads this preference and clears it on exit.
		cookies.set("emdash-edit-mode", "true", { path: "/", sameSite: "lax", secure: url.protocol === "https:" });
		target.hash = anchor;
	}

	cache?.set(false);
	const response = redirect(target.pathname + target.search + target.hash, 303);
	response.headers.set("Cache-Control", "private, no-store");
	return response;
}
