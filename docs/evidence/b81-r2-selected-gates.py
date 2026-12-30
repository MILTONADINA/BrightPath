"""Run bounded, unmodified sections of ci-local-gates.sh for B81 R2 review.

This is partial verification, not a local-gates PASS receipt. Run from the
repository root. Each selected block retains its own failure accumulator and
floor checks. No preflight, whole backend suite, deployment or signing occurs.
"""
import re
import subprocess
import sys
from pathlib import Path

ALLOWED = {"1", "2", "3", "5a", "7", "7b", "7c", "9", "11", "24", "30", "33", "34", "34b", "36", "37", "39", "42", "99"}
source = Path("scripts/ci-local-gates.sh").read_text()
helper_start = source.index("node_test_floor() {")
helper_end = source.index('\nhr; echo "[1]', helper_start)
helper = source[helper_start:helper_end]
corpus_start = source.index("require_files() {")
corpus_end = source.index("\n# The v3 manifest", corpus_start)
helper += '\n' + source[corpus_start:corpus_end]
markers = list(re.finditer(r'^hr; echo "\[([^\]]+)\]', source, re.MULTILINE))
requested = sys.argv[1:]
if not requested or any(label not in ALLOWED for label in requested):
    raise SystemExit("select only: " + " ".join(sorted(ALLOWED)))
for label in requested:
    index = next(i for i, marker in enumerate(markers) if marker.group(1) == label)
    start = markers[index].start()
    end = markers[index + 1].start() if index + 1 < len(markers) else source.index('\nhr\n', start)
    block = source[start:end]
    shell = 'set -uo pipefail\nexport PYTHONDONTWRITEBYTECODE=1\nfail=0\nhr(){ printf "%s\\n" "---"; }\n'
    shell += helper + '\n' + block + '\nexit "$fail"\n'
    result = subprocess.run(["bash", "-c", shell], check=False)
    print(f"B81_R2_GATE section={label} exit={result.returncode}", flush=True)
    if result.returncode:
        raise SystemExit(result.returncode)
