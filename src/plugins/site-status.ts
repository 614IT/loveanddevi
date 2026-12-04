import { Permissions } from "@emdash-cms/auth";
import type { Block, BlockResponse } from "@emdash-cms/blocks";
import { definePlugin } from "emdash";
import { isRecord } from "emdash/plugin-utils";
import { isSiteStatus, siteStatuses, siteStatusPage, siteStatusPluginId, type SiteStatus } from "../utils/site-status";

const saveAction = "save_status";

function statusForm(status: SiteStatus, feedback?: Block): BlockResponse {
	return {
		blocks: [
			{ type: "header", text: "Site Status" },
			{
				type: "banner",
				variant: status === "live" ? "default" : "alert",
				title: status === "live"
					? "The public site is live."
					: `${siteStatuses[status]} is active.`,
				description: status === "live"
					? "Choose a temporary mode to pause public access."
					: "Visitors see a temporary page. Signed-in editors can keep working.",
			},
			{
				type: "form",
				block_id: `site_status_${status}`,
				fields: [
					{
						type: "select",
						action_id: "mode",
						label: "Public site status",
						options: Object.entries(siteStatuses).map(([value, label]) => ({ value, label })),
						initial_value: status,
					},
				],
				submit: { action_id: saveAction, label: "Apply status" },
			},
			...(feedback ? [feedback] : []),
		],
	};
}

export function createPlugin() {
	return definePlugin({
		id: siteStatusPluginId,
		displayName: "Site Status",
		version: "1.0.0",
		description: "Pause the public site for maintenance or construction.",
		admin: {
			pages: [{ path: siteStatusPage, label: "Site Status", icon: "settings" }],
		},
		routes: {
			current: {
				methods: ["GET"],
				permission: "content:read",
				handler: async ({ settings, user }) => {
					const saved = await settings.get("mode");
					return {
						mode: isSiteStatus(saved) ? saved : "live",
						canManage: !!user && user.role >= Permissions["plugins:manage"],
					};
				},
			},
			admin: {
				permission: "plugins:manage",
				handler: async ({ input, request, settings }) => {
					const saved = await settings.get("mode");
					const current = isSiteStatus(saved) ? saved : "live";
					if (request.method !== "POST" || !isRecord(input) || input.page !== siteStatusPage) {
						return statusForm(current);
					}
					if (input.type !== "form_submit" || input.action_id !== saveAction) {
						return statusForm(current);
					}
					const mode = isRecord(input.values) ? input.values.mode : undefined;
					if (!isSiteStatus(mode)) {
						return statusForm(current, { type: "banner", variant: "error", title: "Choose a site status." });
					}
					await settings.set("mode", mode);
					return statusForm(mode, { type: "context", text: "Site status updated." });
				},
			},
		},
	});
}
