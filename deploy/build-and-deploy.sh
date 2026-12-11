#!/usr/bin/env bash
# Build the Love and Devi Worker on /srv/sovereign-data and deploy it to production.
#
# Why: ~/projects/loveanddevi/node_modules is a symlink to /srv (root disk is tight),
# and Astro cannot compile .astro files from a node_modules outside the project root.
# So we mirror the source into a build dir on /srv whose node_modules is a real
# directory (hard-linked from the preflight copy, so it costs almost no space).
#
# Usage: deploy/build-and-deploy.sh [--no-deploy] ["deploy message"]
set -euo pipefail

SRC="$(cd "$(dirname "$0")/.." && pwd)"
BUILD=/srv/sovereign-data/loveanddevi-build
DEPS=/srv/sovereign-data/loveanddevi-preflight-20261125/node_modules
DEPLOY=1
if [[ "${1:-}" == "--no-deploy" ]]; then DEPLOY=0; shift; fi
MSG="${1:-Deploy $(git -C "$SRC" rev-parse --short HEAD)}"

mkdir -p "$BUILD"
rsync -a --delete \
	--exclude node_modules --exclude dist --exclude .wrangler --exclude .astro-cache \
	--exclude .astro --exclude .git --exclude pages-frontdoor \
	"$SRC"/ "$BUILD"/

if [[ ! -d "$BUILD/node_modules" || -L "$BUILD/node_modules" ]]; then
	rm -f "$BUILD/node_modules"
	cp -al "$DEPS" "$BUILD/node_modules"
fi

cd "$BUILD"
npx astro build

cp "$SRC/deploy/wrangler.production.json" dist/server/wrangler.production.json

if [[ $DEPLOY == 1 ]]; then
	./node_modules/.bin/wrangler deploy --config dist/server/wrangler.production.json --message "$MSG"
else
	echo "Built in $BUILD/dist (not deployed)."
fi
