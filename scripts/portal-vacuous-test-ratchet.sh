#!/bin/sh
# Portal vacuous-test RATCHET (2026-08-20).
#
# scripts/assertion-free-spec-ratchet.sh gates ONLY backend/src/**/*.spec.ts for
# ONE shape (`try { ... } catch (_) {}`). Every portal test file — the whole
# `src/**/*.test.{ts,tsx}` set vitest actually runs — was ungated, and the
# portal's vacuity wears different clothes:
#
#     it('shows a row per student', () => {
#       render(<Roster />);
#       screen.queryAllByRole('row').forEach(r => expect(r).toBeVisible());
#     });          // queryAllBy* returns [] — the callback never runs
#
#     it('renders without crashing', () => { render(<Page />); });
#                  // zero assertions
#
# Both stay green no matter what the product does. This counts them and holds
# the line: the number may only go DOWN. Fix one by asserting something
# unconditional (or `expect.hasAssertions()` / `expect(rows.length)
# .toBeGreaterThan(0)` above the loop), then re-baseline.
#
# Two shapes are flagged:
#   no-assertion  — an it()/test() body with zero expect()/expectTypeOf()/
#                   assert() calls at all.
#   guarded-only  — an it()/test() body whose EVERY assertion sits inside an
#                   if(...) / for / while / catch / .forEach(...)-style callback
#                   whose subject the test never proved non-empty.
#
# if/else counts as guarded even though one branch always runs: in practice the
# shape is "assert the thing, else assert expect(document.body).toBeTruthy()",
# which is a tautology wearing a branch. Both real instances found here were
# exactly that.
#
# Deliberately NOT flagged (these prove the loop runs, so the assertion is real):
#   - iteration over a non-empty array literal, or an identifier bound to one
#     (ordinary table-driven tests);
#   - iteration over getAllBy*/findAllBy* results (Testing Library throws when
#     the match set is empty);
#   - any body containing expect.assertions(n) / expect.hasAssertions().
#
# Usage: sh scripts/portal-vacuous-test-ratchet.sh            # gate
#        sh scripts/portal-vacuous-test-ratchet.sh --list     # file:line report
#        sh scripts/portal-vacuous-test-ratchet.sh --selftest # prove detector
#        sh scripts/portal-vacuous-test-ratchet.sh --update   # tighten baseline
set -u

cd "$(dirname "$0")/.." || { echo "FAIL: repo root not found"; exit 1; }
BASELINE_FILE="apps/portal/.vacuous-test-baseline"
SCAN_ROOT="apps/portal/src"
# The scan must cover the set vitest actually runs, and the parser must still
# understand the tests inside it — otherwise a LOW vacuity count means "blind",
# not "clean", and the ratchet dies quietly while reporting PASS (improved).
# Both floors therefore sit JUST UNDER the measured values (2,313 files /
# 21,221 parsed it()+test() blocks on 2026-08-20), the same shape as the
# coverage ratchet. This is not theoretical: a parser regression that stopped
# recognising long test bodies dropped the parse to 16,944 blocks and the count
# to 125, and a loose 15,000 floor waved it through as "PASS (improved)".
# Bulk test deletion is legitimate; when it happens, re-measure and lower these
# deliberately rather than leaving slack that hides a dying detector.
MIN_FILES=2200
MIN_BLOCKS=20500

SCANNER=$(cat <<'PY'
import os, re, sys

MODE = os.environ.get('MODE', 'count')
SCAN_ROOT = os.environ.get('SCAN_ROOT', 'apps/portal/src')

# ---------------------------------------------------------------- lexing ----
def blank_noncode(src):
    """Blank the CONTENT of strings, template literals, regex literals and
    comments with spaces, preserving length and newlines so byte offsets and
    line numbers stay exact. Everything downstream then counts raw braces and
    parens without a quote or a comment desynchronising the depth counter."""
    out = list(src)
    n = len(src)
    i = 0
    prev = ''  # last significant code character seen
    while i < n:
        c = src[i]
        if c == '/' and i + 1 < n and src[i + 1] == '/':
            j = src.find('\n', i)
            j = n if j == -1 else j
            for k in range(i, j):
                out[k] = ' '
            i = j
            continue
        if c == '/' and i + 1 < n and src[i + 1] == '*':
            j = src.find('*/', i + 2)
            j = n if j == -1 else j + 2
            for k in range(i, j):
                if out[k] != '\n':
                    out[k] = ' '
            i = j
            continue
        if c == '"' or c == "'":
            j = i + 1
            while j < n:
                if src[j] == '\\':
                    j += 2
                    continue
                if src[j] == c or src[j] == '\n':
                    break
                j += 1
            for k in range(i + 1, min(j, n)):
                out[k] = ' '
            i = min(j, n) + 1
            prev = 'x'
            continue
        if c == '`':
            j = i + 1
            while j < n:
                if src[j] == '\\':
                    j += 2
                    continue
                if src[j] == '`':
                    break
                j += 1
            for k in range(i + 1, min(j, n)):
                if out[k] != '\n':
                    out[k] = ' '
            i = min(j, n) + 1
            prev = 'x'
            continue
        # Regex literal: a '/' in expression position. `/[{]/` would otherwise
        # inject an unbalanced brace into the depth counter.
        if c == '/' and prev in '(,=:[!&|?{};+-*%~^<>':
            j = i + 1
            in_class = False
            ok = False
            while j < n and src[j] != '\n':
                if src[j] == '\\':
                    j += 2
                    continue
                if src[j] == '[':
                    in_class = True
                elif src[j] == ']':
                    in_class = False
                elif src[j] == '/' and not in_class:
                    ok = True
                    break
                j += 1
            if ok:
                for k in range(i + 1, j):
                    out[k] = ' '
                i = j + 1
                prev = 'x'
                continue
        if not c.isspace():
            prev = c
        i += 1
    return ''.join(out)


def skip_ws(s, i):
    while i < len(s) and s[i].isspace():
        i += 1
    return i


def match_pair(s, i, op, cl):
    """Index of the closer matching the opener at s[i], or -1."""
    depth = 0
    while i < len(s):
        if s[i] == op:
            depth += 1
        elif s[i] == cl:
            depth -= 1
            if depth == 0:
                return i
        i += 1
    return -1


# ------------------------------------------------------- test discovery ----
TEST_TOKEN = re.compile(r'(?<![\w$.])(?:it|test)(?![\w$])')
IDENT = re.compile(r'[A-Za-z_$][\w$]*')


def test_blocks(code):
    """Yield (name_start, body_start, body_end) for every it()/test() call that
    declares a callback. `.todo` and name-only (pending) declarations yield
    nothing: they have no body, so there is nothing to be vacuous about."""
    for m in TEST_TOKEN.finditer(code):
        i = m.end()
        todo = False
        while True:
            j = skip_ws(code, i)
            if j >= len(code) or code[j] != '.':
                break
            k = skip_ws(code, j + 1)
            mm = IDENT.match(code, k)
            if not mm:
                break
            if mm.group(0) == 'todo':
                todo = True
            i = mm.end()
            j2 = skip_ws(code, i)
            if j2 < len(code) and code[j2] == '(':
                close = match_pair(code, j2, '(', ')')
                if close == -1:
                    break
                i = close + 1
            elif j2 < len(code) and code[j2] == '`':
                close = code.find('`', j2 + 1)
                if close == -1:
                    break
                i = close + 1
        if todo:
            continue
        j = skip_ws(code, i)
        if j >= len(code) or code[j] != '(':
            continue
        close = match_pair(code, j, '(', ')')
        if close == -1:
            continue
        span = callback_body(code, j + 1, close)
        if span:
            yield (m.start(), span[0], span[1])


def callback_body(code, lo, hi):
    """Body span of the first function argument after the test name.

    NOT the last argument: `it('slow', async () => { ... }, 10000)` passes a
    per-test timeout, and reading args[-1] made every timed test invisible to
    the detector — 5 of the 5 tests in the portal's load-stress suite among
    them. A blind spot in the counter is indistinguishable from clean code."""
    args = []
    depth = 0
    start = lo
    i = lo
    while i < hi:
        c = code[i]
        if c in '([{':
            depth += 1
        elif c in ')]}':
            depth -= 1
        elif c == ',' and depth == 0:
            args.append((start, i))
            start = i + 1
        i += 1
    args.append((start, hi))
    if len(args) < 2:
        return None
    for a_lo, a_hi in args[1:]:
        seg = code[a_lo:a_hi]
        ar = seg.find('=>')
        if ar != -1:
            k = skip_ws(code, a_lo + ar + 2)
            if k < a_hi and code[k] == '{':
                close = match_pair(code, k, '{', '}')
                if close == -1 or close > a_hi:
                    return None
                return (k + 1, close)
            return (k, a_hi)  # concise expression body
        fn = re.search(r'(?<![\w$.])function(?![\w$])', seg)
        if fn:
            k = code.find('{', a_lo + fn.end())
            if k == -1 or k >= a_hi:
                return None
            close = match_pair(code, k, '{', '}')
            if close == -1 or close > a_hi:
                return None
            return (k + 1, close)
    return None


# ------------------------------------------------------------ assertions ----
ASSERTION = re.compile(
    r'(?<![\w$.])(?:expect\s*\(|expectTypeOf\s*\(|assert\s*(?:\.\s*\w+\s*)?\()'
)
ASSERTION_COUNT = re.compile(
    r'(?<![\w$.])expect\s*\.\s*(?:assertions|hasAssertions)\s*\('
)

ITER_CALL = re.compile(
    r'\.\s*(?:forEach|map|flatMap|filter|some|every|find|findIndex|reduce)\s*\('
)
CTRL = re.compile(r'(?<![\w$.])(if|for|while)\s*(?:await\s+)?\(')
# `try { await x(); } catch (e) { expect(...) }` — the portal spelling of the
# backend ratchet's shape. The catch body is skipped entirely the day x() stops
# throwing, and the test still passes. Assert with `await expect(x()).rejects`.
CATCH = re.compile(r'(?<![\w$.])catch\s*(?:\([^)]*\)\s*)?\{')


def receiver_text(code, dot_idx, lo):
    """Source text of the expression the iteration method is called on."""
    i = dot_idx - 1
    while i >= lo and code[i].isspace():
        i -= 1
    end = i + 1
    while i >= lo:
        c = code[i]
        if c in ')]}':
            op = {')': '(', ']': '[', '}': '{'}[c]
            depth = 0
            while i >= lo:
                if code[i] == c:
                    depth += 1
                elif code[i] == op:
                    depth -= 1
                    if depth == 0:
                        break
                i -= 1
            i -= 1
        elif c.isalnum() or c in '_$.':
            i -= 1
        else:
            break
    return code[i + 1:end]


NONEMPTY_LITERAL = re.compile(r'^\s*[\[{]\s*[^\]}\s]', re.S)
THROWS_WHEN_EMPTY = re.compile(r'\b(?:getAllBy|findAllBy)\w*\s*\(')
OBJECT_WRAPPER = re.compile(r'^\s*Object\s*\.\s*(?:entries|keys|values)\s*\(\s*(.*)\)\s*$', re.S)


def proven_non_empty(expr, code):
    """True when the test demonstrably iterates over something non-empty."""
    expr = expr.strip()
    if not expr:
        return False
    # Object.entries/keys/values of a non-empty literal is as fixed a table as
    # the literal itself; unwrap and judge the subject.
    w = OBJECT_WRAPPER.match(expr)
    if w:
        return proven_non_empty(w.group(1), code)
    if NONEMPTY_LITERAL.search(expr):
        return True
    if THROWS_WHEN_EMPTY.search(expr):
        return True
    if re.fullmatch(r'[A-Za-z_$][\w$]*', expr):
        name = re.escape(expr)
        decl = r'(?<![\w$.])(?:const|let|var)\s+' + name + r'\s*(?::[^=;]*)?=\s*'
        if re.search(decl + r'[\[{]\s*[^\]}\s]', code, re.S):
            return True
        if re.search(decl + r'[^;\n]*\b(?:getAllBy|findAllBy)\w*\s*\(', code):
            return True
    return False


COUNTED_FOR = re.compile(
    r'^\s*(?:let|var|const)?\s*([A-Za-z_$][\w$]*)\s*=\s*(\d+)\s*;'
    r'\s*\1\s*(<=?)\s*(\d+)\s*;'
)


def counted_for_runs(head):
    """`for (let i = 0; i < 3; i++)` provably executes — literal bounds only."""
    m = COUNTED_FOR.match(head)
    if not m:
        return False
    start, op, end = int(m.group(2)), m.group(3), int(m.group(4))
    return start < end if op == '<' else start <= end


def guarded_regions(code, lo, hi):
    """Spans inside [lo,hi) where an assertion may never execute."""
    regions = []
    for m in ITER_CALL.finditer(code, lo, hi):
        op = m.end() - 1   # the pattern ends on the call's '('
        close = match_pair(code, op, '(', ')')
        if close == -1 or close > hi:
            continue
        if proven_non_empty(receiver_text(code, m.start(), lo), code):
            continue
        regions.append((op, close))
    for m in CATCH.finditer(code, lo, hi):
        brace = m.end() - 1
        close = match_pair(code, brace, '{', '}')
        if close != -1 and close <= hi:
            regions.append((brace, close))
    for m in CTRL.finditer(code, lo, hi):
        kind = m.group(1)
        op = m.end() - 1
        close = match_pair(code, op, '(', ')')
        if close == -1 or close > hi:
            continue
        if kind == 'for':
            head = code[op + 1:close]
            of = re.search(r'(?<![\w$.])(?:of|in)(?![\w$])', head)
            if of:
                if proven_non_empty(head[of.end():], code):
                    continue
            elif counted_for_runs(head):
                continue
        end = statement_end(code, close + 1, hi)
        if end > close:
            regions.append((close, end))
    return regions


def statement_end(code, i, hi):
    """End of the statement (or block) beginning at i, following else chains."""
    i = skip_ws(code, i)
    if i >= hi:
        return i
    if code[i] == '{':
        close = match_pair(code, i, '{', '}')
        end = hi if close == -1 or close > hi else close + 1
    else:
        depth = 0
        j = i
        while j < hi:
            c = code[j]
            if c in '([{':
                depth += 1
            elif c in ')]}':
                depth -= 1
            elif (c == ';' or c == '\n') and depth <= 0:
                break
            j += 1
        end = j
    k = skip_ws(code, end)
    if code.startswith('else', k) and (k + 4 >= hi or not (code[k + 4].isalnum() or code[k + 4] in '_$')):
        return statement_end(code, k + 4, hi)
    return end


def analyze(src, stats=None):
    """[(line, kind)] for every vacuous it()/test() block in one file."""
    code = blank_noncode(src)
    out = []
    for name_at, lo, hi in test_blocks(code):
        if stats is not None:
            stats[0] += 1
        body = code[lo:hi]
        if ASSERTION_COUNT.search(body):
            continue
        hits = [m.start() for m in ASSERTION.finditer(code, lo, hi)]
        line = code.count('\n', 0, name_at) + 1
        if not hits:
            out.append((line, 'no-assertion'))
            continue
        regions = guarded_regions(code, lo, hi)
        if all(any(a <= h < b for a, b in regions) for h in hits):
            out.append((line, 'guarded-only'))
    return out


# ----------------------------------------------------------------- modes ----
def collect_files(root):
    found = []
    for base, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d not in ('node_modules', 'dist', 'e2e')]
        for f in files:
            if f.endswith('.test.ts') or f.endswith('.test.tsx'):
                found.append(os.path.join(base, f))
    return sorted(found)


SELFTEST_FLAG = [
    ("zero assertions", "it('renders', () => { render(<X/>); });"),
    ("forEach over queryAll",
     "it('rows', () => { const rows = screen.queryAllByRole('row');"
     " rows.forEach(r => expect(r).toBeVisible()); });"),
    ("if over unproven value",
     "it('maybe', () => { const u = getUser(); if (u) { expect(u.id).toBe(1); } });"),
    ("for-of over unproven value",
     "it('loops', () => { for (const x of result.items) { expect(x).toBeTruthy(); } });"),
    ("async body, zero assertions",
     "it('loads', async () => { await load(); });"),
    ("function-expression body, zero assertions",
     "it('old style', function () { render(<X/>); });"),
    ("assertion only inside .map callback",
     "it('maps', () => { data.map(d => expect(d).toBeDefined()); });"),
    ("forEach over an EMPTY array literal",
     "it('none', () => { [].forEach(n => expect(n).toBe(1)); });"),
    ("forEach over an identifier bound to an EMPTY literal",
     "const NONE = [];\nit('none', () => { NONE.forEach(n => expect(n).toBe(1)); });"),
    ("counted for whose bound is a length, not a literal",
     "it('n', () => { for (let i = 0; i < items.length; i++) { expect(items[i]).toBe(1); } });"),
    ("counted for that cannot execute",
     "it('n', () => { for (let i = 0; i < 0; i++) { expect(i).toBe(1); } });"),
    ("assertion only inside a catch that may never run",
     "it('throws', async () => { try { await go(); }"
     " catch (e) { expect((e as Error).message).toBe('nope'); } });"),
    ("timeout argument after the callback does not hide the body",
     "it('slow', async () => { await load(); }, 10000);"),
]

SELFTEST_CLEAN = [
    ("plain assertion", "it('works', () => { expect(1 + 1).toBe(2); });"),
    ("concise arrow assertion", "it('works', () => expect(f()).toBe(2));"),
    ("table-driven over array literal",
     "it('table', () => { [1, 2].forEach(n => expect(f(n)).toBe(n)); });"),
    ("table-driven over named literal",
     "const CASES = [1, 2];\nit('table', () => { CASES.forEach(n => expect(f(n)).toBe(n)); });"),
    ("getAllBy throws when empty",
     "it('rows', () => { screen.getAllByRole('row').forEach(r => expect(r).toBeVisible()); });"),
    ("hasAssertions guard",
     "it('guarded', () => { expect.hasAssertions();"
     " maybe.forEach(m => expect(m).toBe(1)); });"),
    ("unconditional assertion beside a loop",
     "it('both', () => { expect(rows.length).toBeGreaterThan(0);"
     " rows.forEach(r => expect(r).toBeVisible()); });"),
    ("it.todo has no body", "it.todo('later');"),
    ("pending test has no body", "it('later');"),
    ("assertion inside waitFor still counts",
     "it('async', async () => { await waitFor(() => { expect(x).toBe(1); }); });"),
    ("string containing forEach does not confuse the lexer",
     "it('str', () => { expect('a.forEach(x => 1)').toContain('forEach'); });"),
    ("regex with a brace does not desync",
     "it('re', () => { expect(/^[{]/.test('{')).toBe(true); });"),
    ("it.each table", "it.each([[1], [2]])('case %i', (n) => { expect(n).toBeTruthy(); });"),
    ("for-of over Object.entries of a named object literal",
     "const MAP = { a: '/a' };\nit('routes', () => {"
     " for (const [k, v] of Object.entries(MAP)) { expect(route(k)).toBe(v); } });"),
    ("forEach over Object.keys of an inline object literal",
     "it('keys', () => { Object.keys({ a: 1 }).forEach(k => expect(k).toBe('a')); });"),
    ("counted for with literal bounds provably runs",
     "it('n', () => { for (let i = 0; i < 3; i++) { expect(f(i)).toBe(i); } });"),
    ("rejects assertion instead of a catch block",
     "it('throws', async () => { await expect(go()).rejects.toThrow('nope'); });"),
    ("assertion in the try body still counts",
     "it('t', () => { try { expect(f()).toBe(1); } catch (e) { log(e); } });"),
    ("timed test that does assert",
     "it('slow', async () => { expect(await load()).toBe(1); }, 10000);"),
]


def selftest():
    bad = []
    for label, src in SELFTEST_FLAG:
        if len(analyze(src)) != 1:
            bad.append('expected FLAG, got clean: ' + label)
    for label, src in SELFTEST_CLEAN:
        found = analyze(src)
        if found:
            bad.append('expected CLEAN, got ' + found[0][1] + ': ' + label)
    for b in bad:
        print('  ' + b)
    print('selftest cases: %d flag / %d clean, failures: %d'
          % (len(SELFTEST_FLAG), len(SELFTEST_CLEAN), len(bad)))
    return 1 if bad else 0


def main():
    if MODE == 'selftest':
        return selftest()
    files = collect_files(SCAN_ROOT)
    total = 0
    stats = [0]  # it()/test() blocks the parser actually understood
    rows = []
    for p in files:
        try:
            src = open(p, encoding='utf-8', errors='replace').read()
        except OSError:
            continue
        for line, kind in analyze(src, stats):
            total += 1
            rows.append('%s:%d %s' % (p, line, kind))
    if MODE == 'list':
        for r in rows:
            print(r)
        return 0
    print('%d %d %d' % (total, stats[0], len(files)))
    return 0


sys.exit(main())
PY
)

case "${1:-}" in
  --selftest)
    MODE=selftest SCAN_ROOT="$SCAN_ROOT" python3 -c "$SCANNER"
    exit $?
    ;;
  --list)
    MODE=list SCAN_ROOT="$SCAN_ROOT" python3 -c "$SCANNER"
    exit $?
    ;;
esac

# The detector must be proven able to fire before its number is believed.
SELFTEST_OUT=$(MODE=selftest SCAN_ROOT="$SCAN_ROOT" python3 -c "$SCANNER" 2>&1)
if [ $? -ne 0 ]; then
  echo "FAIL: vacuous-test detector selftest failed — its count means nothing."
  echo "$SELFTEST_OUT"
  exit 1
fi

RESULT=$(MODE=count SCAN_ROOT="$SCAN_ROOT" python3 -c "$SCANNER" 2>&1)
COUNT=$(echo "$RESULT" | awk 'NF==3 {print $1}' | tail -1)
BLOCKS=$(echo "$RESULT" | awk 'NF==3 {print $2}' | tail -1)
FILES=$(echo "$RESULT" | awk 'NF==3 {print $3}' | tail -1)

case "${COUNT:-x}${BLOCKS:-x}${FILES:-x}" in
  *[!0-9]*)
    echo "FAIL: could not count portal vacuous tests (scan did not run)."
    echo "$RESULT"
    exit 1
    ;;
esac

if [ "$FILES" -lt "$MIN_FILES" ]; then
  echo "FAIL: scanned only $FILES portal test files (expected >= $MIN_FILES)."
  echo "      A shrunken walk reports a low count for the wrong reason."
  exit 1
fi

if [ "$BLOCKS" -lt "$MIN_BLOCKS" ]; then
  echo "FAIL: parsed only $BLOCKS it()/test() blocks (expected >= $MIN_BLOCKS)."
  echo "      The parser degraded; a low vacuity count would be an artefact of"
  echo "      not understanding the tests, which is how a ratchet dies quietly."
  exit 1
fi

if [ "${1:-}" = "--update" ]; then
  echo "$COUNT" > "$BASELINE_FILE"
  echo "baseline updated -> $COUNT (over $BLOCKS tests in $FILES portal files)"
  exit 0
fi

BASELINE=$(tr -d ' \t\r\n' < "$BASELINE_FILE" 2>/dev/null || echo "")
case "${BASELINE:-x}" in
  ''|*[!0-9]*)
    echo "FAIL: $BASELINE_FILE missing or not a number ('$BASELINE')."
    echo "      Seed it from a measured run: sh $0 --update"
    exit 1
    ;;
esac

echo "portal vacuous tests: $COUNT (baseline $BASELINE) over $BLOCKS tests in $FILES files"
if [ "$COUNT" -gt "$BASELINE" ]; then
  echo "FAIL: portal vacuous tests INCREASED ($BASELINE -> $COUNT)."
  echo "      An it() with no assertion, or whose only assertions hide inside a"
  echo "      loop/if the test never proved runs, passes whatever the product"
  echo "      does. Assert something unconditional. List them with:"
  echo "        sh $0 --list"
  exit 1
fi
if [ "$COUNT" -lt "$BASELINE" ]; then
  echo "PASS (improved — tighten with: sh $0 --update)"
else
  echo "PASS"
fi
