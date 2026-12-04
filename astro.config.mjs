import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import { d1, r2 } from "@emdash-cms/cloudflare";
import icon from "astro-iconset";
import { defineConfig, fontProviders } from "astro/config";
import emdash from "emdash/astro";
import { emvb } from "@perkyzz/emvb";
import { Features } from "lightningcss";
import emvbMediaLibrary from "./src/plugins/emvb-media-library.mjs";

export default defineConfig({
	output: "server",
	adapter: cloudflare(),
	redirects: {
		"/5/feed": { destination: "/poems/rss.xml", status: 301 },
		"/8/feed": { destination: "/blog-entries/rss.xml", status: 301 },
		"/poems.html": { destination: "/poems", status: 301 },
		"/blog-entries.html": { destination: "/blog-entries", status: 301 },
		"/blog-entries/category/all/2": { destination: "/blog-entries", status: 301 },
		"/blog-entries/category/all/2.html": { destination: "/blog-entries", status: 301 },
		"/pricing": { destination: "/prices-and-bookings", status: 301 },
	},
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	vite: {
		plugins: [emvbMediaLibrary()],
		resolve: {
			// The admin, visual builder and Astro renderer share one React instance.
			dedupe: ["react", "react-dom"],
		},
		optimizeDeps: {
			exclude: ["@perkyzz/emvb/admin"],
			// Bundle the icon entry points and the stores used during admin startup.
			include: [
				"@phosphor-icons/react",
				"@phosphor-icons/react/ssr",
				"use-sync-external-store/shim",
				"use-sync-external-store/shim/with-selector",
			],
		},
		css: {
			// Keep light-dark() native so the footer theme switcher works in
			// production. For older browsers, Lightning CSS otherwise rewrites
			// it into variables that follow only prefers-color-scheme, which the
			// :root.light / :root.dark color-scheme rules in Base.astro can't
			// reach. Browsers without light-dark() get the light fallback in
			// tokens.css.
			lightningcss: { exclude: Features.LightDark },
		},
		ssr: {
			optimizeDeps: {
				// Keep Vite from rebuilding the worker's dependencies during the first page render.
				include: [
					"astro-iconset/components",
					"@perkyzz/emvb",
					"@perkyzz/emvb/astro",
					"@perkyzz/emvb/astro/forms",
					"@perkyzz/emvb/astro/menu",
					"@perkyzz/emvb/astro/tabs",
				],
			},
		},
	},
	integrations: [
		{
			name: "loveanddevi:vite-cache",
			hooks: {
				"astro:config:setup": ({ command, updateConfig }) => {
					if (command !== "dev") {
						// Astro check starts its own Vite server. Keep its dependency
						// bundles and build bundles away from the running editor.
						updateConfig({ vite: { cacheDir: "node_modules/.cache/loveanddevi-vite-validation" } });
					}
				},
			},
		},
		react(),
		icon({
			// Only ship the Phosphor icons actually referenced in templates,
			// not the full @iconify-json/ph set (which adds megabytes to the
			// deployed worker bundle).
			include: {
				ph: [
					"arrow-right",
					"bell-simple",
					"buildings",
					"chart-bar",
					"chat-circle",
					"check",
					"check-circle",
					"clock",
					"cloud",
					"code",
					"currency-dollar",
					"envelope",
					"file-text",
					"gauge",
					"globe",
					"heart",
					"leaf",
					"lifebuoy",
					"lightning",
					"list",
					"lock",
					"map-pin",
					"pause",
					"phone",
					"play",
					"plug",
					"plus",
					"shield-check",
					"sparkle",
					"star",
					"sun",
					"thermometer-simple",
					"trend-up",
					"users-three",
					"x",
				],
			},
		}),
		emdash({
			database: d1({ binding: "DB", session: "auto", coalesce: true }),
			storage: r2({ binding: "MEDIA" }),
			plugins: [
				emvb({ canvasStyles: ["/styles/love-and-devi.css"] }),
				{
					id: "site-status",
					version: "1.0.0",
					entrypoint: new URL("./src/plugins/site-status.ts", import.meta.url).pathname,
					adminEntry: new URL("./src/plugins/site-status-admin.ts", import.meta.url).pathname,
				},
			],
		}),
	],
	fonts: [
		{
			provider: fontProviders.google(),
			name: "Inter",
			cssVariable: "--font-body",
			weights: [400, 500, 600, 700],
			fallbacks: ["sans-serif"],
		},
		{
			provider: fontProviders.google(),
			name: "Instrument Serif",
			cssVariable: "--font-display",
			weights: [400],
			styles: ["normal", "italic"],
			fallbacks: ["serif"],
		},
	],
	devToolbar: { enabled: false },
});
