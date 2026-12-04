#!/usr/bin/env python3
"""Install the Love and Devi reusable layouts in the local EmVB library."""

import argparse
import json
from pathlib import Path

from local_emdash import LocalEmDash


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", required=True, help="Loopback Astro dev URL.")
    args = parser.parse_args()
    client = LocalEmDash(args.url)
    path = "/plugins/emvb/saved-sections"
    existing = {item["name"] for item in client.request(path)["items"]}
    source = Path(__file__).resolve().parents[1] / "seed/emvb-starter-sections.json"
    for record in json.loads(source.read_text(encoding="utf-8")):
        if record["name"] not in existing:
            client.request(f"{path}/save", "POST", {"record": record})
            print(f"Saved {record['name']}")


if __name__ == "__main__":
    main()
