"""Run individual local gate blocks with original floors and bounded workers."""
import re
import subprocess
import sys
from pathlib import Path

source = Path('scripts/ci-local-gates.sh').read_text()
helper = source[source.index('node_test_floor() {'):source.index('\nhr; echo "[1]')]
helper += '\n' + source[source.index('require_files() {'):source.index('\n# The v3 manifest')]
helper += '\n' + source[source.index('python_test_floor() {'):source.index('\nhr; echo "[18]')]
markers = list(re.finditer(r'^hr; echo "\[([^\]]+)\]', source, re.MULTILINE))
for label in sys.argv[1:]:
    index = next(i for i, marker in enumerate(markers) if marker.group(1) == label)
    start = markers[index].start()
    end = markers[index + 1].start() if index + 1 < len(markers) else source.index('\nhr\n', start)
    block = source[start:end]
    # The host-wide worker rule applies even where the canonical block omits it.
    # Explicit later --maxWorkers=2 options remain the final Jest option.
    block = block.replace('npx jest ', 'npx jest --maxWorkers=3 ')
    if 'rm -rf' in block:
        raise SystemExit('REFUSED: selected section contains prohibited rm -rf')
    shell = 'set -uo pipefail\nexport PYTHONDONTWRITEBYTECODE=1\nfail=0\nhr(){ printf "%s\\n" "---"; }\n'
    shell += helper + '\n' + block + '\nexit "$fail"\n'
    result = subprocess.run(['bash', '-c', shell], check=False)
    print(f'B81_R6_GATE section={label} exit={result.returncode}', flush=True)
    if result.returncode:
        raise SystemExit(result.returncode)
