"""Which tables does product code insert into? Static reading of source text (spec.md W-1..W-8)."""
import re

import picked_reader
import read_tree
import sql_reader

SCHEMA = 'backend/prisma/schema.prisma'
TEST = re.compile(r'(?:^|/)(?:tests?|testing|__tests__|__fixtures__|fixtures)/|\.(?:spec|test|fixture|mock)\.'
                  r'|spec-helper|test-helper|pglite-runner|repo-contract|\.spec-|preflight|-contract\.mjs|smoke|e2e')
CALL = re.compile(r'([\w$]+|\))\s*\??\.\s*(\w+)\s*\??\.\s*'
                  r'(createManyAndReturn|createMany|create|upsert|updateManyAndReturn|updateMany|update)\s*(?=[(<])')
HANDLE = re.compile(r'prisma|tx$|trx$|^(?:db|client|transaction)$', re.I)
HANDED = re.compile(r'\b(?:prisma|tx|trx|db)\s*\.\s*(\w+)\b(?![\w$]|\s*[?.(\[<])')
NESTED = re.compile(r'\b(\w+)\s*:\s*\{\s*(?:create|createMany|connectOrCreate|upsert)\s*:')
FROM = re.compile(r"""\.from\(\s*(?:['"](\w+)['"]|([A-Z_a-z]\w*))\s*\)\s*\.\s*(insert|upsert|update)\s*\(""")


def kind(path):
    """product, migration, script or test; None for a file this census does not read."""
    code = path.endswith(('.ts', '.mjs', '.js', '.cjs', '.py', '.sh', '.sql'))
    if path.startswith('supabase/migrations/') and '/tests/' not in path:
        return 'migration' if path.endswith('.sql') else None
    if not code or not path.startswith(('backend/src/', 'backend/scripts/', 'supabase/', 'scripts/', 'deploy/')):
        return None
    if TEST.search(path):
        return 'test'
    if path.startswith(('backend/src/', 'supabase/functions/')):
        return 'product' if path.endswith('.ts') else None
    return 'script' if path.startswith(('scripts/', 'deploy/', 'backend/scripts/')) else None


def models(schema):
    found = {}
    for m in re.finditer(r'^model\s+(\w+)\s*\{([\s\S]*?)^\}', schema, re.M):
        mapped = re.search(r'@@map\("([^"]+)"\)', m[2])
        namespace = re.search(r'@@schema\("([^"]+)"\)', m[2])
        found[m[1]] = {'table': mapped[1] if mapped else m[1], 'schema': namespace[1] if namespace else 'public',
                       'body': m[2]}
    relations = {}
    for name, model in found.items():
        for field, target in re.findall(r'^\s+(\w+)\s+(\w+)(?:\[\]|\?)?(?:\s|$)', model['body'], re.M):
            if target in found:
                relations.setdefault(field, set()).add((name, target))
    return found, relations


class Facts:
    def __init__(self, known, relations):
        self.known, self.relations, self.rows = known, relations, {}
        self.by_table = {}
        for name, model in known.items():
            self.by_table.setdefault(model['table'], []).append(name)

    def add(self, name, slot, path, source, pos, why):
        entry = {**read_tree.cite(path, source, pos), 'why': why}
        row = self.rows.setdefault(name, {'writers': [], 'doubts': [], 'beside': []})
        if len(row[slot]) < 4 and entry not in row[slot]:
            row[slot].append(entry)


def read_code(facts, path, source, role):
    """Delegate, nested, raw SQL and edge-client writes in one TypeScript or script file."""
    code, written = read_tree.mask(source) if not path.endswith(('.py', '.sh', '.sql')) else source, set()

    def note(name, pos, inserting, why):
        if role == 'test':
            if inserting:
                facts.add(name, 'beside', path, source, pos, 'test code')
        elif not inserting:
            facts.add(name, 'beside', path, source, pos, 'update only')
        elif role == 'script':
            facts.add(name, 'doubts', path, source, pos, 'script insert')
        else:
            facts.add(name, 'writers', path, source, pos, why)

    for m in CALL.finditer(code):
        if m[2] not in facts.known:
            continue
        written.add(m[2])
        inserting = not m[3].startswith('update')
        handle = HANDLE.search(m[1]) or m[1] == ')' and re.search(r'prisma|\btx\b', code[max(0, m.start() - 80):m.start()])
        if handle:
            note(m[2], m.start(2), inserting, m[3])
        elif inserting and role == 'product':
            facts.add(m[2], 'doubts', path, source, m.start(2), 'same method on something that is not a database handle')
    constants = dict(re.findall(r"""\bconst\s+(\w+)\s*=\s*['"](\w+)['"]""", code))
    for m in FROM.finditer(code):
        for name in facts.by_table.get(m[1] or constants.get(m[2]), []):
            written.add(name)
            note(name, m.start(), m[3] != 'update', 'edge client ' + m[3])
    for table, pos, inserting in sql_reader.statements(code):
        for name in facts.by_table.get(table, []):
            written.add(name)
            note(name, pos, inserting, 'SQL insert')
    if role != 'product':
        return
    for m in NESTED.finditer(code):
        pairs = facts.relations.get(m[1], set())
        parents = {target for parent, target in pairs if parent in written}
        for target in parents:
            note(target, m.start(), True, 'nested under a parent this file writes')
        targets = {target for _, target in pairs}
        if not parents and len(targets) == 1:
            facts.add(targets.pop(), 'doubts', path, source, m.start(), 'nested create, no parent write in this file')
    for m in HANDED.finditer(code):
        if m[1] in facts.known:
            facts.add(m[1], 'doubts', path, source, m.start(), 'delegate handed on as a value')
    for m in sql_reader.INTERPOLATED.finditer(code):
        for name, model in facts.known.items():
            if re.search(r'\b' + re.escape(model['table']) + r'\b', code):
                facts.add(name, 'doubts', path, source, m.start(), 'interpolated insert target in a file naming it')


def tables(sources, names, traces=None):
    known, relations = models(sources.get(SCHEMA, ''))
    facts = Facts(known, relations)
    product = {}
    for path, source in sources.items():
        role = kind(path)
        if role in ('product', 'script', 'test'):
            read_code(facts, path, source, role)
        if role == 'product':
            product[path] = read_tree.mask(source)
    sql_reader.migrations(facts, {p: s for p, s in sources.items() if kind(p) == 'migration'}, list(product.values()))
    picked_reader.doubts(facts, sources, product)
    for name, anchors in (traces or {}).items():
        cites = picked_reader.reviewed(anchors, sources, product)
        if cites:
            facts.rows.setdefault(name, {'writers': [], 'doubts': [], 'beside': []})['writers'] += cites
    result = {}
    for name in names:
        row = facts.rows.get(name, {'writers': [], 'doubts': [], 'beside': []})
        note = None
        if name not in known:
            verdict, note = 'could_not_tell', 'not a model in the schema'
        elif row['writers']:
            verdict = 'writer_exists'
        elif row['doubts']:
            verdict = 'could_not_tell'
        elif known[name]['schema'] == 'auth':
            verdict, note = 'could_not_tell', 'auth schema: the provider owns this store'
        else:
            verdict = 'no_writer'
        result[name] = {'result': verdict, 'note': note, **row}
    return result
