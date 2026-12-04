export const publications = {
	poems: {
		collection: "poems",
		banner: {
			title: "Poems", file: "/images/poems-banner.jpg", width: 2000, height: 1500,
			sources: "/images/optimized/poems-banner-800.webp 800w, /images/optimized/poems-banner-1440.webp 1440w",
		},
		bio: "I write the thoughts that pass through my mind in effort to help me journey on this ride.",
		indexLabel: "All poems",
		feed: {
			title: "Love and Devi - Poems",
			description: "Poems by Natasha Devi",
			path: "/poems/rss.xml",
			landingPath: "/poems",
		},
	},
	"blog-entries": {
		collection: "blog_entries",
		banner: {
			title: "Journeying", file: "/images/journeying-banner.jpg", width: 960, height: 720,
			sources: "/images/optimized/journeying-banner-800.webp 800w, /images/optimized/journeying-banner-960.webp 960w",
		},
		bio: "Sharing this journey with hopes of deeper understanding and to help aid you in your own inner travels.",
		indexLabel: "All blog entries",
		feed: {
			title: "Love and Devi - Journeying",
			description: "Blog entries by Natasha Devi",
			path: "/blog-entries/rss.xml",
			landingPath: "/blog-entries",
		},
	},
} as const;

export type WritingSeries = keyof typeof publications;

export function isWritingSeries(value: string | undefined): value is WritingSeries {
	return value === "poems" || value === "blog-entries";
}

export function writingEntryPath(series: WritingSeries, slug: string): string {
	return `/${series}/${encodeURIComponent(slug)}`;
}

export const writingDate = new Intl.DateTimeFormat("en-US", {
	year: "numeric", month: "numeric", day: "numeric", timeZone: "UTC",
});

export const writingMonth = new Intl.DateTimeFormat("en-US", {
	month: "long", year: "numeric", timeZone: "UTC",
});

export function monthSlug(date: Date): string {
	return `${String(date.getUTCMonth() + 1).padStart(2, "0")}-${date.getUTCFullYear()}`;
}
