import { extractPlainText } from "emdash";
import type { ShopProduct } from "./shop";

export const shopAvailability = [
	{ value: "in-stock", label: "In stock" },
	{ value: "inquiry", label: "Inquiry only" },
	{ value: "sold-out", label: "Sold out" },
] as const;

function searchWords(value: string): string[] {
	return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function readShopFilters(params: URLSearchParams) {
	const query = (params.get("q") ?? "").trim().slice(0, 120);
	const category = (params.get("category") ?? "").slice(0, 160);
	const availability = shopAvailability.find(option => option.value === params.get("availability"));
	return { query, terms: searchWords(query), category, availability };
}

export type ShopFilters = ReturnType<typeof readShopFilters>;

export function hasShopFilters({ query, category, availability }: ShopFilters) {
	return Boolean(query || category || availability);
}

export function matchesShopFilters({ data }: ShopProduct, filters: ShopFilters, status?: string) {
	const categories = data.terms?.shop_category ?? [];
	if (filters.category && !categories.some(term => term.slug === filters.category)) return false;
	if (filters.availability && status !== filters.availability.label) return false;
	if (!filters.terms.length) return !filters.query;

	const text = [
		data.title, data.maker, data.materials, data.dimensions, data.price_unit,
		...categories.map(term => term.label), extractPlainText(data.content),
	].join(" ");
	const searchable = searchWords(text).join(" ");
	return filters.terms.every(word => searchable.includes(word));
}
