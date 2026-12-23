#!/usr/bin/env python3
"""Table-writer and grant census of the tree it runs on (spec.md). Static; no network, no app code."""
import functools
import json
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import grant_reader  # noqa: E402
import writer_reader  # noqa: E402

FOLDER = Path(__file__).resolve().parent
TITLE = re.compile(r'^(?:Supply the governed|Resolve external ownership of|Provide approved authority for) (\S+)')
VERDICTS = {'writer_exists': 'do_not_build', 'grant_path': 'do_not_build', 'no_writer': 'still_open',
            'no_grant_path': 'still_open', 'could_not_tell': 'check_by_hand'}


@functools.lru_cache
def current(root):
    tracked = subprocess.check_output(['git', 'ls-files'], cwd=root, text=True).splitlines()
    sources = {p: (root / p).read_text(errors='replace') for p in tracked
               if p == writer_reader.SCHEMA or writer_reader.kind(p)}
    rows = json.loads((FOLDER / 'store-rows.json').read_text())
    names = [r['model'] for r in rows['writers']]
    traces = json.loads((FOLDER / 'reviewed-writers.json').read_text())
    found = writer_reader.tables(sources, names + ['research_capability_grants'], traces)
    writers = [{**row, **found[row['model']]} for row in rows['writers']]
    product = {p: s for p, s in sources.items() if writer_reader.kind(p) == 'product'}
    grants = grant_reader.grants(product, [r['capability'] for r in rows['grants']],
                                 found['research_capability_grants']['result'])
    result = {r['model']: r['result'] for r in writers} | {r['capability']: r['result'] for r in grants}
    dispatch = {}
    for job in json.loads((FOLDER / 'jobs.json').read_text())['jobs']:
        m = TITLE.match(job['title'])
        if m and m[1] in result:
            dispatch[job['id']] = VERDICTS[result[m[1]]]
    return {'writers': writers, 'grants': grants, 'dispatch': dispatch}


def tally(values):
    values = list(values)
    return ' '.join(f'{v}={values.count(v)}' for v in sorted(set(values)))


if __name__ == '__main__':
    found = current(FOLDER.parents[2])
    if '--write' in sys.argv:
        (FOLDER / 'stores-current.json').write_text(json.dumps(found, indent=1) + '\n')
    unchecked = [r['result'] for r in found['writers'] if r['earlier'] == 'unchecked']
    rest = [r['result'] for r in found['writers'] if r['earlier'] != 'unchecked']
    print(f"STORES unchecked_12_21[{tally(unchecked)}] has_writer_12_21[{tally(rest)}]"
          f" grants[{tally(r['result'] for r in found['grants'])}] jobs[{tally(found['dispatch'].values())}]")
