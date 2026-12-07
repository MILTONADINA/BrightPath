#!/usr/bin/env bash
# Fill the remote-import cache of the optional edge runtime (compose profile `functions`).
#
# The `functions` service has no route to the internet, so the npm:/https:/jsr: modules the functions and the
# vendored main router import must already be in the functions-deno-cache volume. This script starts the
# one-shot `functions-warm` service (same pinned image, egress network, NO secret and NO SUPABASE_URL), asks
# the runtime for every function once so each worker loads and caches its module graph, then stops and
# removes that one container. With no SUPABASE_URL, _shared/release-contained-serve.ts answers 503 before any
# handler runs, so no function logic executes here; 503 is the expected answer.
#
# Usage (from deploy/selfhost, with the stack's usual COMPOSE_* environment):
#   ./functions-warm-cache.sh
# Exit 0 only when every function answered 503 (module graph loaded, handler contained), except
# seed-production-test-data, which refuses to load by design.
set -euo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
functions_root=$(cd "$here/../../supabase/functions" && pwd -P)
probe_image='busybox:1.36@sha256:73aaf090f3d85aa34ee199857f03fa3a95c8ede2ffd4cc2cdb5b94e566b11662'

cd "$here"
docker compose --profile functions-warm up -d --no-deps functions-warm
cid=$(docker compose --profile functions-warm ps -q functions-warm)
if [[ -z "$cid" ]]; then
  echo "FAIL: functions-warm did not start" >&2
  exit 1
fi
cleanup() {
  docker stop -t 5 "$cid" >/dev/null || echo "WARN: could not stop $cid" >&2
  docker rm "$cid" >/dev/null || echo "WARN: could not remove $cid" >&2
}
trap cleanup EXIT

# The runtime listens on :9000 once the main worker has booted.
for _ in $(seq 1 30); do
  if grep -q '404' < <(docker run --rm --network "container:$cid" "$probe_image" \
      wget -q -T 2 -O /dev/null http://127.0.0.1:9000/ 2>&1); then
    break
  fi
  sleep 1
done

bad=0
total=0
for dir in "$functions_root"/*/; do
  fn=$(basename "$dir")
  [[ "$fn" == _* ]] && continue
  [[ -f "$dir/index.ts" ]] || continue
  total=$((total + 1))
  status=$(docker run --rm --network "container:$cid" "$probe_image" \
    sh -c "wget -S -T 120 -O /dev/null http://127.0.0.1:9000/$fn 2>&1 | awk '/HTTP\\/1\\.1/ {print \$2; exit}'")
  if [[ "$status" == "503" ]]; then
    echo "warmed $fn (503 contained)"
  elif [[ "$fn" == "seed-production-test-data" && "$status" == "500" ]]; then
    # Its module throws at top level by design ("is disabled"), so the worker never boots. Its only
    # import (npm:@supabase/supabase-js@2.108.1) is shared with the other functions.
    echo "skipped $fn (500: disabled at module load by design)"
  else
    echo "NOT WARMED $fn (status '${status:-none}')"
    bad=$((bad + 1))
  fi
done

echo "functions answered as expected: $((total - bad))/$total"
[[ "$bad" -eq 0 ]]
