"""Checker for features/ (SpecKit format + BrightPath graph anchors)."""
import json, re, sys
from pathlib import Path
ROOT = Path(sys.argv[1]).resolve(); FEAT = ROOT / 'features'
HEADER = ['Feature ID', 'BrightPath feature', 'Branch pattern', 'Status', 'Created', 'Input', 'Graph tasks', 'Depends on']
SECTIONS = ['User Stories', 'Requirements', 'Assumptions', 'Edge Cases', 'Success Criteria', 'Data Ownership & Isolation',
            'Key Entities', 'API Requirements', 'Screen Requirements', 'Data Model Requirements', 'Security, Privacy & Offline', 'Non-Functional Requirements', 'Observability & Operations', 'Failure Modes & Recovery', 'Rollout, Migration & Feature Flags', 'Dependencies, Risks & Open Questions', 'Testing Strategy & Quality Gates', 'DevSecOps & Supply Chain', 'Code Quality & Consistency', 'UX Content, Design System & Accessibility', 'Compliance & Data Governance', 'Documentation & Support',
            'Blueprint Reconciliation', 'Acceptance Criteria (Gherkin)', 'Test Coverage Map', 'Agent implementation request',
            'Definition of Done', 'Out of Scope', 'Release Status', 'Masterpiece Conformance']
GRAMMAR = re.compile(r'^(JEST-CASE backend/src/\S+\.spec\.ts::.+|VITEST-CASE apps/portal/\S+\.test\.tsx?::.+|'
    r'PLAYWRIGHT-CASE apps/(portal|marketing)/\S+\.spec\.ts::chromium::.+|DART-CASE (apps/flutter|packages/dart-sdk)/\S+_test\.dart::.+|'
    r'DEVICE-CASE apps/flutter/integration_test/\S+_test\.dart::.+|NODE-CASE \S+::.+|SPEC-CASE (blueprint-structure|catalogue-freshness|requirement-trace))$')
cat = json.loads((ROOT / 'docs/product/PRODUCT_DEVELOPMENT_TASKS.json').read_text()); T = cat['tables']
tasks = {t['id']: t for t in cat['tasks']}
features = sorted({t.split('-', 2)[2] for t in tasks if t.startswith('PRODUCT-D1-')})
only = set(sys.argv[2:])
problems = []
unknown = sorted(only - set(features))
if unknown:
    problems.append('unknown feature selector(s): ' + ', '.join(unknown))
    print(json.dumps({'features': 0, 'problems': len(problems), 'first': problems}, indent=1))
    sys.exit(1)
checked = 0
def rid(x): return x if isinstance(x, str) else (x.get('id') if isinstance(x, dict) else str(x))
for f in features:
    if only and f not in only: continue
    checked += 1
    mds = [p for p in FEAT.glob('feature-*.md') if re.search(rf'^\*\*BrightPath feature:\*\* {re.escape(f)}\s*$', p.read_text(), re.M)]
    aj = FEAT / 'anchors' / f'{f}.json'
    if len(mds) != 1 or not aj.exists():
        problems.append(f'{f}: spec files found={len(mds)} anchors={aj.exists()}'); continue
    text = mds[0].read_text()
    # Two branches can add clauses to one spec; a merge must not leave an id defined twice.
    ids = re.findall(r'^- \*\*(FR-\d+)\*\*', text, re.M)
    for dup in sorted({i for i in ids if ids.count(i) > 1}):
        problems.append(f'{f}: requirement id {dup} is defined twice')
    for h in HEADER:
        if not re.search(rf'^\*\*{re.escape(h)}:\*\*\s*\S', text, re.M): problems.append(f'{f}: missing header {h}')
    pos = -1
    for s in SECTIONS:
        m = re.search(rf'^## {re.escape(s)}\s*$', text, re.M)
        if not m: problems.append(f'{f}: missing section {s}'); continue
        if m.start() < pos: problems.append(f'{f}: section out of order {s}')
        pos = m.start()
    doc = json.loads(aj.read_text()); anchors = doc.get('tasks', {}); new_paths = doc.get('new_paths', {})
    for tid, t in tasks.items():
        if not tid.startswith('PRODUCT-D') or tid.split('-', 2)[2] != f: continue
        rows = anchors.get(tid, [])
        if len(rows) != len(t['ac_map']): problems.append(f'{tid}: {len(rows)} anchors for {len(t["ac_map"])} ac_map entries'); continue
        prefixes = [T['paths'][i] for i in t['write_paths']] + list(new_paths.get(tid, []))
        for (ri, ai, _), row in zip(t['ac_map'], rows):
            req, ac = rid(T['requirements'][ri]), rid(T['acceptances'][ai])
            if row.get('requirement') != req or row.get('acceptance') != ac: problems.append(f'{tid}: row ids {row.get("requirement")}/{row.get("acceptance")} != {req}/{ac}')
            if ac not in text: problems.append(f'{f}: AC {ac} not in spec text')
            a = row.get('anchor', '')
            if not GRAMMAR.match(a): problems.append(f'{tid}: bad anchor {a[:70]}')
            elif tid.startswith('PRODUCT-D1-') != a.startswith('SPEC-CASE'): problems.append(f'{tid}: wrong anchor kind {a[:50]}')
            elif not a.startswith('SPEC-CASE'):
                path = a.split(' ', 1)[1].split('::', 1)[0]
                if path not in prefixes and not any(path.startswith(p) for p in prefixes if p.endswith('/')):
                    problems.append(f'{tid}: anchor file outside write paths {path}')
print(json.dumps({'features': checked, 'problems': len(problems), 'first': sorted(set(problems))[:50]}, indent=1))
sys.exit(1 if problems else 0)
