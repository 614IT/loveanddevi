import { getRequestContext, runWithContext } from "emdash/request-context";
import { resolveEmVBPage } from "@perkyzz/emvb/astro";

export function resolveVisualPage(...args: Parameters<typeof resolveEmVBPage>) {
	const context = getRequestContext();
	if (!context?.editMode) return resolveEmVBPage(...args);

	// The inline edit cookie belongs to native CMS pages. Keep signed previews for visual pages.
	return runWithContext({ ...context, editMode: false }, () => resolveEmVBPage(...args));
}
