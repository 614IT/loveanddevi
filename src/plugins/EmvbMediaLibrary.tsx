import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { parseApiResponse } from "emdash/plugin-utils";
import "./emvb-media-library.css";

type Fetcher = (path: string, init?: RequestInit) => Promise<Response>;
type Folder = { id: string; name: string };
type Image = { id: string; status?: string };
type Page<T> = { items: T[]; nextCursor?: string | null };

const mediaPath = "/_emdash/api/media";

async function readPage<T>(fetcher: Fetcher, path: string, params: URLSearchParams, signal: AbortSignal) {
	return parseApiResponse<Page<T>>(await fetcher(`${path}?${params}`, { signal }));
}

async function listFolders(fetcher: Fetcher, signal: AbortSignal) {
	const folders: Folder[] = [];
	let cursor: string | null | undefined;
	do {
		const params = new URLSearchParams({ limit: "100" });
		if (cursor) params.set("cursor", cursor);
		const page = await readPage<Folder>(fetcher, `${mediaPath}/folders`, params, signal);
		folders.push(...page.items);
		cursor = page.nextCursor;
	} while (cursor && !signal.aborted);
	return folders;
}

export function EmvbMediaLibrary<T extends Image>({
	fetcher, children,
}: {
	fetcher: Fetcher;
	children: (items: T[]) => ReactNode;
}) {
	const [filename, setFilename] = useState("");
	const [folderId, setFolderId] = useState("");
	const [folders, setFolders] = useState<Folder[]>([]);
	const [folderError, setFolderError] = useState(false);
	const [folderAttempt, setFolderAttempt] = useState(0);
	const folderControl = useId();
	const searchControl = useId();
	const folderInput = useRef<HTMLSelectElement>(null);
	const searchInput = useRef<HTMLInputElement>(null);
	const search = filename.trim();

	useEffect(() => {
		const request = new AbortController();
		setFolderError(false);
		void listFolders(fetcher, request.signal).then(
			(items) => {
				if (!request.signal.aborted) setFolders(items);
			},
			() => {
				if (!request.signal.aborted) setFolderError(true);
			},
		);
		return () => request.abort();
	}, [fetcher, folderAttempt]);

	return (
		<div className="ld-emvb-library">
			<div className="ld-emvb-library-filters">
				<div>
					<label className="emvb-field-label" htmlFor={folderControl}>Folder</label>
					<select id={folderControl} ref={folderInput} value={folderId}
						onChange={(event) => setFolderId(event.currentTarget.value)}>
						<option value="">All folders</option>
						<option value="unfiled">Unfiled</option>
						{folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
					</select>
				</div>
				<div>
					<label className="emvb-field-label" htmlFor={searchControl}>Search by filename</label>
					<input id={searchControl} ref={searchInput} type="search" value={filename} maxLength={200}
						onChange={(event) => setFilename(event.currentTarget.value)} />
				</div>
			</div>
			{folderError && (
				<div className="ld-emvb-library-message">
					<p className="emvb-helper" role="alert">Couldn’t load folders.</p>
					<button type="button" onClick={() => {
						folderInput.current?.focus();
						setFolderAttempt((attempt) => attempt + 1);
					}}>
						Retry folders
					</button>
				</div>
			)}
			<ImageResults<T> key={JSON.stringify([folderId, search])}
				fetcher={fetcher} folderId={folderId} search={search}
				focusSearch={() => searchInput.current?.focus()}>
				{children}
			</ImageResults>
		</div>
	);
}

type Results<T> = {
	items: T[];
	nextCursor?: string | null;
	loading: boolean;
	error: boolean;
};

function ImageResults<T extends Image>({
	fetcher, folderId, search, focusSearch, children,
}: {
	fetcher: Fetcher;
	folderId: string;
	search: string;
	focusSearch: () => void;
	children: (items: T[]) => ReactNode;
}) {
	const [results, setResults] = useState<Results<T>>({ items: [], loading: true, error: false });
	const active = useRef<AbortController | null>(null);

	const load = useCallback(async (cursor?: string | null) => {
		active.current?.abort();
		const request = new AbortController();
		active.current = request;
		setResults((current) => ({ ...current, loading: true, error: false }));
		const params = new URLSearchParams({ mimeType: "image/", limit: "40" });
		if (folderId) params.set("folderId", folderId);
		if (search) params.set("q", search);
		if (cursor) params.set("cursor", cursor);

		try {
			const page = await readPage<T>(fetcher, mediaPath, params, request.signal);
			if (request.signal.aborted) return;
			const ready = page.items.filter((item) => !item.status || item.status === "ready");
			setResults((current) => ({
				items: cursor ? [...current.items, ...ready] : ready,
				nextCursor: page.nextCursor,
				loading: false,
				error: false,
			}));
		} catch {
			if (!request.signal.aborted) {
				setResults((current) => ({ ...current, loading: false, error: true }));
			}
		}
	}, [fetcher, folderId, search]);

	useEffect(() => {
		const timer = window.setTimeout(() => void load(), search ? 220 : 0);
		return () => {
			window.clearTimeout(timer);
			active.current?.abort();
		};
	}, [load, search]);

	return (
		<>
			{results.items.length > 0 && children(results.items)}
			{results.loading && <p className="emvb-helper" role="status">Loading images…</p>}
			{results.error && (
				<div className="ld-emvb-library-message">
					<p className="emvb-helper" role="alert">Couldn’t load images.</p>
					<button type="button" onClick={() => {
						focusSearch();
						void load(results.nextCursor);
					}}>
						Retry images
					</button>
				</div>
			)}
			{!results.loading && !results.error && !results.nextCursor && results.items.length === 0 && (
				<p className="emvb-helper" role="status">
					{search ? "No images match this filename." : folderId ? "No images in this folder." : "No images in the library."}
				</p>
			)}
			{!results.error && results.nextCursor && (
				<button className="ld-emvb-library-more" type="button" disabled={results.loading}
					onClick={() => void load(results.nextCursor)}>
					Load more images
				</button>
			)}
		</>
	);
}
