"""Does a capability have a grant path? Static reading of source text (spec.md G-1..G-4)."""
import re

import read_tree

CATALOGUE = 'backend/src/auth/role-grants/first-school-role.catalogue.ts'
ADAPTERS = 'backend/src/auth/role-grants/role-grant-module-adapters.ts'
VOCABULARY = re.compile(r'^backend/src/common/capabilities/([\w-]+)\.capabilities\.ts$')
# vocabulary file -> (closed map, binding token, the adapter that reads the role-grant store)
CLOSED = {'tenancy-lifecycle': ('TENANCY_LIFECYCLE_LIST_A', 'TENANCY_LIFECYCLE_GRANTS',
                                'RoleGrantTenancyLifecycleGrants'),
          'cohort-profiles': ('COHORT_PROFILES_LIST_A', 'COHORT_PROFILE_CAPABILITY_GRANTS',
                              'RoleGrantCohortProfilesGrants')}


def quoted(path, source, text, start=0, end=None):
    """Citation of the first quoted literal in a span, comments ignored."""
    m = re.compile(r"""['"]""" + re.escape(text) + r"""['"]""").search(read_tree.mask(source), start,
                                                                     len(source) if end is None else end)
    return (read_tree.cite(path, source, m.start()), m.start()) if m else (None, None)


def block(source, name):
    """Span of `export const NAME ... = Object.freeze({ ... \\n});`."""
    start = source.find('export const ' + name)
    end = source.find('\n});', start)
    return (start, end) if start >= 0 and end > start else (0, 0)


def held(sources, capability):
    source = sources.get(CATALOGUE, '')
    start, end = block(source, 'ROLE_CAPABILITIES')
    return quoted(CATALOGUE, source, capability, start, end)[0] if end else None


def bindings(sources, token):
    found = []
    for path, source in sources.items():
        if path.endswith('.module.ts'):
            code = read_tree.mask(source)
            for m in re.finditer(r'provide:\s*' + token + r'\s*,\s*use(?:Existing|Class|Value|Factory):\s*(\w+)', code):
                found.append((m[1], read_tree.cite(path, source, m.start())))
    return found


def closed_map(sources, capability, vocabulary):
    name, token, adapter = CLOSED[vocabulary]
    source = sources.get(ADAPTERS, '')
    start, end = block(source, name)
    cite, pos = quoted(ADAPTERS, source, capability, start, end) if end else (None, None)
    if cite:
        operation = re.compile(r"""['"]\s*:\s*['"]([^'"]+)['"]""").search(source, pos + len(capability))
        role = operation and held(sources, operation[1])
        return ('grant_path', [cite, role]) if role else ('no_grant_path', [cite])
    bound = bindings(sources, token)
    if not end or not bound:
        return 'could_not_tell', []
    result = 'no_grant_path' if all(used == adapter for used, _ in bound) else 'could_not_tell'
    return result, [read_tree.cite(ADAPTERS, source, start)] + [c for _, c in bound]


def decide(sources, capability, research_store):
    declared = [(m[1], quoted(path, source, capability)[0]) for path, source in sources.items()
                if (m := VOCABULARY.match(path))]
    declared = [(vocabulary, cite) for vocabulary, cite in declared if cite]
    if not declared:
        return 'could_not_tell', []
    vocabulary, declaration = declared[0]
    role = held(sources, capability)
    if role:
        return 'grant_path', [declaration, role]
    if vocabulary in CLOSED:
        result, cites = closed_map(sources, capability, vocabulary)
    elif vocabulary == 'research-supervision':
        result = {'writer_exists': 'grant_path', 'no_writer': 'no_grant_path'}.get(research_store, 'could_not_tell')
        cites = []
    else:
        result, cites = 'could_not_tell', []
    return result, [declaration] + cites


def grants(sources, capabilities, research_store):
    rows = []
    for capability in capabilities:
        result, cites = decide(sources, capability, research_store)
        rows.append({'capability': capability, 'result': result, 'cites': cites})
    return rows
