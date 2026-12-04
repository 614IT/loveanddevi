#!/usr/bin/env python3
"""Import the saved Weebly writing and comments into the local EmDash demo."""

import argparse
from collections import Counter
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from urllib.parse import quote, urlsplit
from xml.etree import ElementTree

from bs4 import BeautifulSoup

from local_emdash import LocalEmDash


ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / "legacy-tina/public"
SERIES = {
    "poems": ("poems", "Poems", "Poem"),
    "blog-entries": ("blog_entries", "Blog entries", "Blog entry"),
}
FIELDS = (
    {"slug": "title", "label": "Title", "type": "string", "required": True, "searchable": True},
    {"slug": "content", "label": "Writing", "type": "portableText", "searchable": True},
)
COMMENT_SETTINGS = {
    "commentsEnabled": True,
    "commentsModeration": "all",
    "commentsClosedAfterDays": 0,
    "commentsAutoApproveUsers": False,
}
# Longer paragraphs in the export contain scene changes without a line break.
BLOG_PARAGRAPH_STARTS = {
    "2nd-aya-and-jungle-excursion": (
        "LB got up, walking around the moloka",
        "I walked outside to see the stars",
        "Then I saw a few people walking, all in white",
        "I immediately went back inside the moloka",
    ),
    "first-ceremony-with-aya": (
        "After 10 minutes or so, one of the girls",
        "I could feel the medicine inside me, I ran to my bucket",
    ),
    "kambo-and-i-the-beginning-of-something-beautiful-lt3": (
        "He applied this to each of the dots",
        "Then I was in a dream..",
        "I opened my eyes, most of the girls",
        "One of the girls in my group began telling me",
        "As I sat there, i was amazed",
        "I made my way back to the mat and put my bucket",
    ),
}


def visible_text(element):
    for br in element.find_all("br"):
        br.replace_with("\u2028")
    text = element.get_text().replace("\u200b", "")
    return "\n".join(" ".join(line.split()) for line in text.split("\u2028")).strip()


def archive_timestamp(value, pattern):
    # The archive has local display times and no offset. Keep the displayed clock time.
    return datetime.strptime(value, pattern).replace(tzinfo=timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def portable_text(body):
    blocks = []
    for element in body.select(".paragraph, img, hr"):
        key = f"weebly-{len(blocks) + 1}"
        if element.name == "img":
            name = Path(urlsplit(element["src"]).path).name
            if not (ROOT / "public/images" / name).is_file():
                raise ValueError(f"Missing archived image {name}")
            url = f"/images/{quote(name)}"
            blocks.append({
                "_type": "image", "_key": key, "asset": {"_ref": url, "url": url},
                "alt": element.get("alt", ""),
            })
        elif element.name == "hr":
            blocks.append({"_type": "break", "_key": key, "style": "line"})
        elif text := visible_text(element):
            blocks.append({
                "_type": "block", "_key": key, "style": "normal", "markDefs": [],
                "children": [{"_type": "span", "_key": f"{key}-text", "text": text, "marks": []}],
            })
    return blocks


def blog_paragraphs(slug, text):
    if slug == "gayatri-mantra-and-its-translation":
        first, _, second = text.partition('\n<3\n')
        return [first + '\n<3', second] if second else [text]
    if slug == "september-26th-2018":
        return [text]

    for start in BLOG_PARAGRAPH_STARTS.get(slug, ()):
        text = text.replace(f" {start}", f"\n{start}", 1)
    return [line for line in text.split("\n") if line]


def structure_blog_blocks(slug, blocks):
    """Turn Weebly's line-separated prose into editable paragraphs."""
    structured = []
    for block in blocks:
        if block["_type"] != "block":
            structured.append(block)
            continue

        span = block["children"][0]
        for index, text in enumerate(blog_paragraphs(slug, span["text"]), start=1):
            key = block["_key"] if index == 1 else f"{block['_key']}-p{index}"
            structured.append({
                **block, "_key": key,
                "children": [{**span, "_key": f"{key}-text", "text": text}],
            })
    return structured


def read_archive():
    entries = []
    known_ids = set()
    for series in SERIES:
        for source in sorted((ARCHIVE / series).glob("*.html")):
            page = BeautifulSoup(source.read_text(encoding="utf-8"), "html.parser")
            post = page.select_one(".blog-post")
            count_label = post.select_one(".blog-comments a").get_text(strip=True)
            match = re.search(r"\d+", count_label)
            count = int(match[0]) if match else 0
            comments = []
            ancestors = []
            for item in page.select("#commentArea .blogCommentWrap"):
                comment_id = item.parent["id"]
                level_class = next(name for name in item["class"] if name.startswith("blogCommentLevel"))
                level = int(level_class.removeprefix("blogCommentLevel"))
                if not re.fullmatch(r"[0-9]+", comment_id) or comment_id in known_ids or level > len(ancestors):
                    raise ValueError(f"Invalid archived thread in {source.name} at {comment_id}")
                ancestors = ancestors[:level]
                name = item.select_one(".blogCommentAuthor .name")
                date = item.select_one(".blogCommentDate").get_text(" ", strip=True)
                url = name.get("href")
                comments.append({
                    "id": comment_id,
                    "parent": ancestors[-1] if ancestors else None,
                    "name": name.get_text(" ", strip=True),
                    "url": url if url and urlsplit(url).scheme in ("http", "https") else None,
                    "body": visible_text(item.select_one(".blogCommentText")),
                    "date": archive_timestamp(date, "%m/%d/%Y %I:%M:%S %p"),
                    "original_date": date,
                })
                ancestors.append(comment_id)
                known_ids.add(comment_id)
            if len(comments) != count:
                raise ValueError(f"{source.name} lists {count} comments but contains {len(comments)}")
            entries.append({
                "series": series,
                "slug": source.stem,
                "published_at": archive_timestamp(post.select_one(".date-text").get_text(strip=True), "%m/%d/%Y"),
                "data": {
                    "title": post.select_one(".blog-title-link").get_text(" ", strip=True),
                    "content": portable_text(post.select_one(".blog-content")),
                },
                "comments": comments,
            })
    return entries


def read_blog_categories(slugs):
    labels = {}
    assignments = {slug: set() for slug in slugs}
    for source in sorted((ARCHIVE / "blog-entries/category").glob("*.html")):
        category = source.stem
        if category == "all":
            continue
        page = BeautifulSoup(source.read_text(encoding="utf-8"), "html.parser")
        label = page.title.get_text(strip=True).removeprefix("Category: ").removesuffix(" - LOVE AND DEVI")
        labels[category] = label
        for link in page.select("a.blog-title-link[href]"):
            slug = Path(urlsplit(link["href"]).path).stem
            if slug in assignments:
                assignments[slug].add(category)

    for item in ElementTree.parse(ARCHIVE / "8/feed").findall("./channel/item"):
        slug = Path(urlsplit(item.findtext("link", default="")).path).stem
        if slug not in assignments:
            continue
        for category in item.findall("category"):
            label = (category.text or "").strip()
            key = re.sub(r"[^a-z0-9]+", "-", label.lower()).strip("-")
            if key and key not in {"uncategorized", "all"}:
                labels.setdefault(key, label)
                assignments[slug].add(key)
    return labels, assignments


def import_blog_categories(client, entry_ids):
    labels, assignments = read_blog_categories(entry_ids)
    taxonomy_path = "/taxonomies/category"
    response = client.request(taxonomy_path, missing_ok=True)
    if response is None:
        client.request("/taxonomies", "POST", {
            "name": "category", "label": "Categories", "labelSingular": "Category",
            "collections": ["blog_entries"],
        })
    else:
        collections = response["taxonomy"]["collections"] or []
        if "blog_entries" not in collections:
            client.request(taxonomy_path, "PUT", {"collections": [*collections, "blog_entries"]})

    term_path = f"{taxonomy_path}/terms"
    terms = {term["slug"]: term["id"] for term in client.request(term_path)["terms"]}
    for slug, label in labels.items():
        if slug not in terms:
            terms[slug] = client.request(term_path, "POST", {"slug": slug, "label": label})["term"]["id"]

    linked = 0
    for slug, categories in assignments.items():
        if not categories:
            continue
        endpoint = f"/content/blog_entries/{entry_ids[slug]}/terms/category"
        current = client.request(endpoint)
        expected = {term["id"] for term in current["terms"]}
        expected.update(assignment["translations"][0]["id"] for assignment in current["unresolved"] if assignment["translations"])
        merged = expected | {terms[category] for category in categories}
        if merged != expected:
            client.request(endpoint, "POST", {"expected": sorted(expected), "termIds": sorted(merged)})
        linked += len(categories)
    print(f"Verified {linked} archived category assignments.")


class WritingImport(LocalEmDash):
    def ensure_collection(self, series):
        slug, label, singular = SERIES[series]
        path = f"/schema/collections/{slug}"
        info = self.request(f"{path}?includeFields=true", missing_ok=True)
        if info is None:
            self.request("/schema/collections", "POST", {
                "slug": slug, "label": label, "labelSingular": singular,
                "urlPattern": f"/{series}/{{slug}}",
                "supports": ["drafts", "revisions", "preview", "search", "seo"],
            })
            info = self.request(f"{path}?includeFields=true")
        fields = {field["slug"]: field["type"] for field in info["item"]["fields"]}
        for order, field in enumerate(FIELDS):
            existing_type = fields.get(field["slug"])
            if existing_type is None:
                self.request(f"{path}/fields", "POST", {**field, "sortOrder": order})
            elif existing_type != field["type"]:
                raise ValueError(f"{slug}.{field['slug']} has unexpected type {existing_type}")
        if not info["item"]["commentsEnabled"]:
            self.request(path, "PUT", COMMENT_SETTINGS)

    def ensure_search(self):
        indexed = self.request("/search/stats")["collections"]
        for collection, _, _ in SERIES.values():
            if collection not in indexed:
                result = self.request("/search/enable", "POST", {"collection": collection, "enabled": True})
                print(f"Indexed {result['indexed']} entries for {collection} search.")


def sql_value(value):
    return "NULL" if value is None else "'" + value.replace("'", "''") + "'"


def comment_insert(comment, collection, item_id):
    source = json.dumps({
        "source": "weebly", "originalTimestamp": comment["original_date"], "authorUrl": comment["url"],
    })
    fields = [
        comment["id"], collection, item_id, comment["parent"], comment["name"], "",
        comment["body"], "approved", source, comment["date"], comment["date"],
    ]
    values = ", ".join(map(sql_value, fields))
    return (
        "INSERT INTO _emdash_comments (id, collection, content_id, parent_id, author_name, author_email, "
        "body, status, moderation_metadata, created_at, updated_at) "
        f"SELECT {values} FROM ec_{collection} WHERE id = {sql_value(item_id)} ON CONFLICT(id) DO NOTHING;"
    )


def run_d1(command, *arguments):
    result = subprocess.run(
        [*command, *arguments], cwd=ROOT, capture_output=True, text=True,
        env={**os.environ, "WRANGLER_SEND_METRICS": "false"},
    )
    if result.returncode:
        raise RuntimeError(result.stderr.strip() or result.stdout.strip())
    return json.loads(result.stdout)


def import_archive(url, persist_to, entries):
    client = WritingImport(url)
    for series in SERIES:
        client.ensure_collection(series)

    inserts = []
    expected = {}
    blog_ids = {}
    created = 0
    for entry in entries:
        collection = SERIES[entry["series"]][0]
        endpoint = f"/content/{collection}"
        existing = client.request(f"{endpoint}/{entry['slug']}", missing_ok=True)
        if existing is None:
            data = entry["data"]
            if collection == "blog_entries":
                data = {**data, "content": structure_blog_blocks(entry["slug"], data["content"])}
            existing = client.request(endpoint, "POST", {
                "slug": entry["slug"], "data": data, "createdAt": entry["published_at"],
            })
            client.request(f"{endpoint}/{existing['item']['id']}/publish", "POST", {
                "publishedAt": entry["published_at"],
            })
            created += 1
        item_id = existing["item"]["id"]
        if collection == "blog_entries":
            blog_ids[entry["slug"]] = item_id
        for comment in entry["comments"]:
            inserts.append(comment_insert(comment, collection, item_id))
            expected[comment["id"]] = (collection, item_id)

    import_blog_categories(client, blog_ids)
    client.ensure_search()

    command = [
        str(ROOT / "node_modules/.bin/wrangler"), "d1", "execute", "DB", "--local",
        "--persist-to", str(persist_to), "--json",
    ]

    with TemporaryDirectory(prefix="loveanddevi-comments-") as temp:
        sql = Path(temp) / "comments.sql"
        sql.write_text("\n".join(inserts), encoding="utf-8")
        run_d1(command, "--file", str(sql))

    ids = ", ".join(map(sql_value, expected))
    result = run_d1(command, "--command", f"SELECT id, collection, content_id FROM _emdash_comments WHERE id IN ({ids})")
    actual = {row["id"]: (row["collection"], row["content_id"]) for row in result[0]["results"]}
    if actual != expected:
        raise RuntimeError("Archived comments do not match the entries in this local D1 database.")
    print(f"Created {created} posts. Verified {len(actual)} archived comments on their original posts.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", help="Loopback Astro dev URL to import into. Omit to audit the archive.")
    parser.add_argument("--persist-to", type=Path, default=ROOT / ".wrangler/state")
    args = parser.parse_args()
    if args.url:
        target = urlsplit(args.url)
        if target.scheme != "http" or target.hostname not in ("localhost", "127.0.0.1", "::1"):
            parser.error("Use the local Astro dev server URL.")
    entries = read_archive()
    totals = Counter(entry["series"] for entry in entries)
    comments = sum(len(entry["comments"]) for entry in entries)
    threads = sum(bool(entry["comments"]) for entry in entries)
    print(f"Archive has {totals['poems']} poems, {totals['blog-entries']} blog entries, and {comments} comments across {threads} posts.")
    if args.url:
        import_archive(args.url, args.persist_to, entries)


if __name__ == "__main__":
    main()
