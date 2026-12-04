#!/usr/bin/env python3
"""Install the Love and Devi shop on a running local EmDash site."""

import argparse
import json
from pathlib import Path

from local_emdash import LocalEmDash


def ensure_collection(client, schema):
    slug = schema["slug"]
    path = f"/schema/collections/{slug}"
    current = client.request(f"{path}?includeFields=true", missing_ok=True)
    if current is None:
        client.request("/schema/collections", "POST", {
            key: value for key, value in schema.items() if key != "fields"
        })
        current = client.request(f"{path}?includeFields=true")
    fields = {field["slug"]: field for field in current["item"]["fields"]}
    for index, field in enumerate(schema["fields"]):
        name = field["slug"]
        existing = fields.get(name)
        if existing is None:
            client.request(f"{path}/fields", "POST", {
                "validation": None, **field, "sortOrder": index,
            })
            continue
        if existing["type"] != field["type"]:
            raise ValueError(f"{slug}.{name} has unexpected type {existing['type']}")
        if name == "currency" and slug == "shop_products":
            validation = existing["validation"] or {}
            options = validation.get("options", [])
            supported = list(dict.fromkeys(options + field["validation"]["options"]))
            updates = {}
            if supported != options:
                updates["validation"] = {**validation, "options": supported}
            if existing["defaultValue"] != field["defaultValue"]:
                updates["defaultValue"] = field["defaultValue"]
            if updates:
                client.request(f"{path}/fields/{name}", "PUT", updates)


def ensure_entry(client, collection, slug, data, publish):
    path = f"/content/{collection}"
    current = client.request(f"{path}/{slug}", missing_ok=True)
    if current is None:
        current = client.request(path, "POST", {"slug": slug, "data": data})
        print(f"Created {collection}/{slug}")
    item = current["item"]
    matches_seed = all(item["data"].get(key) == value for key, value in data.items())
    if publish and item["status"] == "draft" and matches_seed:
        client.request(f"{path}/{item['id']}/publish", "POST", {"_rev": current["_rev"]})
        print(f"Published {collection}/{slug}")


def ensure_shop_categories(client, taxonomy):
    path = f"/taxonomies/{taxonomy['name']}"
    current = client.request(path, missing_ok=True)
    if current is None:
        client.request("/taxonomies", "POST", taxonomy)
    else:
        collections = current["taxonomy"]["collections"] or []
        if "shop_products" not in collections:
            client.request(path, "PUT", {"collections": [*collections, "shop_products"]})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", required=True, help="Loopback Astro dev URL.")
    parser.add_argument("--publish", action="store_true", help="Publish the Shop page if it matches the seed.")
    parser.add_argument("--checkout-demo", action="store_true", help="Install the local checkout example.")
    args = parser.parse_args()
    seed_dir = Path(__file__).resolve().parents[1] / "seed"
    schema = json.loads((seed_dir / "seed.json").read_text(encoding="utf-8"))
    page = json.loads((seed_dir / "shop-emvb.json").read_text(encoding="utf-8"))
    client = LocalEmDash(args.url)

    photo = next(block for block in schema["blockTypes"] if block["slug"] == "shop_photo")
    if client.request("/schema/block-types/shop_photo", missing_ok=True) is None:
        client.request("/schema/block-types", "POST", {
            key: photo[key] for key in ("slug", "label", "icon", "category")
        } | {"fields": photo["versions"][0]["fields"]})

    for collection in schema["collections"]:
        if collection["slug"] in ("shop_products", "shop_settings"):
            ensure_collection(client, collection)

    categories = next(taxonomy for taxonomy in schema["taxonomies"] if taxonomy["name"] == "shop_category")
    ensure_shop_categories(client, categories)
    featured, = schema["content"]["shop_settings"]
    ensure_entry(client, "shop_settings", featured["slug"], featured["data"], True)
    ensure_entry(client, "emvb_pages", "shop", page, args.publish)
    if args.checkout_demo:
        example = json.loads((seed_dir / "shop-examples" / "checkout-item.json").read_text(encoding="utf-8"))
        ensure_entry(client, "shop_products", example["slug"], example["data"], True)


if __name__ == "__main__":
    main()
