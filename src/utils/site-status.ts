export const siteStatusPluginId = "site-status";
export const siteStatusPage = "/status";

export const siteStatuses = {
	live: "Live",
	maintenance: "Maintenance",
	construction: "Under construction",
} as const;

export type SiteStatus = keyof typeof siteStatuses;

export function isSiteStatus(value: unknown): value is SiteStatus {
	return typeof value === "string" && Object.hasOwn(siteStatuses, value);
}
