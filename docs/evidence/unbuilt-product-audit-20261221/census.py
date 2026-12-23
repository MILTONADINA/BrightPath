#!/usr/bin/env python3
"""Route/call census of the tree it runs on (spec.md). Static reading; no network, no app code."""
import functools
import json
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import read_tree  # noqa: E402

FOLDER = Path(__file__).resolve().parent
TITLE = re.compile(r'^(?:Trace portal reachability for|Resolve portal binding) ')
VERDICTS = {'has_handler': 'do_not_build', 'calls_api': 'do_not_build', 'no_handler': 'still_open',
            'no_call': 'still_open', 'call_removed': 'gone', 'operation_removed': 'gone'}


class Tree:
    def __init__(self, sources, registered):
        self.routes, self.unreadable = read_tree.routes(sources)
        self.calls = read_tree.transports(sources)
        self.generated = read_tree.generated(sources)
        self.sources, self.registered = sources, registered
        self.portal = {p: read_tree.mask(s) for p, s in sources.items() if p.startswith('apps/portal/')}
        self.unreadable += [c['cite']['at'] + ' portal path is not readable'
                            for c in self.calls if ':dyn' in c['segments']]

    def declared(self, method, parts):
        return [r for r in self.routes if r['method'] in (method, 'ALL') and len(r['segments']) == len(parts)
                and all(a in (b, ':param') for a, b in zip(r['segments'], parts))]

    def called(self, method, parts):
        return [c for c in self.calls if c['method'] == method and c['segments'] == parts]

    def action_selector(self, method, parts):
        """A trailing dynamic segment that could name one of several literal routes."""
        if parts[-1] != ':param':
            return False
        names = {r['segments'][-1] for r in self.routes
                 if r['method'] == method and len(r['segments']) == len(parts) and r['segments'][-1] != ':param'
                 and all(':param' in (a, b) or a == b for a, b in zip(r['segments'][:-1], parts[:-1]))}
        return len(names) > 1

    def trace(self, parts):
        """Portal files that hold both the resource and the action segment of a path."""
        fixed = [p for p in parts[2:] if p != ':param']
        edges = [r"""['"`/]""" + re.escape(p) + r"""(?=['"`/?$])""" for p in fixed[-2:]]
        return [p for p, code in self.portal.items() if all(re.search(e, code) for e in edges)]

    def used(self, call):
        if call['file'].endswith('.tsx') or not call['owner']:
            return True
        word = re.compile(r'\b' + re.escape(call['owner']) + r'\b')
        bare = functools.partial(re.sub, read_tree.STRINGS, "''")  # a name inside a URL is not a use
        return len(word.findall(bare(self.portal[call['file']]))) > 1 or any(
            word.search(bare(code)) for path, code in self.portal.items()
            if path != call['file'] and word.search(code))

    def reviewed(self, anchors):
        cites = []
        for path, text in anchors:
            code = self.portal.get(path, '')
            if text not in code:
                return None
            cites.append({**read_tree.cite(path, self.sources[path], code.index(text)),
                          'kind': 'trace', 'text': text})
        return cites


def handler_row(tree, binding):
    method, path = binding.split(' ', 1)
    parts = read_tree.segments(path)
    calls, routes = tree.called(method, parts), tree.declared(method, parts)
    seen = []
    if not calls:
        seen = tree.trace(parts)
        status = 'unchecked' if seen else 'call_removed'
    elif tree.action_selector(method, parts) and not routes:
        status = 'unchecked'
    elif routes:
        live = any((r['method'], '/' + '/'.join(r['segments'])) in tree.registered for r in routes)
        status = 'has_handler' if live else 'declared_unregistered'
    else:
        status = 'no_handler'
    return {'binding': binding, 'method': method, 'status': status, 'traced_in': seen,
            'calls': [c['cite'] for c in calls], 'routes': [r['cite'] for r in routes]}


def screen_row(tree, operation, traces):
    method, parts = operation['method'], read_tree.segments(operation['path'])
    name = operation['operation']
    routes, calls = tree.declared(method, parts), tree.called(method, parts) + tree.generated.get(name, [])
    cites, seen = [c['cite'] for c in calls], []
    if not routes:
        status = 'operation_removed'
    elif calls:
        status = 'calls_api' if any(tree.used(c) for c in calls) else 'wrapper_only'
    elif name in traces:
        reviewed = tree.reviewed(traces[name])
        status, cites = ('calls_api', reviewed) if reviewed else ('unchecked', [])
    else:
        mention = re.compile(r'\b' + re.escape(name) + r'\b')
        seen = sorted(set(tree.trace(parts)) | {p for p, code in tree.portal.items() if mention.search(code)})
        status = 'unchecked' if seen else 'no_call'
    return {'operation': name, 'binding': f"{method} {operation['path']}", 'method': method,
            'status': status, 'traced_in': seen, 'calls': cites, 'routes': [r['cite'] for r in routes]}


def reach(root, cites):
    """AC-8: cite -> {reached, dead_ends}. A failed run raises; nothing is assumed reached."""
    run = subprocess.run(['node', str(FOLDER / 'reach.cjs')], input=json.dumps({'root': str(root), 'cites': cites}),
                         capture_output=True, text=True)
    if run.returncode:
        raise RuntimeError('reach.cjs failed: ' + run.stderr.strip()[-2000:])
    return json.loads(run.stdout)


def mark_reached(rows, reached_by):
    """A row is reached when any one of its calls is; a row with no call says neither."""
    cited = [(row, [c['at'] for c in row['calls']] if 'calls' in row else [row['at']]) for row in rows]
    answer = reached_by(sorted({at for _, ats in cited for at in ats}))
    for row, ats in cited:
        if ats:
            row['reached'] = any(answer[at]['reached'] for at in ats)
            if not row['reached']:
                row['dead_ends'] = sorted({end for at in ats for end in answer[at]['dead_ends']})


def classify(sources, earlier, registered, traces, reached_by=None):
    tree = Tree(sources, registered)
    handlers = [handler_row(tree, binding) for binding in earlier['bindings']]
    screens = [screen_row(tree, operation, traces) for operation in earlier['operations']]
    known = {(b.split(' ')[0], read_tree.segments(b.split(' ', 1)[1])) for b in earlier['bindings']}
    new = [{'binding': f"{c['method']} /{'/'.join(c['segments'])}", 'at': c['cite']['at']} for c in tree.calls
           if (c['method'], c['segments']) not in known and ':dyn' not in c['segments']
           and not tree.declared(c['method'], c['segments'])
           and not tree.action_selector(c['method'], c['segments'])]
    if reached_by:
        mark_reached(handlers + screens + new, reached_by)
    by_key = {r['binding']: r for r in handlers} | {r['operation']: r for r in screens}
    dispatch = {}
    for job in earlier['jobs']:
        key = TITLE.sub('', job['title'])
        if key != job['title'] and key in by_key:
            verdict = VERDICTS.get(by_key[key]['status'], 'check_by_hand')
            unmounted = by_key[key].get('reached') is False and verdict in ('do_not_build', 'still_open')
            dispatch[job['id']] = 'check_by_hand' if unmounted else verdict
    return {'handlers': handlers, 'screens': screens, 'dispatch': dispatch,
            'unreadable': tree.unreadable, 'new_missing': new}


def production(path):
    if re.search(r'(?:/|\.)(?:tests?|__tests__|testing|spec)(?:/|\.)|/integrations/supabase/', path):
        return False
    return (path.startswith('backend/src/') and path.endswith('.ts')
            or path.startswith('apps/portal/src/') and path.endswith(('.ts', '.tsx')))


@functools.lru_cache
def current(root):
    tracked = subprocess.check_output(['git', 'ls-files'], cwd=root, text=True).splitlines()
    sources = {p: (root / p).read_text(errors='replace') for p in tracked if production(p)}
    calls = json.loads((FOLDER / 'calls.json').read_text())
    bindings = dict.fromkeys(r['binding'] for key in ('missing_from_route_census', 'raw_literal_missing_candidates',
                                                      'missing_handler_bindings') for r in calls[key])
    earlier = {'bindings': list(bindings), 'operations': calls['enabled_zero_operation_name_refs'],
               'jobs': json.loads((FOLDER / 'jobs.json').read_text())['jobs']}
    catalogue = json.loads((root / 'backend/operation-catalogue.json').read_text())['operations']
    registered = {(o['method'], '/' + '/'.join(read_tree.segments(o['path']))) for o in catalogue}
    traces = json.loads((FOLDER / 'reviewed-traces.json').read_text())
    return classify(sources, earlier, registered, traces, functools.partial(reach, root))


def tally(rows):
    values = list(rows)
    return ' '.join(f'{v}={values.count(v)}' for v in sorted(set(values)))


if __name__ == '__main__':
    result = current(FOLDER.parents[2])
    if '--write' in sys.argv:
        (FOLDER / 'route-call-current.json').write_text(json.dumps(result, indent=1) + '\n')
    print(f"CENSUS handlers[{tally(r['status'] for r in result['handlers'])}]"
          f" screens[{tally(r['status'] for r in result['screens'])}]"
          f" jobs[{tally(result['dispatch'].values())}]"
          f" new_missing={len(result['new_missing'])} unreadable={len(result['unreadable'])}"
          f" unreached={sum(r.get('reached') is False for k in ('handlers', 'screens', 'new_missing') for r in result[k])}")
