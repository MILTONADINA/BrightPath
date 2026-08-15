#!/usr/bin/env bash
# Coverage sweep: audit EVERY unaudited source file exactly once.
#
# The angle-based rounds sampled ~425 of 5,626 files per round, a different
# sample each time, so "zero findings" only ever meant "zero in this sample".
# This runner walks a fixed partition instead, so coverage is a number that
# goes up and cannot silently stall.
#
# Resumable: a chunk whose .json already exists is skipped, so re-running after
# a crash, a network drop, or a token-limit death costs nothing.
set -uo pipefail

ROOT=/Users/milto/Projects/BrightPath
OUT=${1:?usage: coverage-sweep.sh <output-dir> [max-concurrent]}
MAX=${2:-8}
CHUNKS="$ROOT/scripts/masterpiece/coverage_chunks.json"
COMMON="$OUT/_common.txt"

mkdir -p "$OUT"
[ -f "$COMMON" ] || python3 "$ROOT/scripts/masterpiece/loop.py" brief > "$COMMON"

total=$(python3 -c "import json;print(len(json.load(open('$CHUNKS'))))")
echo "coverage sweep: $total chunks, max $MAX concurrent, out=$OUT"

for id in $(seq 1 "$total"); do
  # Resume: never redo a chunk that already produced a result.
  [ -s "$OUT/cov_$id.json" ] && continue

  # Block until a slot frees. Counting our own children only.
  while [ "$(pgrep -f "$OUT/cov_" | wc -l | tr -d ' ')" -ge "$MAX" ]; do sleep 20; done

  python3 - "$CHUNKS" "$id" "$OUT" > "$OUT/prompt_$id.txt" <<'PY'
import json,sys
chunks=json.load(open(sys.argv[1])); cid=int(sys.argv[2]); out=sys.argv[3]
c=next(x for x in chunks if x["id"]==cid)
common=open(f"{out}/_common.txt").read()
files="\n".join("  "+f for f in c["files"])
print(f"""{common}

=== ANGLE: EXHAUSTIVE FILE-SCOPED AUDIT (coverage chunk {cid}, area {c['area']}) ===
Audit EXACTLY these {len(c['files'])} files. They have never been audited before.
Read every one of them. Do not wander outside the list except to follow a call
into its definition when that is required to judge a specific line.

{files}

=== REACHABILITY IS A PRECONDITION, NOT AN AFTERTHOUGHT ===
A sample of this sweep's own output was independently verified: 56% were FALSE,
and 7 of 9 refutations were the same mistake — a real-looking bug in code NO USER
CAN REACH. Legacy duplicates (PaymentPlansTab vs the routed PaymentPlansManager,
BankAccounts vs BankAccountsPage), orphaned route chains, and dialogs whose open
button is gated behind a capability that no active role grants.

So BEFORE you report a defect in a file, establish that a production user can
reach it, and put that proof in `ruled_out`:
  * portal: name the ROUTE that renders it (check the router, not just imports)
    and the capability/role that grants access. An import from a barrel file is
    NOT reachability. Two components with similar names usually means one is
    dead — check which one the route actually loads.
  * flutter: name the screen/route that builds it.
  * backend: name the controller route and the guard/roles that admit a caller.
  * edge: it is invoked by URL, so it is reachable.
Two shapes an import graph cannot catch, both measured as false positives here:
  * MOUNTED BUT UNOPENABLE — the component renders, but the button/menu item that
    opens it is gated behind a capability no active role holds. Check the gate.
  * COMPILE-TIME DISABLED — the branch is behind a build flag production does not
    set (e.g. ENABLE_CERT_PINNING). Report it as a CONFIGURATION finding describing
    what breaks WHEN ENABLED; never as a bug users hit today.
If you cannot establish reachability, DO NOT report the defect. Instead emit ONE
finding for that file with severity "low" and title "dead-code candidate: <path>"
— unreferenced code is its own problem, but it is not a user-facing bug and it
must not be counted as one.

For each REACHABLE file ask, concretely: what input, state, timing, role or
currency makes this code produce a WRONG OUTCOME a real user would notice? Prefer
the failure classes listed above — they are what this codebase actually produces.
A file with no defect is the EXPECTED result; say nothing about it rather than
padding. Ten findings from thirty-eight files is almost certainly padding.

Report ONLY defects you can trigger. Quote the exact line. If a file is generated
or a pure re-export, say so in one word and move on.""")
PY

  codex exec --dangerously-bypass-approvals-and-sandbox \
    -o "$OUT/cov_$id.json" "$(cat "$OUT/prompt_$id.txt")" \
    < /dev/null > "$OUT/cov_$id.log" 2>&1 &
  sleep 3
done

wait
echo "COVERAGE SWEEP DISPATCH COMPLETE"
