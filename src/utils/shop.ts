import {
	getEmDashCollection, getEmDashEntry, getEmDashReferences, sanitizeHref,
	type ContentEntry, type ImageValue, type PortableTextBlock,
} from "emdash";
import { getRequestContext, runWithContext } from "emdash/request-context";

export const productsCollection = "shop_products";
export const storefrontCollection = "shop_settings";
export const storefrontSlug = "featured";
export const checkoutExampleSlug = "example-woven-pouch";
export const productsAdminPath = `/_emdash/admin/content/${productsCollection}`;
export const shopEmail = "loveanddevi@gmail.com";

interface ProductData {
	id: string;
	title: string;
	photos?: { _type: string; image?: ImageValue }[];
	content?: PortableTextBlock[];
	maker?: string;
	price?: string;
	currency?: "PEN" | "USD" | "EUR";
	price_unit?: string;
	stock?: number;
	local_example?: boolean;
	checkout_url?: string;
	dimensions?: string;
	materials?: string;
	exact_piece?: boolean;
	checkout_enabled?: boolean;
	terms?: { shop_category?: { slug: string; label: string }[] };
}

export interface ShopShippingData {
	id?: string;
	shipping_origin?: string | null;
	shipping_destinations?: string | null;
	dispatch_time?: string | null;
	shipping_cost?: string | null;
	returns_policy?: string | null;
}

export type ShopProduct = ContentEntry<ProductData>;

export function productPath(slug: string) {
	return `/shop/${encodeURIComponent(slug)}`;
}

export function demoCheckoutPath(slug: string) {
	return `${productPath(slug)}/checkout-demo`;
}

export function shopShippingDetails(data?: ShopShippingData) {
	return {
		rows: [
			{ label: "Ships from", value: data?.shipping_origin?.trim() },
			{ label: "Ships to", value: data?.shipping_destinations?.trim() },
			{ label: "Dispatch", value: data?.dispatch_time?.trim() },
			{ label: "Shipping cost", value: data?.shipping_cost?.trim() },
		],
		returns: data?.returns_policy?.trim(),
	};
}

export function productPurchase({ id, data }: ShopProduct, shipping?: ShopShippingData) {
	const inStock = (data.stock ?? 0) > 0;
	const hasPrice = Boolean(productPrice(data)) && Number(data.price) > 0;
	if (data.local_example) {
		const demo = demoCheckoutPath(id);
		const buyLink = import.meta.env.DEV && inStock && hasPrice && data.checkout_url === demo ? demo : undefined;
		return { buyLink, status: "", missing: [] };
	}
	const href = sanitizeHref(data.checkout_url?.trim() ?? "");
	const url = href && URL.canParse(href) ? new URL(href) : undefined;
	const validLink = url?.protocol === "https:" && !url.username && !url.password;
	const details = shopShippingDetails(shipping);
	const missing = [
		data.checkout_enabled !== true && "Turn on Enable Buy now in the product editor.",
		!inStock && "Set the units in stock.",
		!hasPrice && "Enter a price above zero and choose the currency.",
		!validLink && "Add a valid HTTPS checkout link.",
		(!details.rows.every(row => row.value) || !details.returns) && "Publish the shipping and returns details in Storefront.",
	].filter((value): value is string => Boolean(value));
	const buyLink = missing.length === 0 ? url?.href : undefined;
	const status = !inStock ? "Sold out" : buyLink ? "In stock" : "Inquiry only";
	return { buyLink, status, missing };
}

export function getPublishedProducts() {
	const read = () => getEmDashCollection<typeof productsCollection, ProductData>(
		productsCollection, { status: "published", orderBy: { published_at: "desc" } },
	);
	const context = getRequestContext();
	return context?.editMode || context?.preview
		? runWithContext({ ...context, editMode: false, preview: undefined }, read)
		: read();
}

export function getShopProduct(slug: string) {
	const read = () => getEmDashEntry<typeof productsCollection, ProductData>(productsCollection, slug);
	const context = getRequestContext();
	return context?.editMode ? runWithContext({ ...context, editMode: false }, read) : read();
}

export function getShopShipping() {
	const read = () => getEmDashEntry<typeof storefrontCollection, ShopShippingData>(storefrontCollection, storefrontSlug);
	const context = getRequestContext();
	return context?.editMode || context?.preview
		? runWithContext({ ...context, editMode: false, preview: undefined }, read)
		: read();
}

export async function getStorefront() {
	const read = async () => {
		const settings = await getEmDashEntry(storefrontCollection, storefrontSlug, {
			references: { featured_products: { limit: 100 } },
		});
		const first = settings.entry?.references?.featured_products;
		const featuredSlugs = first?.entries.map(entry => entry.id) ?? [];
		const hints = [settings.cacheHint];
		let cursor = first?.nextCursor;
		while (cursor) {
			const next = await getEmDashReferences(storefrontCollection, storefrontSlug, "featured_products", { cursor, limit: 100 });
			if (next.error) return { ...settings, featuredSlugs, hints, error: next.error };
			featuredSlugs.push(...next.entries.map(entry => entry.id));
			if (next.cacheHint) hints.push(next.cacheHint);
			cursor = next.nextCursor;
		}
		return { ...settings, featuredSlugs, hints };
	};
	const context = getRequestContext();
	return context?.editMode ? runWithContext({ ...context, editMode: false }, read) : read();
}

export function productPhotos(product: ProductData) {
	return (product.photos ?? []).flatMap(block => block._type === "shop_photo" && block.image?.id ? [block.image] : []);
}

export function productPrice({ price, currency, price_unit, local_example }: ProductData) {
	if (price == null || !currency || !["PEN", "USD", "EUR"].includes(currency)) return "";
	const amount = Number(price);
	if (!Number.isFinite(amount) || (local_example && amount === 0)) return "";
	const formatted = new Intl.NumberFormat("en-US", {
		style: "currency", currency, currencyDisplay: currency === "USD" ? "symbol" : "code",
	}).format(amount);
	const unit = price_unit?.trim();
	return unit ? `${formatted} · ${unit}` : formatted;
}
