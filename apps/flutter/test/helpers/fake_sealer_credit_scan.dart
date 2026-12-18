// Static scan for row-proof titles that credit a requirement row while the
// test reaches a successful `FakeSealer` seal.
//
// Production has only `RefusingIntentSealer` (lib/core/offline/intent/
// intent_sealer.dart) until the native custody ADR approves an at-rest
// representation, so any behaviour observed after a fake seal succeeds is
// behaviour production cannot reach. Such a test may stay, but its title must
// say NOT_PROVEN (feature57_native_custody_prerequisite_test.dart).
//
// The scan is lexical, not semantic. A test "reaches the fake" when its body,
// or a setUp/setUpAll in scope, constructs a non-failing `FakeSealer(` or calls
// a helper (top-level function, class or variable in the test tree) that does,
// outside an `expect`/`expectLater` that asserts a throw. Statements in the
// body of `main` or an enclosing group, beside the tests, count as in scope. It is exempt only
// when it authors exclusively inside such throw expectations: then the fake is
// used to exercise a refusal and never seals. Widget taps or service calls that
// seal inside lib/ are not refusal paths and are flagged.

/// One crediting title whose test reaches a successful fake seal.
final class FakeSealerCredit {
  const FakeSealerCredit(this.path, this.line, this.title);

  final String path;
  final int line;
  final String title;

  @override
  String toString() => '$path:$line: $title';
}

final _rowLabel = RegExp(r'\b(?:FR|US|NFR)-\d+(?:\.\d+)?\b');
final _requirementId = RegExp(r'\b(?:BP|INV)-[A-Z0-9]+(?:-[A-Z0-9]+)*-\d{3}\b');
final _seed = RegExp(r'(?<![\w.])FakeSealer\s*\((?!\s*failing\s*:\s*true)');
final _authorCall = RegExp(r'\.author\s*\(');
final _testCall = RegExp(r'(?<![\w.])(test|testWidgets|group)\s*\(');
final _setUpCall = RegExp(r'(?<![\w.])(setUp|setUpAll)\s*\(');
final _expectCall = RegExp(r'(?<![\w.])(expect|expectLater)\s*\(');
final _throwsMatcher = RegExp(r'\bthrows[A-Z]\w*');
final _constString = RegExp(
  r'''const\s+(\w+)\s*=\s*(?:'([^'\\]*)'|"([^"\\]*)")\s*;''',
);
final _leadingLiteral =
    RegExp(r'''^\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")''');
final _callable = RegExp(r'(?<![\w.$])([A-Za-z_]\w*)\s*(?:<[^<>;{}]*>)?\s*\(');
const _keywords = {
  'if',
  'for',
  'while',
  'switch',
  'catch',
  'return',
  'assert',
  'super',
  'this',
  'await',
  'new',
  'const',
  'throw',
  'main',
  'FakeSealer',
};

/// [source] with comment text and string-literal text replaced by spaces, so
/// bracket matching and code searches never see either. Offsets are kept.
String maskDart(String source) {
  final out = StringBuffer();
  // Each frame is a string delimiter (`'`, `"`, `'''`, `"""`, optionally raw)
  // or `{` for an interpolation's code.
  final stack = <String>[];
  var i = 0;
  void keep(int n) {
    out.write(source.substring(i, i + n));
    i += n;
  }

  void blank(int n) {
    for (var k = 0; k < n; k++) {
      out.write(source[i + k] == '\n' ? '\n' : ' ');
    }
    i += n;
  }

  while (i < source.length) {
    final inString = stack.isNotEmpty && stack.last != '{';
    if (inString) {
      final frame = stack.last;
      final raw = frame.startsWith('r');
      final quote = raw ? frame.substring(1) : frame;
      if (source.startsWith(quote, i)) {
        stack.removeLast();
        keep(quote.length);
      } else if (!raw && source[i] == r'\' && i + 1 < source.length) {
        blank(2);
      } else if (!raw && source.startsWith(r'${', i)) {
        stack.add('{');
        blank(2);
      } else {
        blank(1);
      }
      continue;
    }
    final inInterpolation = stack.isNotEmpty;
    if (source.startsWith('//', i)) {
      final end = source.indexOf('\n', i);
      blank((end < 0 ? source.length : end) - i);
    } else if (source.startsWith('/*', i)) {
      final end = source.indexOf('*/', i + 2);
      blank((end < 0 ? source.length : end + 2) - i);
    } else if (inInterpolation && source[i] == '{') {
      stack.add('{');
      blank(1);
    } else if (inInterpolation && source[i] == '}') {
      stack.removeLast();
      blank(1);
    } else {
      final raw = source[i] == 'r' &&
          (i == 0 || !RegExp(r'\w').hasMatch(source[i - 1])) &&
          i + 1 < source.length &&
          (source[i + 1] == "'" || source[i + 1] == '"');
      final at = raw ? i + 1 : i;
      if (at < source.length && (source[at] == "'" || source[at] == '"')) {
        final triple = source.startsWith(source[at] * 3, at);
        final quote = triple ? source[at] * 3 : source[at];
        stack.add(raw ? 'r$quote' : quote);
        if (inInterpolation) {
          blank(at - i + quote.length);
        } else {
          keep(at - i + quote.length);
        }
      } else if (inInterpolation) {
        blank(1);
      } else {
        keep(1);
      }
    }
  }
  return out.toString();
}

/// Index just past the bracket that closes the one at [open] in [masked].
int closeOf(String masked, int open) {
  const pairs = {'(': ')', '[': ']', '{': '}'};
  final opener = masked[open];
  final closer = pairs[opener]!;
  var depth = 0;
  for (var i = open; i < masked.length; i++) {
    final c = masked[i];
    if (c == opener) depth++;
    if (c == closer && --depth == 0) return i + 1;
  }
  return masked.length;
}

final class _Call {
  _Call(this.kind, this.start, this.open, this.close);
  final String kind;
  final int start;
  final int open;
  final int close;
  bool contains(_Call other) => open < other.open && other.close <= close;
}

List<_Call> _calls(String masked, RegExp pattern) => [
      for (final m in pattern.allMatches(masked))
        _Call(
          m.group(1)!,
          m.start,
          m.end - 1,
          closeOf(masked, m.end - 1),
        ),
    ];

/// The title a test/group call names: its leading adjacent string literals,
/// with `$name` / `${name}` resolved from same-file string constants.
String _title(String source, int open, Map<String, String> consts) {
  final parts = <String>[];
  var rest = source.substring(open + 1);
  while (true) {
    final m = _leadingLiteral.firstMatch(rest);
    if (m == null) break;
    parts.add(m.group(1) ?? m.group(2)!);
    rest = rest.substring(m.end);
  }
  return parts.join().replaceAllMapped(
        RegExp(r'\$\{(\w+)\}|\$(\w+)'),
        (m) => consts[m.group(1) ?? m.group(2)] ?? m.group(0)!,
      );
}

/// Whether [title] credits a row under the row-proof convention.
bool creditsRow(String title) =>
    !title.contains('NOT_PROVEN') &&
    _rowLabel.hasMatch(title) &&
    _requirementId.hasMatch(title);

/// [masked] with every expect/expectLater that asserts a throw blanked.
String _withoutThrowExpectations(String masked) {
  final chars = masked.split('');
  for (final call in _calls(masked, _expectCall)) {
    if (_throwsMatcher.hasMatch(masked.substring(call.open, call.close))) {
      for (var i = call.start; i < call.close; i++) {
        if (chars[i] != '\n') chars[i] = ' ';
      }
    }
  }
  return chars.join();
}

/// Top-level declarations of [masked]: name and full text.
Iterable<(String, String)> _topLevel(String masked) sync* {
  var i = 0;
  while (i < masked.length) {
    while (i < masked.length && masked[i].trim().isEmpty) {
      i++;
    }
    if (i >= masked.length) break;
    final start = i;
    var depth = 0;
    while (i < masked.length) {
      final c = masked[i++];
      if (c == '(' || c == '[' || c == '{') depth++;
      if (c == ')' || c == ']') depth--;
      if (c == '}' && --depth == 0) {
        final next = masked.substring(i).trimLeft();
        if (!next.startsWith(';') && !next.startsWith(')')) break;
      }
      if (c == ';' && depth == 0) break;
    }
    final text = masked.substring(start, i);
    final header = text.split(RegExp(r'[{=;]|=>')).first;
    final kind =
        RegExp(r'\b(?:class|mixin|enum|extension)\s+(\w+)').firstMatch(header);
    final variable =
        RegExp(r'^(?:late\s+)?(?:final|const|var)\b[^=]*?(\w+)\s*$')
            .firstMatch(text.split('=').first.trim());
    final function = _callable.firstMatch(header);
    final name = kind?.group(1) ?? variable?.group(1) ?? function?.group(1);
    if (name != null && !_keywords.contains(name)) yield (name, text);
  }
}

/// Function and method declarations at any depth of [masked]: name, body.
Iterable<(String, String)> _functions(String masked) sync* {
  for (final m in _callable.allMatches(masked)) {
    final name = m.group(1)!;
    if (_keywords.contains(name)) continue;
    final paramsClose = closeOf(masked, m.end - 1);
    final after = RegExp(r'^\s*(?:async\*?|sync\*)?\s*(\{|=>)')
        .firstMatch(masked.substring(paramsClose));
    if (after == null) continue;
    final bodyStart = paramsClose +
        after.start +
        after.group(0)!.length -
        after.group(1)!.length;
    if (after.group(1) == '{') {
      yield (name, masked.substring(bodyStart, closeOf(masked, bodyStart)));
    } else {
      // An arrow body ends at the `;`, `,` or closing bracket of its depth.
      var depth = 0;
      var i = bodyStart + 2;
      while (i < masked.length) {
        final c = masked[i];
        if ('([{'.contains(c)) depth++;
        if (')]}'.contains(c) && --depth < 0) break;
        if ((c == ';' || c == ',') && depth == 0) break;
        i++;
      }
      yield (name, masked.substring(bodyStart, i));
    }
  }
}

RegExp _reference(String name) =>
    RegExp('(?<![\\w\$])${RegExp.escape(name)}(?![\\w\$])');

/// Names whose declarations satisfy [base] directly or through each other.
Set<String> _closure(
  List<(String, String)> declarations,
  bool Function(String text) base,
) {
  final names = <String>{};
  var changed = true;
  while (changed) {
    changed = false;
    for (final (name, text) in declarations) {
      if (names.contains(name)) continue;
      final hits = base(text) ||
          names.any((n) => n != name && _reference(n).hasMatch(text));
      if (hits) {
        names.add(name);
        changed = true;
      }
    }
  }
  return names;
}

bool _mentionsAny(String text, Set<String> names) =>
    names.any((n) => _reference(n).hasMatch(text));

final _directive =
    RegExp(r"""^\s*(?:import|export)\s+'([^']+)'""", multiLine: true);

/// The test-tree libraries [source] (at [path]) imports or re-exports,
/// transitively, keyed by the same normalised relative path as [tree].
List<String> importedSupport(
  String path,
  String source,
  Map<String, String> tree,
) {
  final seen = <String>{};
  final pending = [(path, source)];
  while (pending.isNotEmpty) {
    final (from, text) = pending.removeLast();
    for (final m in _directive.allMatches(text)) {
      final target = m.group(1)!;
      if (target.contains(':')) continue;
      final resolved = Uri.file(from).resolve(target).toFilePath();
      final library = tree[resolved];
      if (library != null && seen.add(resolved)) {
        pending.add((resolved, library));
      }
    }
  }
  return [for (final p in seen) tree[p]!];
}

/// Crediting titles in [testSource] whose test reaches a successful fake seal.
///
/// [path] is where the test lives (imports resolve against it); [tree] maps
/// every helper library of the test tree by relative path. Only the helpers
/// [testSource] imports, directly or through another helper, are consulted,
/// so two helpers that declare the same public name never stand in for each
/// other.
List<FakeSealerCredit> scanFakeSealerCredits(
  String path,
  String testSource,
  Map<String, String> tree,
) {
  final masked = maskDart(testSource);
  final maskedSupport = [
    for (final s in importedSupport(path, testSource, tree)) maskDart(s),
  ];
  final declarations = [
    for (final s in maskedSupport)
      ..._topLevel(s).where((d) => !d.$1.startsWith('_')),
    ..._topLevel(masked),
  ];
  final carriers = _closure(declarations, _seed.hasMatch);
  final functions = [
    for (final s in maskedSupport) ..._functions(s),
    ..._functions(masked),
  ];
  final authors = _closure(functions, _authorCall.hasMatch);
  bool reachesFake(String text) =>
      _seed.hasMatch(text) || _mentionsAny(text, carriers);
  bool authorsIn(String text) =>
      _authorCall.hasMatch(text) ||
      authors.any(
        (n) => RegExp('(?<![\\w\$])${RegExp.escape(n)}\\s*\\(').hasMatch(text),
      );

  final consts = {
    for (final m in _constString.allMatches(testSource))
      m.group(1)!: m.group(2) ?? m.group(3)!,
  };
  final calls = _calls(masked, _testCall);
  final groups = calls.where((c) => c.kind == 'group').toList();
  final setUps = _calls(masked, _setUpCall);
  // Statements shared by the tests of `main` or a group: its body with every
  // nested test, group and setUp call blanked (in-scope setUps are added
  // separately), so `final h = Harness();` beside the tests is seen.
  String shared(int open, int close) {
    final chars = masked.substring(open, close).split('');
    for (final call in [...calls, ...setUps]) {
      if (call.start >= open && call.close <= close) {
        for (var i = call.start - open; i < call.close - open; i++) {
          if (chars[i] != '\n') chars[i] = ' ';
        }
      }
    }
    return chars.join();
  }

  final mainHeader = RegExp(r'(?<![\w.])main\s*\([^)]*\)\s*(?:async\s*)?\{')
      .firstMatch(masked);
  final mainShared = mainHeader == null
      ? ''
      : shared(mainHeader.end - 1, closeOf(masked, mainHeader.end - 1));
  final found = <int, FakeSealerCredit>{};
  for (final test in calls.where((c) => c.kind != 'group')) {
    final ancestors = groups.where((g) => g.contains(test)).toList();
    final scope = StringBuffer(masked.substring(test.open, test.close))
      ..write(mainShared);
    for (final g in ancestors) {
      scope.write(shared(g.open, g.close));
    }
    for (final s in setUps) {
      final container = groups.where((g) => g.contains(s));
      if (container.every((g) => g.contains(test))) {
        scope.write(masked.substring(s.open, s.close));
      }
    }
    final full = scope.toString();
    final outside = _withoutThrowExpectations(full);
    if (!reachesFake(outside)) continue;
    final refusalOnly = authorsIn(full) && !authorsIn(outside);
    if (refusalOnly) continue;
    for (final call in [...ancestors, test]) {
      final title = _title(testSource, call.open, consts);
      if (creditsRow(title)) {
        final line =
            '\n'.allMatches(testSource.substring(0, call.start)).length + 1;
        found[line] = FakeSealerCredit(path, line, title);
      }
    }
  }
  return found.values.toList()..sort((a, b) => a.line.compareTo(b.line));
}
