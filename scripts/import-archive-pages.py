#!/usr/bin/env python3
"""Load the information pages as EmVB layouts on the local site."""

import argparse
import json
from pathlib import Path

from local_emdash import LocalEmDash


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", required=True, help="Loopback Astro dev URL.")
    parser.add_argument("--publish", action="store_true", help="Publish the imported source drafts.")
    args = parser.parse_args()
    seed = Path(__file__).resolve().parents[1] / "seed"
    pages = json.loads((seed / "archive-emvb-pages.json").read_text(encoding="utf-8"))
    contact = json.loads((seed / "contact-emvb.json").read_text(encoding="utf-8"))
    pages.append({**contact, "slug": "contact"})
    client = LocalEmDash(args.url)
    endpoint = "/content/emvb_pages"

    for page in pages:
        slug = page["slug"]
        data = {"title": page["title"], "layout": page["layout"], "canvas_mode": "site-layout"}
        found = client.request(f"{endpoint}/{slug}", missing_ok=True)
        if found is None:
            found = client.request(endpoint, "POST", {"slug": slug, "data": data})
            print(f"Created draft {slug}")
        item = found["item"]
        same_source = all(item["data"].get(key) == value for key, value in data.items())
        if args.publish and item["status"] == "draft" and same_source:
            published = client.request(f"{endpoint}/{item['id']}/publish", "POST", {"_rev": found.get("_rev")})
            print(f"Published {published['item']['slug']}")


if __name__ == "__main__":
    main()
