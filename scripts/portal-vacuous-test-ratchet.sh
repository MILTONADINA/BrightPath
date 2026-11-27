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
# Three shapes are flagged:
#   no-assertion  — an it()/test() body with zero expect()/expectTypeOf()/
#                   assert() calls at all.
#   tautology     — an it()/test() body whose every assertion compares a
#                   constant with itself: expect(true).toBe(true),
#                   expect(1).toBe(1), expect(2).toBeGreaterThan(1),
#                   expect(document.body).toBeTruthy(), or a lone
#                   expect.anything(). The assertion RUNS and still cannot fail,
#                   so `--list` used to show these bodies as clean and the
#                   suite counted them as coverage.
#                   2026-08-21: the render RESULT belongs in that list too —
#                     const { container } = render(<Page />);
#                     expect(container).toBeTruthy();
#                   is the `renders without crashing` shape above wearing an
#                   expect(). Testing Library builds container and attaches it
#                   before the component mounts, so no product change can make
#                   that line fail. Missing it cost the gate 1,373 bodies (159
#                   reported vs 1,532 real) and, worse, handed anyone a legal
#                   way to walk the ratchet DOWN: append that line to a flagged
#                   body and it stops being flagged while proving no more than
#                   it did before. Reading anything OFF the container
#                   (container.querySelector(...), container.textContent) is
#                   still a real assertion and is untouched.
#   guarded-only  — an it()/test() body whose every REAL assertion sits inside
#                   an if(...) / for / while / catch / .forEach(...)-style
#                   callback whose subject the test never proved non-empty.
#                   Tautologies do not rescue such a body: a real assertion
#                   behind an `if` plus an unconditional expect(true) is still
#                   a test that cannot fail.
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
# 2026-08-20: parameterised. The same detector now gates BACKEND spec files
# too — gate [11]'s assertion-free ratchet only ever counted `catch (_) {}`
# swallow blocks, and gate [34] only ever walked apps/portal/src, so a backend
# `it()` with NO assertion at all was invisible to both while still feeding the
# 99/99/99/81 coverage gate. Override SCAN_ROOT/BASELINE_FILE/TEST_SUFFIXES/
# MIN_* to point it at another tree; the defaults remain the portal.
BASELINE_FILE="${BASELINE_FILE:-apps/portal/.vacuous-test-baseline}"
SCAN_ROOT="${SCAN_ROOT:-apps/portal/src}"
TEST_SUFFIXES="${TEST_SUFFIXES:-.test.ts,.test.tsx}"
LABEL="${LABEL:-portal}"
EXCLUDE_CATCH_SWALLOW="${EXCLUDE_CATCH_SWALLOW:-0}"
# The scan must cover the set vitest actually runs, and the parser must still
# understand the tests inside it — otherwise a LOW vacuity count means "blind",
# not "clean", and the ratchet dies quietly while reporting PASS (improved).
# Both floors therefore sit JUST UNDER the measured values (2,315 files /
# 21,249 parsed it()+test() blocks on 2026-08-20), the same shape as the
# coverage ratchet. This is not theoretical: a parser regression that stopped
# recognising long test bodies dropped the parse to 16,944 blocks and the count
# to 125, and a loose 15,000 floor waved it through as "PASS (improved)".
# Bulk test deletion is legitimate; when it happens, re-measure and lower these
# deliberately rather than leaving slack that hides a dying detector.
MIN_FILES="${MIN_FILES:-2200}"
MIN_BLOCKS="${MIN_BLOCKS:-20500}"

SCANNER=$(cat <<'PY'
import os, re, sys

MODE = os.environ.get('MODE', 'count')
SCAN_ROOT = os.environ.get('SCAN_ROOT', 'apps/portal/src')
TEST_SUFFIXES = tuple(
    s for s in os.environ.get('TEST_SUFFIXES', '.test.ts,.test.tsx').split(',') if s
)
# Backend mode: gate [11] (assertion-free-spec-ratchet) already ratchets every
# `try { ... } catch (_) {}` swallow block, 2,499 of them. Counting those here
# too would produce a number driven entirely by that other gate, which is not a
# signal anyone can act on. With this flag the count is the RESIDUE gate [11]
# cannot see: a body with no assertion AND no swallow — the shape that is
# ungated by both, and small enough to drive to zero.
EXCLUDE_CATCH_SWALLOW = os.environ.get('EXCLUDE_CATCH_SWALLOW') == '1'
CATCH_SWALLOW = re.compile(
    r'catch\s*(?:\([^)]*\))?\s*\{\s*'
    r'(?://[^\n]*\s*|/\*(?:[^*]|\*(?!/))*\*/\s*)*'
    r'\}'
)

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


# ----------------------------------------------------------- tautologies ----
# An assertion that runs but cannot fail. `expect(true).toBe(true)` is the
# canonical spelling; the portal also had `expect(document.body).toBeTruthy()`
# (jsdom always has a body) and `expect(1).toBe(1)`. These are indistinguishable
# from a passing test in every report, which is what makes them dangerous:
# twelve of them sat in the suite, two of them the ONLY tests named for the
# quota tenant guard and the 80% warning threshold.
EXPECT_CALL = re.compile(r'expect\s*\(')

# Modifiers that change the verdict but not the subject.
MATCHER_MODIFIERS = {'not', 'resolves', 'rejects'}

# Matchers that assert nothing beyond the subject itself. toBeInTheDocument
# joins them because it reads only whether the subject is ATTACHED, and for an
# environment fixture (document.body, an RTL container) attachment is arranged
# by the harness before the test body starts. On a real, queried node it still
# asserts something, so it only turns tautological via _is_constant below.
UNARY_SELF_EVIDENT = {
    'toBeTruthy', 'toBeFalsy', 'toBeNull', 'toBeUndefined', 'toBeDefined',
    'toBeNaN', 'toBeInTheDocument',
}

# Matchers whose verdict is fixed once BOTH sides are constants.
BINARY_MATCHERS = {
    'toBe', 'toEqual', 'toStrictEqual', 'toBeCloseTo', 'toHaveLength',
    'toBeGreaterThan', 'toBeGreaterThanOrEqual', 'toBeLessThan',
    'toBeLessThanOrEqual', 'toContain', 'toContainEqual',
}

# Written with \x27 / \x22 / \x60 escapes rather than raw quote characters:
# this Python lives inside a $(cat <<'PY' ...) command substitution, and an
# ODD number of raw quotes in the heredoc desynchronises the shell's scan for
# the closing paren — the whole script then fails to parse.
LITERAL_RE = re.compile(
    r'^(?:true|false|null|undefined|NaN|Infinity'
    r'|-?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?'
    r'|\x27(?:[^\x27\\]|\\.)*\x27'
    r'|\x22(?:[^\x22\\]|\\.)*\x22'
    r'|\x60[^\x60$\\]*\x60'
    r'|\[\s*\]|\{\s*\})$',
    re.I | re.S,
)

# Fixtures of the test ENVIRONMENT, not of the product: jsdom guarantees every
# one of them, so asserting they exist tells you nothing about the code.
#
# 2026-08-21: `container` / `baseElement` were missing, and they are fixtures of
# the HARNESS in exactly the same way. Testing Library render() manufactures
# container itself (always an HTMLElement) and appends it to baseElement, which
# defaults to document.body, BEFORE the component is mounted. So
# expect(container).toBeTruthy() / .toBeDefined() / .toBeInTheDocument() cannot
# fail for any product change whatsoever: it reports only that render() returned
# — the identical nothing that the zero-assertion shape quoted in the header of
# this file at :14-15 reports. Omitting them cost the gate 1,373 bodies: it
# scored 159 vacuous portal tests where the honest count was 1,532, and worse,
# any of those 159 could be retired by appending one such line, walking the
# ratchet DOWN with no change in what the suite proves.
#
# Reading anything OFF them stays a real assertion — _is_constant matches the
# whole flattened subject, so container.querySelector(...) / container.
# textContent are untouched. See the SELFTEST_CLEAN cases below.
ENV_CONSTANTS = {
    'document', 'document.body', 'document.documentElement', 'document.head',
    'window', 'window.document', 'globalThis', 'navigator', 'self',
    'container', 'baseElement',
}

ANYTHING_ONLY = re.compile(r'^expect\s*\.\s*anything\s*\(\s*\)$')


def _is_constant(expr):
    """True when the expression's value is fixed by the language or by jsdom."""
    flat = re.sub(r'\s+', '', expr)
    if not flat:
        return False
    if flat in ENV_CONSTANTS:
        return True
    if ANYTHING_ONLY.match(flat):
        return True
    return bool(LITERAL_RE.match(expr.strip()))


def _is_literal(expr):
    """Narrower: a value written out in full, no environment fixtures."""
    flat = re.sub(r'\s+', '', expr)
    if ANYTHING_ONLY.match(flat):
        return True
    return bool(LITERAL_RE.match(expr.strip()))


def _constant_expression(expr, scope, seen=None):
    """Conservative constant folding for test-authored values.

    This is intentionally narrower than JavaScript evaluation: it recognizes
    direct literal bindings and the literal-only string/regex/array operations
    that repeatedly disguised tautologies in the corpus, but never executes
    source text and never treats a product call as constant.
    """
    seen = set() if seen is None else seen
    value = expr.strip()
    if _is_constant(value):
        return True
    while value.startswith('(') and value.endswith(')'):
        inner = value[1:-1].strip()
        if not inner:
            break
        value = inner
    if re.match(r'^!+\s*', value):
        return _constant_expression(re.sub(r'^!+\s*', '', value), scope, seen)
    if re.fullmatch(r'/([^/\\]|\\.)+/[a-z]*', value, re.I | re.S):
        return True
    if re.fullmatch(r'[A-Za-z_$][\w$]*', value):
        if value in seen:
            return False
        seen.add(value)
        name = re.escape(value)
        binding = re.search(
            r'(?<![\w$.])(?:const|let|var)\s+' + name +
            r'\s*(?::[^=;\n]+)?=\s*([^;\n]+)',
            scope,
        )
        if not binding:
            return False
        remainder = scope[binding.end():]
        mutation = re.search(
            r'(?<![\w$.])' + name +
            r'(?:\s*\.(?:push|pop|shift|unshift|splice|sort|reverse)\s*\('
            r'|\s*(?:\+\+|--|[+\-*/]?=))',
            remainder,
        )
        if mutation:
            return False
        return _constant_expression(binding.group(1), scope, seen)
    if value.startswith('[') and value.endswith(']'):
        entries = [part.strip() for part in value[1:-1].split(',') if part.strip()]
        return bool(entries) and all(_constant_expression(part, scope, set(seen)) for part in entries)
    # Literal-derived property/method operations used as inline validators.
    length = re.fullmatch(r'(.+)\.length', value, re.S)
    if length:
        return _constant_expression(length.group(1), scope, set(seen))
    method = re.fullmatch(
        r'(.+)\.(?:repeat|startsWith|endsWith|includes|test)\s*\((.*)\)',
        value,
        re.S,
    )
    if method:
        return (
            _constant_expression(method.group(1), scope, set(seen)) and
            _constant_expression(method.group(2), scope, set(seen))
        )
    # Constant comparisons/logical combinations. The operands are split only
    # for the simple, non-nested forms above; unresolved product identifiers
    # keep the expression real.
    for operator in ('||', '&&', '>=', '<=', '===', '!==', '==', '!=', '>', '<'):
        parts = value.split(operator)
        if len(parts) > 1:
            return all(
                _constant_expression(part, scope, set(seen))
                for part in parts
                if part.strip()
            )
    return False


def tautological(code, src, h, scope):
    """True when the expect() starting at `h` cannot fail whatever the product does.

    `code` is the blanked source (safe for brace/paren matching); `src` is the
    original at the SAME offsets, so string contents are read as written — a
    differing pair of string literals is not treated as identical."""
    m = EXPECT_CALL.match(code, h)
    if not m:
        return False                      # expectTypeOf / assert — leave alone
    open_paren = m.end() - 1
    close = match_pair(code, open_paren, '(', ')')
    if close == -1:
        return False
    subject = src[open_paren + 1:close]
    i = close + 1
    while True:
        k = skip_ws(code, i)
        if k >= len(code) or code[k] != '.':
            return False                  # bare expect(...) with no matcher
        nm = IDENT.match(code, skip_ws(code, k + 1))
        if not nm:
            return False
        name = nm.group(0)
        i = nm.end()
        if name in MATCHER_MODIFIERS:
            continue                      # .not / .resolves / .rejects
        k2 = skip_ws(code, i)
        if k2 >= len(code) or code[k2] != '(':
            return False
        mclose = match_pair(code, k2, '(', ')')
        if mclose == -1:
            return False
        arg = src[k2 + 1:mclose]
        if re.sub(r'\s+', '', subject) == re.sub(r'\s+', '', arg) and arg.strip():
            return True                  # expect(value).toBe(value)
        if name in UNARY_SELF_EVIDENT:
            return arg.strip() == '' and _constant_expression(subject, scope)
        if name in BINARY_MATCHERS:
            if ANYTHING_ONLY.match(re.sub(r'\s+', '', arg)):
                return True               # expect(x).toEqual(expect.anything())
            return (
                _constant_expression(subject, scope) and
                _constant_expression(arg, scope)
            )
        return False


# 2026-11-26: `try { act(); throw new Error('not refused'); } catch (e) {
# expect(e.code).toBe('X'); }` proves its catch runs: the try's LAST statement
# throws unconditionally (`throw`, or jest's `fail(...)`, which throws either
# way), so either act() threw or the sentinel did, and the
# assertion then fails on the sentinel. Only that exact shape is exempt, and not
# when every catch assertion is one a sentinel Error also satisfies
# (toBeDefined/toBeTruthy/not.toBeNull/not.toBeUndefined/toBeInstanceOf(Error)).
SENTINEL_WEAK = re.compile(
    r'expect\s*\(\s*[A-Za-z_$][\w$]*\s*\)\s*\.\s*(?:'
    r'toBeDefined\s*\(\s*\)|toBeTruthy\s*\(\s*\)|'
    r'not\s*\.\s*(?:toBeNull|toBeUndefined)\s*\(\s*\)|'
    r'toBeInstanceOf\s*\(\s*Error\s*\))'
)


def _try_body_before(code, catch_at, lo):
    k = catch_at - 1
    while k >= lo and code[k].isspace():
        k -= 1
    if k < lo or code[k] != '}':
        return None
    depth = 0
    j = k
    while j >= lo:
        if code[j] == '}':
            depth += 1
        elif code[j] == '{':
            depth -= 1
            if depth == 0:
                break
        j -= 1
    if j < lo:
        return None
    t = j - 1
    while t >= lo and code[t].isspace():
        t -= 1
    if t - 2 < lo or code[t - 2:t + 1] != 'try' or (
            t - 3 >= lo and (code[t - 3].isalnum() or code[t - 3] in '_$.')):
        return None
    return j + 1, k


def ends_in_throw(body):
    """True when the last top-level statement of a block body is `throw`."""
    depth = 0
    last = 0
    final = ''
    for i, c in enumerate(body):
        if c in '([{':
            depth += 1
        elif c in ')]}':
            depth -= 1
            if depth == 0 and c == '}':
                final = body[last:i + 1].strip() or final
                last = i + 1
        elif c == ';' and depth == 0:
            final = body[last:i].strip() or final
            last = i + 1
    final = body[last:].strip() or final
    return re.match(r'(?:throw(?![\w$])|fail\s*\()', final) is not None


def catch_proven_to_run(code, catch_at, brace, close, lo):
    span = _try_body_before(code, catch_at, lo)
    if span is None:
        return False
    if not ends_in_throw(code[span[0]:span[1]]):
        return False
    asserts = [m.start() for m in ASSERTION.finditer(code, brace, close)]
    if asserts and all(SENTINEL_WEAK.match(code, a) for a in asserts):
        return False
    return True


def guarded_regions(code, lo, hi, scope=None):
    """Spans inside [lo,hi) where an assertion may never execute.

    `scope` is the text the declaration lookup may consult: module scope plus
    THIS block. It defaults to the whole file only for direct/selftest callers.

    WHY. `proven_non_empty` searched the ENTIRE file for a `const rows = [...]`
    declaration, so an identically-named non-empty array in ANOTHER it() block
    exonerated a genuinely vacuous loop in this one. Two blocks, one name, and
    the gate went quiet.
    """
    if scope is None:
        scope = code
    regions = []
    for m in ITER_CALL.finditer(code, lo, hi):
        op = m.end() - 1   # the pattern ends on the call's '('
        close = match_pair(code, op, '(', ')')
        if close == -1 or close > hi:
            continue
        if proven_non_empty(receiver_text(code, m.start(), lo), scope):
            continue
        regions.append((op, close))
    for m in CATCH.finditer(code, lo, hi):
        brace = m.end() - 1
        close = match_pair(code, brace, '{', '}')
        if close != -1 and close <= hi:
            if catch_proven_to_run(code, m.start(), brace, close, lo):
                continue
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
                if proven_non_empty(head[of.end():], scope):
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


# ------------------------------------------------------ assertion helpers ----
# 2026-11-26: a test that delegates to its own `expectDisabled(result, row)`
# or `await expectCode(promise, 'X')` asserts exactly as much as one that
# inlines the expect() calls, but only literal expect()/assert() was counted,
# so 775 backend bodies were reported vacuous, most of them calling helpers
# that do assert. A helper now counts, precisely and per file, only when its
# OWN body provably throws on failure: it holds at least one real
# (non-tautological) expect()/assert() or qualifying-helper call that no
# if/loop/catch/iteration callback guards and no earlier `return` can skip.
# Every same-named definition visible to the file must qualify. A look-alike
# (`function expectSafe(x) { log(x); }`) or a helper whose only assertion is
# conditional still leaves the calling body flagged. Helpers come from the
# spec itself or from a relatively imported module (spec-helper, fixture).
FUNC_DEF = re.compile(
    r'(?<![\w$.])(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*(?:<[^(]*>)?\s*\('
)
ARROW_DEF = re.compile(
    r'(?<![\w$.])(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=;]*)?=\s*'
    r'(?:async\s+)?(?:<[^(]*>)?\s*\('
)
RELATIVE_NAMED_IMPORT = re.compile(
    r'import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*[\x27\x22](\.{1,2}/[^\x27\x22]+)[\x27\x22]'
)
RETURN_TOKEN = re.compile(r'(?<![\w$.])return(?![\w$])')
_HELPER_FILE_CACHE = {}
_CALL_PATTERNS = {}


# supertest: `request(app.getHttpServer()).post('/x').expect(404)` rejects when
# the status differs, so `.expect(` on a chain rooted at request()/supertest()
# is an assertion. Any other `.expect(` receiver is unknown and does not count.
SUPERTEST_EXPECT = re.compile(r'\.\s*expect\s*\(')
SUPERTEST_ROOT = re.compile(r'(?:request|supertest)\s*\(')


def supertest_hits(code, lo, hi):
    hits = []
    for m in SUPERTEST_EXPECT.finditer(code, lo, hi):
        if SUPERTEST_ROOT.match(receiver_text(code, m.start(), lo)):
            hits.append(m.start())          # the '.', never read as expect(
    return hits


def helper_definitions(code):
    """{name: [(body_lo, body_hi, concise)]} for named function definitions."""
    defs = {}
    for m in FUNC_DEF.finditer(code):
        op = m.end() - 1
        close = match_pair(code, op, '(', ')')
        if close == -1:
            continue
        brace = code.find('{', close)
        arrow = code.find('=>', close)
        if brace == -1 or (arrow != -1 and arrow < brace):
            continue
        end = match_pair(code, brace, '{', '}')
        if end != -1:
            defs.setdefault(m.group(1), []).append((brace + 1, end, False))
    for m in ARROW_DEF.finditer(code):
        op = m.end() - 1
        close = match_pair(code, op, '(', ')')
        if close == -1:
            continue
        k = skip_ws(code, close + 1)
        if code.startswith(':', k):          # return type annotation
            arrow = code.find('=>', k)
            if arrow == -1:
                continue
            k = arrow
        if not code.startswith('=>', k):
            continue
        k = skip_ws(code, k + 2)
        if k < len(code) and code[k] == '{':
            end = match_pair(code, k, '{', '}')
            if end != -1:
                defs.setdefault(m.group(1), []).append((k + 1, end, False))
        else:
            end = statement_end(code, k, len(code))
            defs.setdefault(m.group(1), []).append((k, end, True))
    return defs


def helper_call_sites(code, lo, hi, names):
    """Offsets of calls to any helper in `names` inside [lo, hi)."""
    if not names:
        return []
    key = frozenset(names)
    pat = _CALL_PATTERNS.get(key)
    if pat is None:
        pat = _CALL_PATTERNS[key] = re.compile(
            r'(?<![\w$.])(' + '|'.join(re.escape(n) for n in sorted(key)) + r')\s*\('
        )
    sites = []
    for m in pat.finditer(code, lo, hi):
        before = code[max(lo, m.start() - 12):m.start()]
        if re.search(r'function\s*\*?\s*$', before):
            continue                          # a definition, not a call
        sites.append(m.start())
    return sites


def _helper_profile(code, src, span, candidates):
    """(asserts directly, [helper names called]) over the hits that run.

    Only hits outside every guarded region and, for a block body, before its
    first `return` count: those are the ones that provably execute."""
    lo, hi, concise = span
    scope = src[lo:hi]
    regions = guarded_regions(code, lo, hi, code[lo:hi])
    limit = hi
    returns = [] if concise else [m.start() for m in RETURN_TOKEN.finditer(code, lo, hi)]
    if returns:
        # A hit inside the first `return` statement's own expression runs as
        # part of it (`return inWorld(async () => { expect(...) })`).
        limit = statement_end(code, returns[0] + 6, hi)

    def runs(h):
        return h < limit and not any(a <= h < b for a, b in regions)

    real = [
        m.start() for m in ASSERTION.finditer(code, lo, hi)
        if not tautological(code, src, m.start(), scope)
    ] + supertest_hits(code, lo, hi)
    direct = any(runs(h) for h in real)
    if not direct and not concise and ends_in_throw(code[lo:hi]):
        # `try { fn(); } catch (e) { expect(e)...; return; } throw new Error()`
        # fails on both paths: no throw reaches the trailing sentinel, a throw
        # reaches the assertions. Every early return must sit in a catch block
        # after a real assertion there, or the shape proves nothing.
        catches = []
        for m in CATCH.finditer(code, lo, hi):
            brace = m.end() - 1
            close = match_pair(code, brace, '{', '}')
            if close != -1 and close <= hi:
                catches.append((brace, close))
        direct = bool(real) and all(
            any(a <= r < b and any(a <= h < r for h in real) for a, b in catches)
            for r in returns
        )
    called = set()
    for h in helper_call_sites(code, lo, hi, candidates):
        if runs(h):
            called.add(IDENT.match(code, h).group(0))
    return direct, called


def qualifying_helpers(code, src, defs, inherited=frozenset()):
    """Names whose every definition provably throws on a failed assertion."""
    known = set(inherited)
    candidates = set(defs) | known
    profiles = {
        name: [_helper_profile(code, src, s, candidates) for s in spans]
        for name, spans in defs.items()
    }
    changed = True
    while changed:
        changed = False
        for name, spans in profiles.items():
            if name in known:
                continue
            if all(direct or (called & known) for direct, called in spans):
                known.add(name)
                changed = True
    return known


def _resolve_relative(base_dir, spec):
    root = os.path.normpath(os.path.join(base_dir, spec))
    for cand in (root + '.ts', root + '.tsx', root, os.path.join(root, 'index.ts')):
        if os.path.isfile(cand):
            return cand
    return None


def imported_helpers(src, path):
    """Imported names bound to a qualifying helper in a relative module."""
    found = set()
    if not path:
        return found
    for m in RELATIVE_NAMED_IMPORT.finditer(src):
        target = _resolve_relative(os.path.dirname(path), m.group(2))
        if target is None:
            continue
        if target not in _HELPER_FILE_CACHE:
            _HELPER_FILE_CACHE[target] = frozenset()   # break import cycles
            try:
                tsrc = open(target, encoding='utf-8', errors='replace').read()
            except OSError:
                continue
            tcode = blank_noncode(tsrc)
            _HELPER_FILE_CACHE[target] = frozenset(
                qualifying_helpers(tcode, tsrc, helper_definitions(tcode))
            )
        exported = _HELPER_FILE_CACHE[target]
        for part in m.group(1).split(','):
            bits = part.replace('type ', ' ').split()
            if len(bits) == 1 and bits[0] in exported:
                found.add(bits[0])
            elif len(bits) == 3 and bits[1] == 'as' and bits[0] in exported:
                found.add(bits[2])
    return found


def analyze(src, stats=None, path=None):
    """[(line, kind)] for every vacuous it()/test() block in one file."""
    code = blank_noncode(src)
    out = []
    local_defs = helper_definitions(code)
    imported = imported_helpers(src, path) - set(local_defs)
    helpers = qualifying_helpers(code, src, local_defs, frozenset(imported))
    # Everything OUTSIDE any it()/test() body: module-scope tables, shared
    # fixtures, beforeEach setup. A declaration there is genuinely visible to
    # every block; one inside ANOTHER block is not, and searching the whole
    # file let a same-named array in a sibling test exonerate a vacuous loop
    # here.
    _blocks = list(test_blocks(code))
    module_scope_parts = []
    cursor = 0
    for _name_at, _lo, _hi in _blocks:
        module_scope_parts.append(code[cursor:_lo])
        cursor = _hi
    module_scope_parts.append(code[cursor:])
    module_scope = '\n'.join(module_scope_parts)
    for name_at, lo, hi in _blocks:
        if stats is not None:
            stats[0] += 1
        body = code[lo:hi]
        counted = ASSERTION_COUNT.search(body)
        hits = [m.start() for m in ASSERTION.finditer(code, lo, hi)]
        hits = sorted(hits + helper_call_sites(code, lo, hi, helpers)
                      + supertest_hits(code, lo, hi))
        line = code.count('\n', 0, name_at) + 1
        if not hits:
            if counted:
                continue
            if EXCLUDE_CATCH_SWALLOW and CATCH_SWALLOW.search(body):
                continue  # owned by gate [11]'s assertion-free ratchet
            out.append((line, 'no-assertion'))
            continue
        # expect.hasAssertions() proves an assertion RAN; it cannot prove the
        # assertion meant anything, so it does not excuse a tautology.
        scope = src[lo:hi]
        real = [h for h in hits if not tautological(code, src, h, scope)]
        if not real:
            out.append((line, 'tautology'))
            continue
        if counted:
            continue
        regions = guarded_regions(code, lo, hi, module_scope + '\n' + code[lo:hi])
        if all(any(a <= h < b for a, b in regions) for h in real):
            out.append((line, 'guarded-only'))
    return out


# ----------------------------------------------------------------- modes ----
def collect_files(root):
    found = []
    for base, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d not in ('node_modules', 'dist', 'e2e')]
        for f in files:
            if f.endswith(TEST_SUFFIXES):
                found.append(os.path.join(base, f))
    return sorted(found)


SELFTEST_FLAG = [
    ("zero assertions", "it('renders', () => { render(<X/>); });"),
    # THE SCOPE HOLE. `proven_non_empty` searched the WHOLE FILE for a
    # declaration, so a same-named non-empty array in ANOTHER it() block
    # exonerated a genuinely vacuous loop in this one. The second block below
    # must still be flagged.
    ("same name declared non-empty in a SIBLING block",
     "it('first', () => { const rows = [1, 2];"
     " rows.forEach(r => expect(r).toBeTruthy()); });"
     "it('second', () => { const rows = screen.queryAllByRole('row');"
     " rows.forEach(r => expect(r).toBeVisible()); });"),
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
    # --- tautologies: the assertion runs and still cannot fail -------------
    ("expect(true).toBe(true)",
     "it('guard', () => { doThing(); expect(true).toBe(true); });"),
    ("expect(1).toBe(1)", "it('n', () => { expect(1).toBe(1); });"),
    ("identical string literals",
     "it('s', () => { expect('ok').toBe('ok'); });"),
    ("literal with a self-evident unary matcher",
     "it('t', () => { expect(true).toBeTruthy(); });"),
    ("undefined literal with toBeUndefined",
     "it('u', () => { expect(undefined).toBeUndefined(); });"),
    ("constant ordering comparison",
     "it('gt', () => { expect(2).toBeGreaterThan(1); });"),
    ("negated tautology",
     "it('not', () => { expect(true).not.toBe(false); });"),
    ("jsdom always has a body",
     "it('dom', () => { render(<X/>); expect(document.body).toBeTruthy(); });"),
    # THE RENDER-CONTAINER HOLE. ENV_CONSTANTS listed jsdom globals but not the
    # render result, so the four bodies below scored as REAL assertions. They
    # are not: render() builds container and attaches it before the component
    # mounts, so each one says only that render() returned. 1,373 portal bodies
    # sat in this hole while the gate reported 159 — and each of the 159 could
    # be silenced by appending one of these lines.
    ("RTL always returns a container",
     "it('r', () => { const { container } = render(<X/>);"
     " expect(container).toBeTruthy(); });"),
    ("RTL container is always attached to the document",
     "it('r', () => { const { container } = render(<X/>);"
     " expect(container).toBeInTheDocument(); });"),
    ("RTL always returns a baseElement",
     "it('r', () => { const { baseElement } = render(<X/>);"
     " expect(baseElement).toBeDefined(); });"),
    ("a render container behind a fallback is doubly unfailable",
     "it('r', () => { render(<X/>);"
     " const container = document.querySelector('.rdp') || document.body;"
     " expect(container).toBeTruthy(); });"),
    ("jsdom body is always in the document",
     "it('dom', () => { render(<X/>);"
     " expect(document.body).toBeInTheDocument(); });"),
    ("empty literals compared to themselves",
     "it('arr', () => { expect([]).toEqual([]); });"),
    ("expect.anything() asserts nothing about the value",
     "it('any', () => { expect(result).toEqual(expect.anything()); });"),
    ("several tautologies and nothing else",
     "it('many', () => { expect(true).toBe(true); expect(1).toBe(1); });"),
    ("a guarded real assertion is not rescued by an unconditional tautology",
     "it('mixed', () => { if (u) { expect(u.id).toBe(1); }"
     " expect(true).toBe(true); });"),
    ("an identifier compared with itself",
     "it('same', () => { expect(pdfGenerator).toBe(pdfGenerator); });"),
    ("a negated language literal",
     "it('not undefined', () => { expect(!undefined).toBe(true); });"),
    ("a typed literal binding compared with its source literal",
     "it('type', () => { const role: AppRole = 'teacher';"
     " expect(role).toBe('teacher'); });"),
    ("a test-authored regex run against a test-authored literal",
     "it('regex', () => { const email = 'a@example.com';"
     " const valid = /^[^@]+@[^@]+$/.test(email); expect(valid).toBe(true); });"),
    ("a test-authored literal array containing a test-authored literal",
     "it('array', () => { const roles = ['teacher', 'student'];"
     " const role = 'teacher'; expect(roles).toContain(role); });"),
    ("a length comparison derived entirely from test literals",
     "it('length', () => { const key = 'short';"
     " expect(key.length < 32).toBe(true); });"),
    ("a literal regex with a brace remains lexed and is still constant",
     "it('re', () => { expect(/^[{]/.test('{')).toBe(true); });"),
    ("catch after a sentinel throw that a sentinel also satisfies",
     "it('t', () => { try { f(); throw new Error('no'); }"
     " catch (e) { expect(e).toBeDefined(); } });"),
    ("catch whose try throws only conditionally",
     "it('t', () => { try { if (x) throw new Error('n'); f(); }"
     " catch (e) { expect(e.code).toBe('X'); } });"),
    ("sentinel helper that returns before asserting",
     "function expectGone(fn) { try { fn(); } catch (e) { return; }"
     " throw new Error('expected a refusal'); }\n"
     "it('t', () => { expectGone(() => f()); });"),
    ("expect() on a chain not rooted at supertest",
     "it('t', async () => { await client.get('/x').expect(404); });"),
    # Assertion helpers (2026-11-26): a call counts only when the helper's own
    # body provably throws on a failed assertion.
    ("look-alike helper that asserts nothing",
     "function expectSafe(x) { log(x); }\nit('t', () => { expectSafe(f()); });"),
    ("helper whose only assertion is conditional",
     "function expectMaybe(x) { if (x) { expect(x).toBe(1); } }\n"
     "it('t', () => { expectMaybe(f()); });"),
    ("helper that can return before it asserts",
     "function expectLate(x) { if (!x) return; expect(x).toBe(1); }\n"
     "it('t', () => { expectLate(f()); });"),
    ("helper whose only assertion is a tautology",
     "function expectNothing() { expect(true).toBe(true); }\n"
     "it('t', () => { run(); expectNothing(); });"),
    ("real helper called only inside an unproven loop",
     "function expectOne(x) { expect(x).toBe(1); }\n"
     "it('t', () => { for (const r of rows) expectOne(r); });"),
    ("one of two same-named helpers asserts nothing",
     "describe('a', () => { function expectX(v) { expect(v).toBe(1); } });\n"
     "describe('b', () => { function expectX(v) { log(v); }"
     " it('t', () => { expectX(f()); }); });"),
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
     "it('str', () => { expect(render('a.forEach(x => 1)')).toContain('forEach'); });"),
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
    # --- near-tautologies that DO test the product ------------------------
    ("literal on the right, real value on the left",
     "it('real', () => { expect(f()).toBe(true); });"),
    ("literal on the left, real value on the right",
     "it('real', () => { expect(true).toBe(f()); });"),
    ("constant subject with a real argument",
     "it('set', () => { expect(['a', 'b']).toContain(mode); });"),
    ("a DOM global is only vacuous when nothing is read off it",
     "it('text', () => { expect(document.body.textContent).toContain('Hi'); });"),
    ("a node queried OFF the render container is a real assertion",
     "it('q', () => { const { container } = render(<X/>);"
     " expect(container.querySelector('.row')).toBeInTheDocument(); });"),
    ("text read off the render container is a real assertion",
     "it('t', () => { const { container } = render(<X/>);"
     " expect(container.textContent).toContain('Hi'); });"),
    ("toBeInTheDocument on a queried node is a real assertion",
     "it('el', () => { expect(screen.getByRole('button')).toBeInTheDocument(); });"),
    ("one tautology beside one real assertion",
     "it('both', () => { expect(true).toBe(true); expect(f()).toBe(2); });"),
    ("expect.anything() as one field of a real shape assertion",
     "it('shape', () => { expect(spy).toHaveBeenCalledWith("
     "expect.anything(), 'x'); });"),
    ("expectTypeOf is a type assertion, not a value tautology",
     "it('types', () => { expectTypeOf(x).toEqualTypeOf<string>(); });"),
    ("template literal holding an interpolation is not a constant",
     "it('tpl', () => { expect(label).toBe(\x60a${n}\x60); });"),
    ("local helper that asserts unconditionally",
     "function expectDisabled(r) { expect(r).toMatchObject({ code: 'X' }); }\n"
     "it('t', () => { expectDisabled(run()); });"),
    ("async arrow helper awaiting a rejection assertion",
     "const expectCode = async (p, c) => { await expect(p).rejects.toMatchObject({ code: c }); };\n"
     "it('t', async () => { await expectCode(go(), 'X'); });"),
    ("concise arrow helper",
     "const expectOk = (r) => expect(r.ok).toBe(true);\nit('t', () => { expectOk(go()); });"),
    ("helper that delegates to another qualifying helper",
     "function expectA(x) { expect(x).toBe(1); }\nfunction expectB(x) { expectA(x); }\n"
     "it('t', () => { expectB(f()); });"),
    ("typed helper with a return annotation",
     "async function expectRow(ac: string, row: string): Promise<void> {"
     " expect(lookup(ac)).toBe(row); if (row === 'x') return other(); }\n"
     "it('t', async () => { await expectRow('a', 'b'); });"),
    ("catch after an unconditional sentinel throw provably runs",
     "it('t', () => { try { f(); throw new Error('not refused'); }"
     " catch (e) { expect(e.code).toBe('X'); } });"),
    ("sentinel helper: catch asserts, no throw reaches the trailing throw",
     "function expectDenied(fn) { try { fn(); } catch (e) { expect(e.code).toBe('X');"
     " return; } throw new Error('expected a denial'); }\n"
     "it('t', () => { expectDenied(() => f()); });"),
    ("helper returning a callback runner whose body asserts",
     "function scenario(d) { return inWorld(async (w) => { expect(await d(w)).toBe(1); }); }\n"
     "it('t', () => scenario(driver));"),
    ("supertest status expectation",
     "it('t', async () => { await request(app.getHttpServer()).post('/x').send({ a: 1 }).expect(404); });"),
    ("catch after fail() provably runs",
     "it('t', async () => { try { await go(); fail('expected throw'); }"
     " catch (e) { expect(e.code).toBe('X'); } });"),
]


def imported_helper_selftest():
    """A relatively imported helper counts only if its body asserts."""
    import tempfile
    bad = []
    with tempfile.TemporaryDirectory() as d:
        with open(os.path.join(d, 'fixture.spec-helper.ts'), 'w') as fh:
            fh.write("export async function expectCode(p, c) {"
                     " await expect(p).rejects.toMatchObject({ code: c }); }\n"
                     "export function expectQuiet(p) { return p; }\n")
        spec = os.path.join(d, 'x.spec.ts')
        real = ("import { expectCode as code } from './fixture.spec-helper';\n"
                "it('t', async () => { await code(go(), 'X'); });")
        fake = ("import { expectQuiet } from './fixture.spec-helper';\n"
                "it('t', () => { expectQuiet(go()); });")
        if analyze(real, None, spec):
            bad.append('expected CLEAN, got flagged: imported asserting helper')
        if len(analyze(fake, None, spec)) != 1:
            bad.append('expected FLAG, got clean: imported look-alike helper')
    return bad


def selftest():
    bad = []
    for label, src in SELFTEST_FLAG:
        if len(analyze(src)) != 1:
            bad.append('expected FLAG, got clean: ' + label)
    for label, src in SELFTEST_CLEAN:
        found = analyze(src)
        if found:
            bad.append('expected CLEAN, got ' + found[0][1] + ': ' + label)
    bad.extend(imported_helper_selftest())
    for b in bad:
        print('  ' + b)
    print('selftest cases: %d flag / %d clean + 2 imported-helper, failures: %d'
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
        for line, kind in analyze(src, stats, p):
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
    MODE=selftest SCAN_ROOT="$SCAN_ROOT" TEST_SUFFIXES="$TEST_SUFFIXES" EXCLUDE_CATCH_SWALLOW="$EXCLUDE_CATCH_SWALLOW" python3 -c "$SCANNER"
    exit $?
    ;;
  --list)
    MODE=list SCAN_ROOT="$SCAN_ROOT" TEST_SUFFIXES="$TEST_SUFFIXES" EXCLUDE_CATCH_SWALLOW="$EXCLUDE_CATCH_SWALLOW" python3 -c "$SCANNER"
    exit $?
    ;;
esac

# The detector must be proven able to fire before its number is believed.
SELFTEST_OUT=$(MODE=selftest SCAN_ROOT="$SCAN_ROOT" TEST_SUFFIXES="$TEST_SUFFIXES" EXCLUDE_CATCH_SWALLOW="$EXCLUDE_CATCH_SWALLOW" python3 -c "$SCANNER" 2>&1)
if [ $? -ne 0 ]; then
  echo "FAIL: vacuous-test detector selftest failed — its count means nothing."
  echo "$SELFTEST_OUT"
  exit 1
fi

RESULT=$(MODE=count SCAN_ROOT="$SCAN_ROOT" TEST_SUFFIXES="$TEST_SUFFIXES" EXCLUDE_CATCH_SWALLOW="$EXCLUDE_CATCH_SWALLOW" python3 -c "$SCANNER" 2>&1)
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
  echo "FAIL: scanned only $FILES $LABEL test files (expected >= $MIN_FILES)."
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
  TRANSITION=$(node scripts/shrink-only-ratchet-cli.mjs scalar "$BASELINE_FILE" "$COUNT") || exit 1
  echo "baseline $TRANSITION -> $COUNT (over $BLOCKS tests in $FILES $LABEL files)"
  exit 0
fi

# `#` lines are provenance, not data — strip them before the digit check so the
# baseline can record its own history. Bare-number baselines (the backend one)
# are unaffected.
BASELINE=$(sed 's/#.*//' "$BASELINE_FILE" 2>/dev/null | tr -d ' \t\r\n')
case "${BASELINE:-x}" in
  ''|*[!0-9]*)
    echo "FAIL: $BASELINE_FILE missing or not a number ('$BASELINE')."
    echo "      Seed it from a measured run: sh $0 --update"
    exit 1
    ;;
esac

echo "$LABEL vacuous tests: $COUNT (baseline $BASELINE) over $BLOCKS tests in $FILES files"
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
