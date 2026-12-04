const descriptions: Record<string, string> = {
	home: "Love and Devi brings together Natasha Devi’s poems, stories from her travels, and retreats in the Peruvian Amazon.",
	contact: "Contact Love and Devi by email, phone, or WhatsApp for retreat inquiries and general questions.",
	retreats: "Explore Love and Devi’s personalized and group retreats in the Peruvian Amazon. Find the lodge, guest stories, and booking information.",
	"prices-and-bookings": "Find Love and Devi’s published retreat rates and inclusions, and ask about dates and availability.",
	"the-lodge": "A look at the Amazon lodge where Love and Devi hosts retreats.",
	"past-retreats": "Posters and photos from past Love and Devi retreats in the Peruvian Amazon.",
	"retreat-testimonials": "Guest accounts of their time on retreat with Love and Devi.",
	"constructed-thoughts": "Poems and reflections by Natasha Devi.",
	"journey-into-self": "Journeying collects Natasha Devi’s stories and reflections from her travels.",
	"once-upon-a-time": "Meet Natasha Devi and read about the person behind Love and Devi.",
	positivity: "Reflections on positivity and daily life from Love and Devi.",
	"earth-medicines": "Natasha Devi’s writing about plants and traditional practices.",
	"peace-love-and-kambo": "Natasha Devi shares her experiences and writing about Kambo.",
	"kambo-practitioners": "The Love and Devi directory of Kambo practitioners.",
	"kambo-testimonials": "Personal accounts shared with Love and Devi.",
};

const shareImages: Record<string, string> = {
	retreats: "/images/optimized/retreats-share.jpg",
	"prices-and-bookings": "/images/optimized/bookings-share.jpg",
	"constructed-thoughts": "/images/poems-banner.jpg",
	"journey-into-self": "/images/journeying-banner.jpg",
};

export function visualSeoDefaults(slug: string, origin: string) {
	return {
		defaultTitle: slug === "home" ? "Love and Devi" : undefined,
		defaultDescription: descriptions[slug],
		defaultOgImage: new URL(shareImages[slug] ?? "/images/optimized/home-share.jpg", origin).href,
	};
}
