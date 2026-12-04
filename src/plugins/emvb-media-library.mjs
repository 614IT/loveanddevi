import { fileURLToPath } from "node:url";

const settingsPath = "/node_modules/@perkyzz/emvb/src/admin/editor/panels/settings/";
const libraryComponent = fileURLToPath(new URL("./EmvbMediaLibrary.tsx", import.meta.url));
const libraryMarkup = /^([ ]*)\{busy && [\s\S]*?^[ ]*<ul className="emvb-media-grid">([\s\S]*?)^[ ]*<\/ul>/m;

export default function emvbMediaLibrary() {
	return {
		name: "loveanddevi:emvb-media-library",
		enforce: "pre",
		transform(source, id) {
			const file = id.split("?")[0].replaceAll("\\", "/");
			const imagePicker = file.endsWith(settingsPath + "MediaPicker.tsx");
			const backgroundPicker = file.endsWith(settingsPath + "BackgroundControls.tsx");
			if (!imagePicker && !backgroundPicker) return;

			// EmVB ships its picker as source. Swap its list loader while retaining
			// the original dialog, image cards, selection and image-edit callbacks.
			let code = source;
			const replace = (pattern, replacement) => {
				const changed = code.replace(pattern, replacement);
				if (changed === code) {
					throw new Error("EmVB’s media picker changed. Review the media library integration in " + file);
				}
				code = changed;
			};

			replace(/^  const \[items, setItems\] = React\.useState<MediaLibraryItem\[\]>\(\[\]\);\n/m, "");
			replace(/^  const loadLibrary = React\.useCallback\(async \(\) => \{[\s\S]*?^  \}, \[fetcher, setBusy\]\);\n\n/m, "");
			replace(/^ +\/\/ W-906:[^\n]*\n(?: +\/\/ last result[^\n]*\n)?/m, "");
			replace(/^ +void loadLibrary\(\);\n/m, "");

			if (imagePicker) {
				replace("  listImages,\n", "");
				replace("Badge, Banner, Button", "Badge, Button");
				replace(", WarningCircleIcon", "");
				replace(/^  const \[libraryError, setLibraryError\].*\n/m, "");
				replace(/^  const libraryCloseRef = .*\n/m, "");
				replace(/^ +ref=\{libraryCloseRef\}\n/m, "");
			} else {
				replace("{ listImages, uploadImage,", "{ uploadImage,");
				replace("{open && (", "{open && fetcher && (");
			}

			replace(libraryMarkup, (_, indent, cards) => [
				indent + "<EmvbMediaLibrary<MediaLibraryItem> fetcher={fetcher}>",
				indent + "  {(items) => (",
				indent + '    <ul className="emvb-media-grid">' + cards + indent + "    </ul>",
				indent + "  )}",
				indent + "</EmvbMediaLibrary>",
			].join("\n"));

			return {
				code: "import { EmvbMediaLibrary } from " + JSON.stringify(libraryComponent) + ";\n" + code,
				map: null,
			};
		},
	};
}
