#!/usr/bin/env python3
"""Write a copy of the invariants spec without the named clause sections.

usage: drop-clauses.py SPEC.md OUT.md INV-AUTHZ-031 INV-SEC-045 ...

A clause section runs from its `### INV-...` heading to the next `###`, `##` or
`---` line. The pull-request contract needs every clause a pull request cites to
be in the PR head's spec, while some clauses cite gates and scripts that only the
signed maintenance transaction can add; this makes the spec such a pull request
carries (see INTEGRATION_REPORT_2026-10-07.md, section 8).
"""
import re
import sys

source, target, *drop = sys.argv[1:]
wanted = set(drop)
out, skipping, dropped = [], False, {}
for line in open(source, encoding='utf-8').read().split('\n'):
    heading = re.match(r'^### (INV-[A-Z]+-\d+) ', line)
    if heading:
        skipping = heading.group(1) in wanted
        if skipping:
            dropped[heading.group(1)] = 0
    elif re.match(r'^## ', line) or re.match(r'^---\s*$', line):
        skipping = False
    if skipping:
        dropped[list(dropped)[-1]] += 1
        continue
    out.append(line)
missing = wanted - set(dropped)
if missing:
    raise SystemExit('clauses not found: ' + ', '.join(sorted(missing)))
open(target, 'w', encoding='utf-8').write('\n'.join(out))
print('removed', {k: f'{v} lines' for k, v in dropped.items()})
