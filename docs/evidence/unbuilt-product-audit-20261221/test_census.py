"""Acceptance tests for spec.md. Stdlib only: python3 -B test_census.py"""
import json
import re
import sys
import tempfile
import unittest
from pathlib import Path

FOLDER = Path(__file__).resolve().parent
ROOT = FOLDER.parents[2]
sys.path.insert(0, str(FOLDER))
import census  # noqa: E402

HANDLER = {'has_handler', 'declared_unregistered', 'no_handler', 'call_removed', 'unchecked'}
SCREEN = {'calls_api', 'wrapper_only', 'no_call', 'operation_removed', 'unchecked'}
VERDICT = {'do_not_build', 'still_open', 'gone', 'check_by_hand'}
CTRL = 'backend/src/things/things.controller.ts'
API = 'apps/portal/src/lib/things.ts'
PAGE = 'apps/portal/src/pages/Things.tsx'
ONE = "@Controller('things')\nexport class C {\n  @Get()\n  list() {}\n}\n"
WRAP = "export function listThings() {\n  return backendApi.get('/things');\n}\n"
SUPERSEDE = {'operation': 'C_supersede', 'method': 'POST', 'path': '/api/v1/things/{id}/supersede'}
SUPER = "@Controller('things')\nexport class C {\n  @Post(':id/supersede')\n  s() {}\n}\n"


def run(sources, bindings=(), operations=(), jobs=(), registered=(), traces=None):
    earlier = {'bindings': list(bindings), 'operations': list(operations), 'jobs': list(jobs)}
    return census.classify(sources, earlier, set(registered), traces or {})


def handler(sources, binding='GET /api/v1/things', registered=(('GET', '/api/v1/things'),)):
    return run(sources, bindings=[binding], registered=registered)['handlers'][0]


def screen(sources, traces=None):
    return run(sources, operations=[SUPERSEDE], traces=traces)['screens'][0]


class Coverage(unittest.TestCase):
    def test_every_covered_row_appears_once_with_a_closed_status(self):
        calls = json.loads((FOLDER / 'calls.json').read_text())
        wanted = {r['binding'] for key in ('missing_from_route_census', 'raw_literal_missing_candidates',
                                           'missing_handler_bindings') for r in calls[key]}
        operations = {r['operation'] for r in calls['enabled_zero_operation_name_refs']}
        result = census.current(ROOT)
        self.assertEqual(sorted(r['binding'] for r in result['handlers']), sorted(wanted))
        self.assertEqual(sorted(r['operation'] for r in result['screens']), sorted(operations))
        self.assertLessEqual({r['status'] for r in result['handlers']}, HANDLER)
        self.assertLessEqual({r['status'] for r in result['screens']}, SCREEN)


class Citations(unittest.TestCase):
    def line(self, cite):
        path, number = cite['at'].rsplit(':', 1)
        return (ROOT / path).read_text().splitlines()[int(number) - 1].strip()

    def test_every_citation_holds_what_it_claims_in_the_tree_read(self):
        result = census.current(ROOT)
        rows = result['handlers'] + result['screens']
        self.assertTrue(any(r['routes'] for r in rows) and any(r['calls'] for r in rows))
        for row in rows:
            verb = row['method'].capitalize()
            for cite in row['routes']:
                self.assertEqual(self.line(cite), cite['quote'])
                self.assertRegex(cite['quote'], r'^@(' + verb + r'|All)\(')
            for cite in row['calls']:
                self.assertEqual(self.line(cite), cite['quote'])
                if cite['kind'] == 'transport':
                    self.assertRegex(cite['quote'], r'\b(backendApi|apiClient|api)\b')
                elif cite['kind'] == 'generated':
                    self.assertIn(row['operation'], cite['quote'])
                else:
                    self.assertIn(cite['text'], cite['quote'])

    def test_no_reviewed_trace_stores_a_line_number(self):
        traces = json.loads((FOLDER / 'reviewed-traces.json').read_text())
        self.assertTrue(traces)
        for anchors in traces.values():
            for path, text in anchors:
                self.assertNotRegex(path, r':\d+$')
                self.assertTrue(text.strip())

    def test_the_citation_follows_a_moved_declaration(self):
        calls = {API: WRAP, PAGE: 'listThings();\n'}
        first = handler({CTRL: ONE, **calls})['routes'][0]['at']
        moved = handler({CTRL: '\n\n' + ONE, **calls})['routes'][0]['at']
        self.assertEqual((first, moved), (CTRL + ':3', CTRL + ':5'))


class HandlerStatus(unittest.TestCase):
    def test_call_with_no_declared_route(self):
        self.assertEqual(handler({API: WRAP})['status'], 'no_handler')

    def test_catalogued_and_uncatalogued_declarations_differ(self):
        self.assertEqual(handler({CTRL: ONE, API: WRAP})['status'], 'has_handler')
        self.assertEqual(handler({CTRL: ONE, API: WRAP}, registered=())['status'], 'declared_unregistered')

    def test_a_binding_the_portal_no_longer_calls(self):
        self.assertEqual(handler({CTRL: ONE})['status'], 'call_removed')

    def test_query_templates_and_file_constants_resolve(self):
        source = ("const BASE = '/things';\nexport function listThings(query: string) {\n"
                  "  return api.get<Page<Thing>>(`${BASE}${query ? `?${query}` : ''}`);\n}\n")
        row = handler({CTRL: ONE, API: source})
        self.assertEqual((row['status'], len(row['calls'])), ('has_handler', 1))

    def test_a_commented_decorator_is_not_a_route(self):
        source = "@Controller('things')\nexport class C {\n  // @Get()\n  list() {}\n}\n"
        self.assertEqual(handler({CTRL: source, API: WRAP})['status'], 'no_handler')

    def test_the_nearest_controller_prefix_applies(self):
        source = "@Controller('other')\nexport class A {}\n" + ONE
        self.assertEqual(handler({CTRL: source, API: WRAP})['status'], 'has_handler')


class ScreenStatus(unittest.TestCase):
    def test_no_transport_and_no_trace_is_no_call(self):
        self.assertEqual(screen({CTRL: SUPER, API: WRAP})['status'], 'no_call')

    def test_a_trace_without_a_transport_is_never_no_call(self):
        source = "export const url = (id: string) => `/things/${id}/supersede`;\n"
        self.assertEqual(screen({CTRL: SUPER, API: source})['status'], 'unchecked')

    def test_a_transport_nothing_uses_is_wrapper_only(self):
        source = "export function supersede(id: string) {\n  return backendApi.post(`/things/${id}/supersede`);\n}\n"
        self.assertEqual(screen({CTRL: SUPER, API: source})['status'], 'wrapper_only')
        used = screen({CTRL: SUPER, API: source, PAGE: 'supersede(row.id);\n'})
        self.assertEqual(used['status'], 'calls_api')

    def test_a_generated_operation_sent_by_a_used_wrapper_is_a_call(self):
        source = ("export async function supersede(id: string) {\n"
                  "  const operation = API_OPERATIONS.C_supersede;\n"
                  "  return backendApi.request({ method: operation.method, url: operation.path });\n}\n")
        row = screen({CTRL: SUPER, API: source, PAGE: 'supersede(row.id);\n'})
        self.assertEqual((row['status'], row['calls'][0]['kind']), ('calls_api', 'generated'))

    def test_a_generated_operation_nothing_sends_is_never_no_call(self):
        source = "export const gate = API_OPERATIONS.C_supersede;\n"
        self.assertEqual(screen({CTRL: SUPER, API: source})['status'], 'unchecked')

    def test_a_generic_first_segment_is_not_a_trace(self):
        operation = {'operation': 'C_cohort', 'method': 'POST', 'path': '/api/v1/academic/cohorts/{id}/supersede'}
        sources = {CTRL: "@Controller('academic/cohorts')\nexport class C {\n  @Post(':id/supersede')\n  s() {}\n}\n",
                   API: "export const url = (id: string) => `/academic/assessment-policies/${id}/supersede`;\n"}
        self.assertEqual(run(sources, operations=[operation])['screens'][0]['status'], 'no_call')

    def test_a_removed_route_is_said_so(self):
        self.assertEqual(screen({API: WRAP})['status'], 'operation_removed')


class ReviewedTrace(unittest.TestCase):
    TRACES = {'C_supersede': [[API, "const action = 'supersede'"], [PAGE, 'send(action)']]}
    SOURCES = {CTRL: SUPER, API: "const action = 'supersede';\n", PAGE: 'send(action);\n'}

    def test_all_traced_texts_present(self):
        self.assertEqual(screen(self.SOURCES, self.TRACES)['status'], 'calls_api')

    def test_one_traced_text_gone(self):
        sources = {**self.SOURCES, PAGE: 'nothing();\n'}
        self.assertEqual(screen(sources, self.TRACES)['status'], 'unchecked')


class Unreadable(unittest.TestCase):
    def test_unresolved_prefix_and_method_path_are_listed(self):
        source = "@Controller(BASE)\nexport class A {}\n@Controller('x')\nexport class B {\n  @Get(ROUTE)\n  g() {}\n}\n"
        listed = run({CTRL: source})['unreadable']
        self.assertEqual([item.split(' ', 1)[0] for item in listed], [CTRL + ':1', CTRL + ':5'])

    def test_a_dynamic_action_segment_is_unchecked(self):
        routes = "@Controller('things')\nexport class C {\n  @Post(':id/approve')\n  a() {}\n  @Post(':id/reject')\n  r() {}\n}\n"
        source = "export function act(id: string, action: string) {\n  return api.post(`/things/${id}/${action}`);\n}\n"
        row = handler({CTRL: routes, API: source}, binding='POST /api/v1/things/:param/:param')
        self.assertEqual(row['status'], 'unchecked')


class Dispatch(unittest.TestCase):
    def test_every_job_derived_from_a_covered_row_has_a_verdict(self):
        result = census.current(ROOT)
        jobs = json.loads((FOLDER / 'jobs.json').read_text())['jobs']
        covered = {r['operation'] for r in result['screens']} | {r['binding'] for r in result['handlers']}
        derived = {j['id'] for j in jobs if re.sub(r'^(Trace portal reachability for|Resolve portal binding) ',
                                                   '', j['title']) in covered}
        self.assertTrue(derived)
        self.assertEqual(set(result['dispatch']), derived)
        self.assertLessEqual(set(result['dispatch'].values()), VERDICT)

    def test_verdicts_follow_the_status(self):
        jobs = [{'id': 'J1', 'title': 'Resolve portal binding GET /api/v1/things'}]
        for sources, verdict in (({API: WRAP}, 'still_open'), ({CTRL: ONE}, 'gone'),
                                 ({CTRL: ONE, API: WRAP}, 'do_not_build')):
            result = run(sources, bindings=['GET /api/v1/things'], jobs=jobs,
                         registered=[('GET', '/api/v1/things')])
            self.assertEqual(result['dispatch'], {'J1': verdict})


PORTAL = {
    'tsconfig.json': '{"compilerOptions": {"jsx": "preserve", "module": "esnext", "moduleResolution": "bundler",'
                     ' "target": "es2022"}, "include": ["src"]}',
    'src/api.ts': ("export function used() {\n  return api.get('/used');\n}\n"
                   "export function unused() {\n  return api.get('/unused');\n}\n"
                   "export const things = {\n  shown: () => api.get('/shown'),\n"
                   "  hidden: () => api.get('/hidden'),\n};\n"),
    'src/hooks.ts': ("export function useThings() {\n  const kept = () => api.get('/kept');\n"
                     "  const dropped = () => api.get('/dropped');\n  const other = () => api.get('/other');\n"
                     "  const inner = () => api.get('/inner');\n  inner();\n"
                     "  return { kept, dropped, renamed: other };\n}\n"),
    'src/barrel.ts': "export { unused, used } from './api';\n",
    'src/main.tsx': ("import App from './App';\nimport { things } from './api';\n"
                     "things.shown();\nApp();\n"),
    'src/App.tsx': ("import { used } from './barrel';\nimport { useThings } from './hooks';\nconst Lazy = () => import('./Lazy');\n"
                    "export default function App() {\n  used();\n  const { kept } = useThings();\n  kept();\n  return Lazy;\n}\n"),
    'src/Lazy.tsx': "export default function Lazy() {\n  return api.get('/lazy');\n}\n",
    'src/Orphan.tsx': "export function Orphan() {\n  return api.get('/orphan');\n}\n",
    'src/Orphan.test.tsx': "import { Orphan } from './Orphan';\nimport { unused } from './api';\nOrphan();\nunused();\n",
}


class Reach(unittest.TestCase):
    JOBS = [{'id': 'J1', 'title': 'Resolve portal binding GET /api/v1/things'},
            {'id': 'J2', 'title': 'Trace portal reachability for C_supersede'}]

    def rows(self, sources, reached):
        earlier = {'bindings': ['GET /api/v1/things'], 'operations': [SUPERSEDE], 'jobs': self.JOBS}
        answer = lambda cites: {at: {'reached': reached, 'dead_ends': [] if reached else ['x#y']} for at in cites}
        return census.classify(sources, earlier, set(), {}, answer)

    def test_an_unreached_call_is_neither_built_nor_still_open(self):
        source = ("export function listThings() {\n  return backendApi.get('/things');\n}\n"
                  "export function supersede(id: string) {\n  return backendApi.post(`/things/${id}/supersede`);\n}\n")
        result = self.rows({CTRL: SUPER, API: source, PAGE: 'supersede(row.id);\n'}, False)
        self.assertEqual(result['dispatch'], {'J1': 'check_by_hand', 'J2': 'check_by_hand'})
        for row in result['handlers'] + result['screens']:
            self.assertEqual((row.get('reached'), row.get('dead_ends')), (False, ['x#y']))

    def test_a_reached_call_keeps_its_verdict(self):
        source = "export function supersede(id: string) {\n  return backendApi.post(`/things/${id}/supersede`);\n}\n"
        result = self.rows({CTRL: SUPER, API: source + WRAP, PAGE: 'supersede(row.id);\n'}, True)
        self.assertEqual(result['dispatch'], {'J1': 'still_open', 'J2': 'do_not_build'})
        self.assertIs(result['screens'][0].get('reached'), True)

    def test_references_from_the_entry_point_decide_reached(self):
        with tempfile.TemporaryDirectory() as temp:
            for name, text in PORTAL.items():
                path = Path(temp, 'apps/portal', name)
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text)
            lines = {'used': 'src/api.ts:2', 'unused': 'src/api.ts:5', 'shown': 'src/api.ts:8',
                     'hidden': 'src/api.ts:9', 'lazy': 'src/Lazy.tsx:2', 'orphan': 'src/Orphan.tsx:2',
                     'kept': 'src/hooks.ts:2', 'dropped': 'src/hooks.ts:3', 'renamed': 'src/hooks.ts:4',
                     'inner': 'src/hooks.ts:5'}
            answer = census.reach(Path(temp), ['apps/portal/' + at for at in lines.values()])
        got = {name: answer.get('apps/portal/' + at, {}).get('reached') for name, at in lines.items()}
        self.assertEqual(got, {'used': True, 'unused': False, 'shown': True, 'hidden': False,
                               'lazy': True, 'orphan': False,
                               'kept': True, 'dropped': False, 'renamed': False, 'inner': True})

    def test_every_row_with_a_call_says_whether_it_is_reached(self):
        result = census.current(ROOT)
        rows = result['handlers'] + result['screens'] + result['new_missing']
        self.assertTrue(any(r.get('reached') is True for r in rows))
        for row in rows:
            if row.get('calls') or row.get('at'):
                self.assertIsInstance(row.get('reached'), bool, row['binding'])
            if row.get('reached') is False:
                self.assertTrue(row.get('dead_ends'), row['binding'])


if __name__ == '__main__':
    unittest.main()
