"""Acceptance tests for the table-writer and grant rows of spec.md: python3 -B test_stores.py"""
import json
import os
import re
import subprocess
import sys
import unittest
from pathlib import Path

FOLDER = Path(__file__).resolve().parent
ROOT = FOLDER.parents[2]
sys.path.insert(0, str(FOLDER))
import stores  # noqa: E402

SERVICE = 'backend/src/kit/kit.service.ts'
EDGE = 'supabase/functions/kit/index.ts'
SCHEMA = 'backend/prisma/schema.prisma'
MIGRATION = 'supabase/migrations/20260101000000_kit.sql'
CATALOGUE = 'backend/src/auth/role-grants/first-school-role.catalogue.ts'
ADAPTERS = 'backend/src/auth/role-grants/role-grant-module-adapters.ts'
VOCABULARY = 'backend/src/common/capabilities/tenancy-lifecycle.capabilities.ts'
RESEARCH = 'backend/src/common/capabilities/research-supervision.capabilities.ts'
MODULE = 'backend/src/tenancy-lifecycle/tenancy-lifecycle.module.ts'
MODELS = ('model boxes {\n  id String\n  items kit_items[]\n  @@schema("public")\n}\n'
          'model kit_items {\n  id String\n  @@map("kit_item_rows")\n  @@schema("public")\n}\n'
          'model sessions {\n  id String\n  @@schema("auth")\n}\n')


def table(sources, name='kit_items'):
    return stores.writer_reader.tables({SCHEMA: MODELS, **sources}, [name])[name]


def result(text, path=SERVICE, name='kit_items'):
    return table({path: text}, name)['result']


class Coverage(unittest.TestCase):
    def test_every_covered_table_appears_once_with_a_closed_result(self):
        wanted = json.loads((FOLDER / 'store-rows.json').read_text())
        found = stores.current(ROOT)
        self.assertEqual([r['model'] for r in found['writers']], [r['model'] for r in wanted['writers']])
        self.assertEqual([r['capability'] for r in found['grants']], [r['capability'] for r in wanted['grants']])
        self.assertLessEqual({r['result'] for r in found['writers']},
                             {'writer_exists', 'no_writer', 'could_not_tell'})
        self.assertLessEqual({r['result'] for r in found['grants']},
                             {'grant_path', 'no_grant_path', 'could_not_tell'})

    def test_a_table_gone_from_the_schema_is_not_guessed(self):
        self.assertEqual(table({}, 'dropped')['result'], 'could_not_tell')

    def test_every_citation_holds_its_quote_in_the_tree_read(self):
        found = stores.current(ROOT)
        cites = [c for r in found['writers'] for key in ('writers', 'doubts', 'beside') for c in r[key]]
        cites += [c for r in found['grants'] for c in r['cites']]
        self.assertTrue(cites)
        for cite in cites:
            path, number = cite['at'].rsplit(':', 1)
            self.assertEqual((ROOT / path).read_text(errors='replace').split('\n')[int(number) - 1].strip(),
                             cite['quote'])


class Delegate(unittest.TestCase):
    def test_every_inserting_method_on_a_handle_is_a_writer(self):
        for call in ('this.prisma.kit_items.create(x)', 'tx.kit_items.createMany(x)',
                     'await this.prisma.kit_items\n  .upsert(x)', 'db.kit_items.createManyAndReturn(x)'):
            self.assertEqual(result(call), 'writer_exists', call)

    def test_the_same_method_on_something_else_is_not_guessed(self):
        self.assertEqual(result('this.catalogue.kit_items.create(x)'), 'could_not_tell')


class Nested(unittest.TestCase):
    def test_nested_create_beside_a_parent_write(self):
        source = 'tx.boxes.create({ data: { items: { create: [row] } } })'
        self.assertEqual(result(source), 'writer_exists')

    def test_nested_create_with_no_parent_write(self):
        self.assertEqual(result('return { items: { create: [row] } };'), 'could_not_tell')


class Sql(unittest.TestCase):
    def test_insert_into_the_mapped_table(self):
        self.assertEqual(result('$queryRaw`INSERT INTO public."kit_item_rows" (id) VALUES (1)`'), 'writer_exists')

    def test_the_model_name_is_not_the_table_name(self):
        self.assertEqual(result('$queryRaw`INSERT INTO kit_items (id) VALUES (1)`'), 'no_writer')

    def test_edge_function_insert(self):
        self.assertEqual(result("await client.from('kit_item_rows')\n  .upsert(row);", EDGE), 'writer_exists')

    def test_edge_insert_into_a_table_held_in_a_constant(self):
        source = "const ITEMS = 'kit_item_rows';\nawait client.from(ITEMS).insert(row);"
        self.assertEqual(result(source, EDGE), 'writer_exists')


class Functions(unittest.TestCase):
    BODY = ('CREATE OR REPLACE FUNCTION public.add_item() RETURNS void AS $$\nBEGIN\n'
            '  INSERT INTO public.kit_item_rows (id) VALUES (1);\nEND $$ LANGUAGE plpgsql;\n')

    def test_called_by_product_code(self):
        row = table({MIGRATION: self.BODY, SERVICE: '$queryRaw`SELECT public.add_item()`'})
        self.assertEqual(row['result'], 'writer_exists')

    def test_run_by_a_trigger(self):
        trigger = 'CREATE TRIGGER t AFTER INSERT ON boxes FOR EACH ROW EXECUTE FUNCTION public.add_item();\n'
        self.assertEqual(table({MIGRATION: self.BODY + trigger})['result'], 'writer_exists')

    def test_neither_called_nor_triggered(self):
        self.assertEqual(table({MIGRATION: self.BODY})['result'], 'could_not_tell')


class Indirect(unittest.TestCase):
    def test_a_delegate_handed_on(self):
        self.assertEqual(result('allocate(tx.kit_items, draft);'), 'could_not_tell')

    def test_an_interpolated_target_in_a_file_that_names_the_table(self):
        source = "const target = 'kit_item_rows';\n$executeRaw`INSERT INTO ${target} VALUES (1)`"
        self.assertEqual(result(source), 'could_not_tell')

    def test_a_read_is_not_a_handover(self):
        self.assertEqual(result('await tx.kit_items.findMany();'), 'no_writer')


class PickedByName(unittest.TestCase):
    PICKER = 'backend/src/kit/kit-grant.helper.ts'
    CALLER = 'backend/src/kit/kit.service.ts'
    SOURCES = {PICKER: 'const table = (tx as unknown as Record<string, T>)[name];\nawait table.create(row);\n',
               CALLER: "import { append } from './kit-grant.helper';\nappend(tx, { table: 'kit_items' });\n"}
    TRACE = {'kit_items': [[PICKER, 'await table.create(row);'], [CALLER, "table: 'kit_items'"]]}

    def row(self, sources, reviewed=None):
        return stores.writer_reader.tables({SCHEMA: MODELS, **sources}, ['kit_items'], reviewed)['kit_items']

    def test_a_table_named_to_a_picker_is_not_guessed(self):
        self.assertEqual(self.row(self.SOURCES)['result'], 'could_not_tell')

    def test_a_reviewed_trace_makes_it_a_writer(self):
        self.assertEqual(self.row(self.SOURCES, self.TRACE)['result'], 'writer_exists')

    def test_a_trace_with_one_text_gone_does_not(self):
        sources = {**self.SOURCES, self.PICKER: self.SOURCES[self.PICKER].replace('await table.create(row);', '')
                   + 'table.create(other);\n'}
        self.assertEqual(self.row(sources, self.TRACE)['result'], 'could_not_tell')

    def test_a_backup_restore_is_not_a_writer(self):
        source = ("const model = (tx as unknown as Record<string, M>)[table];\nawait model.createMany({ data });\n"
                  "const TABLES = ['kit_items'];\n")
        self.assertEqual(self.row({'backend/src/backup/backup-restore.service.ts': source})['result'], 'no_writer')


class NotWriters(unittest.TestCase):
    def test_updates_seeds_and_tests_are_recorded_and_do_not_count(self):
        row = table({SERVICE: 'tx.kit_items.update(x)', MIGRATION: 'INSERT INTO kit_item_rows VALUES (1);\n',
                     'backend/src/kit/kit.spec.ts': 'tx.kit_items.create(x)',
                     'backend/src/kit/testing/seed.ts': 'tx.kit_items.create(x)',
                     SERVICE.replace('.service', '.commented'): '// tx.kit_items.create(x)'})
        self.assertEqual(row['result'], 'no_writer')
        self.assertEqual(sorted(c['why'] for c in row['beside']), ['migration seed', 'test code', 'test code', 'update only'])

    def test_a_script_insert_is_not_guessed(self):
        self.assertEqual(result('await prisma.kit_items.create(x)', 'scripts/release/record.mjs'), 'could_not_tell')


class Provider(unittest.TestCase):
    def test_an_auth_table_nothing_writes(self):
        self.assertEqual(result('', name='sessions'), 'could_not_tell')

    def test_an_auth_table_product_code_writes(self):
        self.assertEqual(result('tx.sessions.create(x)', name='sessions'), 'writer_exists')


def grant(capability, sources, written='no_writer'):
    return stores.grant_reader.grants(sources, [capability], written)[0]['result']


TREE = {CATALOGUE: "export const ROLE_CAPABILITIES = Object.freeze({\n  school_administrator: ['BP-ONE-001'],\n});\n",
        ADAPTERS: "export const TENANCY_LIFECYCLE_LIST_A = Object.freeze({\n  'school.open': 'BP-ONE-001',\n});\n",
        VOCABULARY: "export const C = ['school.open', 'school.rename'];\n",
        MODULE: 'providers: [{\n  provide: TENANCY_LIFECYCLE_GRANTS,\n  useExisting: RoleGrantTenancyLifecycleGrants,\n}]\n',
        RESEARCH: "export const R = ['research.ethics.approve'];\n"}


class RoleHeld(unittest.TestCase):
    def test_a_held_capability(self):
        sources = {**TREE, VOCABULARY: "export const C = ['BP-ONE-001'];\n"}
        self.assertEqual(grant('BP-ONE-001', sources), 'grant_path')


class ClosedMap(unittest.TestCase):
    def test_mapped_and_missing(self):
        self.assertEqual(grant('school.open', TREE), 'grant_path')
        self.assertEqual(grant('school.rename', TREE), 'no_grant_path')

    def test_mapped_to_an_operation_no_role_holds(self):
        sources = {**TREE, CATALOGUE: 'export const ROLE_CAPABILITIES = Object.freeze({\n});\n'}
        self.assertEqual(grant('school.open', sources), 'no_grant_path')

    def test_a_rebound_module_is_not_guessed(self):
        sources = {**TREE, MODULE: TREE[MODULE].replace('RoleGrantTenancyLifecycleGrants', 'OtherGrants')}
        self.assertEqual(grant('school.rename', sources), 'could_not_tell')


class ResearchStore(unittest.TestCase):
    def test_follows_the_writer_of_the_grant_table(self):
        self.assertEqual(grant('research.ethics.approve', TREE, 'no_writer'), 'no_grant_path')
        self.assertEqual(grant('research.ethics.approve', TREE, 'writer_exists'), 'grant_path')
        self.assertEqual(grant('research.ethics.approve', TREE, 'could_not_tell'), 'could_not_tell')


class Undeclared(unittest.TestCase):
    def test_a_capability_no_vocabulary_declares(self):
        self.assertEqual(grant('school.vanished', TREE), 'could_not_tell')


class Dispatch(unittest.TestCase):
    def test_every_job_for_a_covered_row_has_a_verdict(self):
        found = stores.current(ROOT)
        names = {r['model'] for r in found['writers']} | {r['capability'] for r in found['grants']}
        jobs = json.loads((FOLDER / 'jobs.json').read_text())['jobs']
        wanted = set()
        for job in jobs:
            words = re.sub(r'^(Supply the governed|Resolve external ownership of|Provide approved authority for) ', '',
                           job['title'])
            if words != job['title'] and words.split(' ')[0] in names:
                wanted.add(job['id'])
        self.assertTrue(wanted)
        self.assertEqual(set(found['dispatch']), wanted)
        self.assertLessEqual(set(found['dispatch'].values()), {'do_not_build', 'still_open', 'check_by_hand'})


class SameBytes(unittest.TestCase):
    def test_the_hash_seed_does_not_change_the_output(self):
        program = 'import json, stores; print(json.dumps(stores.current(stores.FOLDER.parents[2])))'
        outputs = {subprocess.check_output([sys.executable, '-B', '-c', program], cwd=FOLDER, text=True,
                                           env={**os.environ, 'PYTHONHASHSEED': seed}) for seed in '0123'}
        self.assertEqual(len(outputs), 1)


if __name__ == '__main__':
    unittest.main()
