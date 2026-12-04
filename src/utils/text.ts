const PARAGRAPH_BREAK = /\n\s*\n/;

/** Splits plain text into paragraphs at blank lines, dropping empty ones. */
export function toParagraphs(text: string | null | undefined): string[] {
	return (text ?? "")
		.split(PARAGRAPH_BREAK)
		.map((paragraph) => paragraph.trim())
		.filter(Boolean);
}

export function excerpt(text: string, limit: number): string {
	const clean = text.replace(/\s+/g, " ").trim();
	const letters = Array.from(clean);
	if (letters.length <= limit) return clean;
	return letters.slice(0, limit).join("").replace(/\s+\S*$/, "").trimEnd() + "…";
}
