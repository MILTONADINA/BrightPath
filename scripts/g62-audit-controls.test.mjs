// INV-VERIFY-001: exported authoritative audit controls, with disk-backed input.
import assert from 'node:assert/strict';
import test from 'node:test';
import { join, relative } from 'node:path';
import { fixture, put, source, run, proof, repo } from './g62-fixture.mjs';
const python = (root, code, ...args) => run(root, 'python3', ['-B', '-c',
  `import sys; sys.path.insert(0, sys.argv[1]);\n${code}`, repo, ...args]);
test('reachability manifest clean/fail/restore', (t) => {
  const root = fixture(t);
  put(root, 'reachable.json', JSON.stringify(['src/a.ts']));
  put(root, 'src/a.ts', 'export const value = 1;\n');
  proof(t, 'reachability', () => python(root, `from scripts.masterpiece.reachability import check_manifest
try: check_manifest({'src/a.ts'}, 'reachable.json')
except RuntimeError as error:
 print(str(error)); sys.exit(1)`),
    () => put(root, 'reachable.json', '[]'), () => put(root, 'reachable.json', JSON.stringify(['src/a.ts'])),
    /reachable manifest is stale/);
});
test('loop status plan clean/fail/restore', (t) => {
  const root = fixture(t);
  const clean = { round: 1, next_round_plan: { round: 2, mode: 'fresh_sweep' } };
  put(root, 'state.json', JSON.stringify(clean));
  proof(t, 'loop-status', () => python(root, `import json
from scripts.masterpiece.loop import validate_state_plan
try: validate_state_plan(json.load(open('state.json'))); print('PASS: executable status plan')
except ValueError as error:
 print(str(error)); sys.exit(1)`),
    () => put(root, 'state.json', JSON.stringify({ ...clean, next_round_plan: { round: 2, mode: 'unsupported-mode' } })),
    () => put(root, 'state.json', JSON.stringify(clean)), /unsupported round mode/);
});
test('loop self-test dispatch boundary clean/fail/restore', (t) => {
  const root = fixture(t);
  const setup = python(root, `import json
from pathlib import Path
from scripts.masterpiece.loop import _qualification_fixture
case=_qualification_fixture(Path.cwd())
Path('case.json').write_text(json.dumps({key:str(value) for key,value in case.items()}))`);
  assert.equal(setup.code, 0, setup.output);
  const paths = JSON.parse(source(root, 'case.json'));
  const dispatch = relative(root, join(paths.round_dir, '_dispatch.json'));
  const clean = source(root, dispatch);
  proof(t, 'loop-self-test', () => python(root, `import json
from scripts.masterpiece.loop import collect_round_artifacts
case=json.load(open('case.json'))
result=collect_round_artifacts(case['round_dir'],root=case['root'])
for reason in result['reasons']: print(reason)
print(result['outcome'])
sys.exit(0 if result['outcome']=='COMPLETE' else 1)`),
    () => { const data = JSON.parse(clean); data.tasks[1].id = data.tasks[0].id; put(root, dispatch, JSON.stringify(data)); },
    () => put(root, dispatch, clean), /duplicate task id/);
});
