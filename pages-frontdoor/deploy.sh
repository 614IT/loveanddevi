#!/usr/bin/env bash
# Deploy the Pages front door from a clean copy (the parent project's
# .wrangler/deploy redirect would otherwise hijack Wrangler's config lookup).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
TMP="$(mktemp -d /srv/sovereign-data/.tmp/ld-frontdoor.XXXXXX)"
trap 'rm -rf "$TMP"' EXIT
cp -r "$HERE/wrangler.toml" "$HERE/public" "$TMP/"
cd "$TMP"
"$HERE/../node_modules/.bin/wrangler" pages deploy --branch "${1:-main}" --commit-dirty=true --commit-message "${2:-Front door deploy}"
