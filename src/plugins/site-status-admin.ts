import { apiFetch, parseApiResponse } from "emdash/plugin-utils";
import { isSiteStatus, siteStatuses, siteStatusPage, siteStatusPluginId } from "../utils/site-status";
import "./site-status-admin.css";

const apiBase = `/_emdash/api/plugins/${siteStatusPluginId}`;
const settingsUrl = `/_emdash/admin/plugins/${siteStatusPluginId}${siteStatusPage}`;

function installHeaderBadge(root: HTMLElement) {
	const badge = document.createElement("a");
	badge.className = "ld-admin-site-status";
	badge.hidden = true;
	const label = document.createElement("span");
	label.setAttribute("role", "status");
	badge.appendChild(label);
	let requestNumber = 0;

	async function refreshStatus() {
		if (!badge.isConnected) return;
		const request = ++requestNumber;
		try {
			const response = await apiFetch(`${apiBase}/current`, { cache: "no-store" });
			const { mode, canManage } = await parseApiResponse<{ mode: unknown; canManage: boolean }>(response);
			if (request !== requestNumber) return;
			if (!isSiteStatus(mode)) throw new Error("Invalid site status");

			const status = siteStatuses[mode];
			badge.dataset.mode = mode;
			badge.title = `Public site status · ${status}`;
			if (canManage) badge.href = settingsUrl;
			else badge.removeAttribute("href");
			if (label.textContent !== status) label.textContent = status;
			badge.hidden = false;
		} catch {
			if (request === requestNumber) badge.hidden = true;
		}
	}

	function mountBadge() {
		if (badge.isConnected) return;
		// EmDash renders its sticky header after the admin app mounts.
		const viewSite = root.querySelector('header.sticky a[href="/"][target="_blank"]');
		if (viewSite) {
			viewSite.insertAdjacentElement("beforebegin", badge);
			void refreshStatus();
		}
	}

	new MutationObserver(mountBadge).observe(root, { childList: true, subtree: true });
	mountBadge();
	window.addEventListener("focus", refreshStatus);

	// The Site Status form uses EmDash's renderer. Refresh when its request finishes.
	if (typeof PerformanceObserver !== "undefined" && PerformanceObserver.supportedEntryTypes?.includes("resource")) {
		const formUrl = new URL(`${apiBase}/admin`, window.location.origin).href;
		new PerformanceObserver((list) => {
			if (list.getEntries().some((entry) => entry.name === formUrl)) {
				void refreshStatus();
			}
		}).observe({ type: "resource" });
	}
}

const adminRoot = typeof document === "undefined" ? null : document.getElementById("admin-root");
if (adminRoot) installHeaderBadge(adminRoot);
