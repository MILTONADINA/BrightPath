#!/usr/bin/env python3
"""Run chosen blocks of scripts/ci-local-gates.sh against one repository tree.

The script is a single sequential file; a block runs from its
`hr; echo "[N]` heading to the next heading. This helper keeps the file's own
preamble (helper functions) and runs each requested block in its own bash with
the repository root bound to ROOT, so a gate can be judged on a partial tree
without running the whole mirror. Cross-block variable dependencies were
scanned first: none exist.

usage: gates-subset.py ROOT OUTDIR GATE [GATE ...]
Writes OUTDIR/gate-<id>.log and prints one line per gate: id, PASS/FAIL, seconds.
"""
import os
import re
import subprocess
import sys
import time

root, outdir, *wanted = sys.argv[1:]
os.makedirs(outdir, exist_ok=True)
script = os.path.join(root, 'scripts', 'ci-local-gates.sh')
lines = open(script, encoding='utf-8').read().split('\n')
heads = []
for i, line in enumerate(lines):
    m = re.match(r'^hr; echo "\[(\d+[a-z]?)\]', line)
    if m:
        heads.append((i, m.group(1)))
preamble = [l for l in lines[:heads[0][0]]]
# `cd "$(dirname "$0")/.."` must resolve to ROOT, not to this helper's location.
preamble = [('cd ' + repr(root)) if l.startswith('cd "$(dirname "$0")') else l for l in preamble]
blocks = {}
for k, (i, g) in enumerate(heads):
    j = heads[k + 1][0] if k + 1 < len(heads) else len(lines)
    blocks[g] = lines[i:j]

env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1', CI='1', FLUTTER_SUPPRESS_ANALYTICS='true')
for g in wanted:
    if g not in blocks:
        print(f'{g}\tMISSING\t0')
        continue
    body = '\n'.join(preamble + blocks[g] + ['exit $fail', ''])
    t0 = time.time()
    p = subprocess.run(['bash', '-c', body], cwd=root, env=env, capture_output=True, text=True)
    dt = time.time() - t0
    log = p.stdout + ('\n--- stderr ---\n' + p.stderr if p.stderr.strip() else '')
    open(os.path.join(outdir, f'gate-{g}.log'), 'w', encoding='utf-8').write(log)
    first_fail = next((l for l in p.stdout.split('\n') if l.startswith('FAIL')), '')
    print(f'{g}\t{"PASS" if p.returncode == 0 else "FAIL"}\t{dt:.0f}s\t{first_fail[:150]}', flush=True)
