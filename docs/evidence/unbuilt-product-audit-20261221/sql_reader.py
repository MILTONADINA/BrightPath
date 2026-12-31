"""SQL write statements, database functions, their callers and triggers."""
import re

NAME = r'(?:"?\w+"?\s*\.\s*)?"?(\w+)"?'
INSERT = re.compile(r'\bINSERT\s+INTO\s+' + NAME, re.I)
UPDATE = re.compile(r'\bUPDATE\s+(?:ONLY\s+)?' + NAME + r'(?:\s+(?:AS\s+)?\w+)?\s+SET\b', re.I)
INTERPOLATED = re.compile(r'\bINSERT\s+INTO\s+\$\{', re.I)
DYNAMIC = re.compile(r"""\bINSERT\s+INTO\s+(?:%|'\s*\|\|)""", re.I)
FUNCTION = re.compile(r'\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:FUNCTION|PROCEDURE)\s+' + NAME + r'\s*\(', re.I)
TRIGGER = re.compile(r'\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:CONSTRAINT\s+)?TRIGGER\b[^;]*?\bEXECUTE\s+'
                     r'(?:FUNCTION|PROCEDURE)\s+' + NAME, re.I)


def statements(code):
    """(table, position, inserting) for each write statement in the text."""
    for m in INSERT.finditer(code):
        yield m[1], m.start(), True
    for m in UPDATE.finditer(code):
        yield m[1], m.start(), False


def functions(code):
    """(name, body start, body end) for each dollar-quoted function body."""
    for m in FUNCTION.finditer(code):
        opening = re.compile(r'\$\w*\$').search(code, m.end())
        if not opening:
            continue
        closing = code.find(opening[0], opening.end())
        if closing > 0:
            yield m[1].lower(), opening.end(), closing


def migrations(facts, sources, product):
    """A function writes when product code calls it, a trigger runs it, or such a function calls it."""
    cleaned, bodies, triggered = {}, {}, set()
    for path, source in sources.items():
        code = re.sub(r'--[^\n]*|/\*[\s\S]*?\*/', lambda m: re.sub(r'[^\n]', ' ', m[0]), source)
        cleaned[path] = (code, list(functions(code)))
        triggered |= {m[1].lower() for m in TRIGGER.finditer(code)}
        for name, start, end in cleaned[path][1]:
            bodies.setdefault(name, []).append(code[start:end])
    called = set()
    for code in product:
        called |= {word.lower() for word in re.findall(r'\b(\w+)\s*\(', code)}
        called |= {word.lower() for word in re.findall(r"""\brpc\(\s*['"](\w+)""", code)}
    live = set(bodies) & (called | triggered)
    frontier = list(live)
    while frontier:
        for body in bodies[frontier.pop()]:
            for word in re.findall(r'\b(\w+)\s*\(', body):
                if word.lower() in bodies and word.lower() not in live:
                    live.add(word.lower())
                    frontier.append(word.lower())
    for path, (code, spans) in cleaned.items():
        source = sources[path]
        for table, pos, inserting in statements(code):
            inside = [name for name, start, end in spans if start <= pos < end]
            for model in facts.by_table.get(table, []):
                if not inserting:
                    continue
                if not inside:
                    facts.add(model, 'beside', path, source, pos, 'migration seed')
                elif inside[-1] in live:
                    how = 'trigger' if inside[-1] in triggered else 'database function product code calls'
                    facts.add(model, 'writers', path, source, pos, how + ': ' + inside[-1])
                else:
                    facts.add(model, 'doubts', path, source, pos, 'function with no caller found: ' + inside[-1])
        for name, start, end in spans:
            if name in live and DYNAMIC.search(code, start, end):
                for model, value in facts.known.items():
                    if re.search(r'\b' + re.escape(value['table']) + r'\b', code[start:end]):
                        facts.add(model, 'doubts', path, source, start, 'dynamic insert in function ' + name)
