"""Execute named, unmodified local-gates sections; never a whole-gates PASS.

Each block retains its own floors, status checks and failure accumulator.
The allowlist excludes whole-product suites and destructive stack replay.
"""
import re
import subprocess
import sys
from pathlib import Path

ALLOWED = {
    "1", "2", "3", "5", "5a", "6", "7", "7b", "7c", "8", "9", "10",
    "11", "12", "14", "16", "18", "19", "19b", "22", "23", "24", "25",
    "26", "28", "29", "30", "31", "33", "34", "34b", "35", "36", "37",
    "38", "39", "41", "42", "43", "44", "45", "45a", "46", "47", "49",
    "51", "52", "53", "54", "55", "56", "57", "59", "62", "63", "64",
    "65", "66", "67", "68", "70", "71", "76", "99",
}
source = Path("scripts/ci-local-gates.sh").read_text()
helper = source[source.index("node_test_floor() {"):source.index('\nhr; echo "[1]')]
helper += '\n' + source[source.index("require_files() {"):source.index("\n# The v3 manifest")]
helper += '\n' + source[source.index("python_test_floor() {"):source.index('\nhr; echo "[18]')]
markers = list(re.finditer(r'^hr; echo "\[([^\]]+)\]', source, re.MULTILINE))
requested = sys.argv[1:]
if not requested or any(label not in ALLOWED for label in requested):
    raise SystemExit("select only: " + " ".join(sorted(ALLOWED)))
for label in requested:
    index = next(i for i, marker in enumerate(markers) if marker.group(1) == label)
    start = markers[index].start()
    end = markers[index + 1].start() if index + 1 < len(markers) else source.index('\nhr\n', start)
    shell = 'set -uo pipefail\nexport PYTHONDONTWRITEBYTECODE=1\nfail=0\nhr(){ printf "%s\\n" "---"; }\n'
    shell += helper + '\n' + source[start:end] + '\nexit "$fail"\n'
    result = subprocess.run(["bash", "-c", shell], check=False)
    print(f"B81_R5_GATE section={label} exit={result.returncode}", flush=True)
    if result.returncode:
        raise SystemExit(result.returncode)
