import { getEmDashCollection, type CollectionFilter } from "emdash";
import { getRequestContext, runWithContext } from "emdash/request-context";
import { monthSlug, publications, writingMonth, type WritingSeries } from "./writing";

export function getPublishedWriting(series: WritingSeries, filter: Pick<CollectionFilter, "limit" | "where"> = {}) {
	const read = () => getEmDashCollection(publications[series].collection, {
		...filter, status: "published", orderBy: { published_at: "desc" },
	});
	// The public archives and feeds always use the live revisions.
	const context = getRequestContext();
	return context?.editMode || context?.preview
		? runWithContext({ ...context, editMode: false, preview: undefined }, read)
		: read();
}

export type PublishedWriting = Awaited<ReturnType<typeof getPublishedWriting>>["entries"];

export function writingFacets(entries: PublishedWriting) {
	const months = new Map<string, string>();
	const categories = new Map<string, string>();
	for (const { data } of entries) {
		if (data.publishedAt) months.set(monthSlug(data.publishedAt), writingMonth.format(data.publishedAt));
		for (const term of data.terms?.category ?? []) categories.set(term.slug, term.label);
	}
	return { months: [...months], categories: [...categories].sort((a, b) => a[1].localeCompare(b[1])) };
}
