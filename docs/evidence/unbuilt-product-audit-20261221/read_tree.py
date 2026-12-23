"""Read route declarations and portal transports out of source text. No product imports."""
import re

VERBS = 'Get|Post|Put|Patch|Delete|Head|Options|All'
STRINGS = r"""('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|(/\*[\s\S]*?\*/|//[^\n]*)"""
TRANSPORT = re.compile(r'\b(?:backendApi|apiClient|api)\s*\.\s*(get|post|put|patch|delete)\b')
TOP_LEVEL = re.compile(r'^(?:export\s+)?(?:default\s+)?(?:(?:async\s+)?function\s+(\w+)|const\s+(\w+)\b)', re.M)
QUERY = re.compile(r'\?|query|qs\b|params?\b|search|filter|suffix', re.I)
SENDS = re.compile(r'\b(?:backendApi|apiClient|api)\s*\.\s*(?:request|get|post|put|patch|delete)\b')
GENERATED = re.compile(r'\b(?:API_OPERATIONS|operations)\.([A-Z]\w*_\w+)\b')


def mask(source):
    """Blank comments, keeping offsets and string literals."""
    return re.sub(STRINGS, lambda m: m[1] if m[1] is not None else re.sub(r'[^\n]', ' ', m[2]), source)


def cite(path, source, pos):
    number = source.count('\n', 0, pos) + 1
    return {'at': f'{path}:{number}', 'quote': source.split('\n')[number - 1].strip()}


def segments(path):
    path = re.sub(r'\$\{[^}]*\}|\{[^}]*\}|:[A-Za-z_]\w*', ':param', path)
    return tuple(path.strip('/').split('/'))


def routes(sources):
    found, unreadable = [], []
    for path, source in sources.items():
        if not path.startswith('backend/'):
            continue
        code, prefixes = mask(source), []
        for m in re.finditer(r'@Controller\(', code):
            literal = re.match(r"""\s*(?:(['"`])([^'"`$]*)\1\s*,?\s*)?\)""", code[m.end():])
            prefixes.append((m.start(), (literal[2] or '') if literal else None))
            if not literal:
                unreadable.append(cite(path, source, m.start())['at'] + ' controller prefix is not a literal')
        for m in re.finditer(r'@(' + VERBS + r')\(', code):
            earlier = [prefix for pos, prefix in prefixes if pos < m.start()]
            if not earlier:
                continue
            literal = re.match(r"""\s*(?:(['"`])([^'"`$]*)\1\s*)?\)""", code[m.end():])
            if not literal:
                unreadable.append(cite(path, source, m.start())['at'] + ' route path is not a literal')
            elif earlier[-1] is not None:
                parts = [p.strip('/') for p in ('api/v1', earlier[-1], literal[2] or '') if p.strip('/')]
                found.append({'method': m[1].upper(), 'segments': segments('/'.join(parts)),
                              'cite': cite(path, source, m.start())})
    return found, unreadable


def literal_at(code, pos):
    """The string literal starting at pos, template expressions included."""
    quote, index, depth = code[pos:pos + 1], pos + 1, 0
    if quote not in ("'", '"', '`'):
        return None
    while index < len(code):
        if code[index] == '\\':
            index += 2
            continue
        if quote == '`' and code.startswith('${', index):
            depth, index = depth + 1, index + 2
            continue
        if depth and code[index] in '{}':
            depth += 1 if code[index] == '{' else -1
        elif code[index] == quote and not depth:
            return code[pos + 1:index]
        index += 1
    return None


def template_segments(template):
    """Segments of a portal URL template; ':dyn' marks a part that cannot be read."""
    expressions, plain, index = [], '', 0
    while index < len(template):
        if template.startswith('${', index):
            end, depth = index + 2, 1
            while end < len(template) and depth:
                depth += {'{': 1, '}': -1}.get(template[end], 0)
                end += 1
            expressions.append(template[index + 2:end - 1])
            plain, index = plain + '\0', end
        else:
            plain, index = plain + template[index], index + 1
    parts = plain.split('?')[0].strip('/').split('/')
    last = parts[-1]
    if len(last) > 1 and last.endswith('\0') and QUERY.search(expressions[plain.split('?')[0].count('\0') - 1]):
        parts[-1] = last[:-1]
    parts = [':param' if p == '\0' else ':dyn' if '\0' in p else p for p in parts]
    return tuple(parts if parts[:2] == ['api', 'v1'] else ['api', 'v1', *parts])


def open_paren(code, pos):
    """Position of the first argument after an optional generic list, else None."""
    rest = re.compile(r'\s*').match(code, pos).end()
    if code[rest:rest + 1] == '<':
        depth, rest = 1, rest + 1
        while rest < len(code) and depth:
            depth += {'<': 1, '>': -1}.get(code[rest], 0) if code[rest - 1] != '=' else 0
            rest += 1
    opened = re.compile(r'\s*\(\s*').match(code, rest)
    return opened.end() if opened else None


def owner_of(code, pos):
    """The top-level function or const that holds this position."""
    owners = [d[1] or d[2] for d in TOP_LEVEL.finditer(code) if d.start() < pos]
    return owners[-1] if owners else None


def generated(sources):
    """operation name -> references in portal files that also send requests."""
    found = {}
    for path, source in sources.items():
        if not path.startswith('apps/portal/'):
            continue
        code = mask(source)
        if not SENDS.search(code):
            continue
        for m in GENERATED.finditer(code):
            found.setdefault(m[1], []).append({'file': path, 'owner': owner_of(code, m.start()),
                                               'cite': {**cite(path, source, m.start()), 'kind': 'generated'}})
    return found


def transports(sources):
    found = []
    for path, source in sources.items():
        if not path.startswith('apps/portal/'):
            continue
        code = mask(source)
        constants = {m[1]: m[3] for m in re.finditer(r"""\bconst\s+(\w+)\s*=\s*(['"`])([^\n]*?)\2""", code)}
        for m in TRANSPORT.finditer(code):
            start = open_paren(code, m.end())
            template = None if start is None else literal_at(code, start)
            if template is None:
                continue
            for name, value in constants.items():
                template = template.replace('${' + name + '}', value)
            if not template.startswith('/'):
                continue
            found.append({'method': m[1].upper(), 'segments': template_segments(template), 'file': path,
                          'owner': owner_of(code, m.start()),
                          'cite': {**cite(path, source, m.start()), 'kind': 'transport'}})
    return found
