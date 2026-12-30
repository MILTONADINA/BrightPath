#!/bin/sh
# Print, for every directory under a Supabase functions tree, the SHA-256 of its index.ts and a tree digest.
#
#   sh scripts/edge-function-digests.sh [functions_root]      # default: supabase/functions
#
# Output, one line per directory, sorted by name:   <name> <file_count> <index_sha256|-> <tree_sha256>
# tree_sha256 is the SHA-256 of the directory's `sha256sum`-format lines ("<hex>  <name>/<relative path>\n"),
# sorted bytewise by path. It covers every regular file, so _shared/ gets its own line. POSIX sh plus
# sha256sum or shasum, find and sort: it also runs inside a busybox container against a mounted tree, which
# is how a served tree is compared with the committed one (docs/evidence/edge-functions-local-runtime-20261127.md).
set -eu

root=${1:-supabase/functions}
cd "$root"

if command -v sha256sum >/dev/null 2>&1; then
  sha() { sha256sum "$@"; }
else
  sha() { shasum -a 256 "$@"; }
fi

for dir in */; do
  name=${dir%/}
  lines=$(find "$name" -type f | LC_ALL=C sort | while IFS= read -r f; do sha "$f"; done)
  count=$(printf '%s\n' "$lines" | grep -c .)
  index=-
  if [ -f "$name/index.ts" ]; then
    index=$(sha "$name/index.ts" | cut -d' ' -f1)
  fi
  tree=$(printf '%s\n' "$lines" | sha | cut -d' ' -f1)
  echo "$name $count $index $tree"
done
