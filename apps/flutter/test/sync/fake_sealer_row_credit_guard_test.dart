// INV-VERIFY-024-CLASS: Enumerates every Dart file under test and asserts no requirement-row title is credited after a successful FakeSealer seal.
// Guard: no test title credits a requirement row while its test reaches a
// successful `FakeSealer` seal.
//
// Production has only `RefusingIntentSealer` until the native custody ADR is
// approved (feature57_native_custody_prerequisite_test.dart), so behaviour
// observed after a fake seal succeeds is behaviour production cannot reach.
// Such a test may stay, titled NOT_PROVEN with the reason. A fake used only to
// exercise a refusal (authoring inside a throw expectation, or a failing fake)
// is fine. The scan itself lives in test/helpers/fake_sealer_credit_scan.dart.
//
// The fixtures under test/sync/fixtures/ are the two feature-57 row files as
// they stood at 2f094c38f1, before their FR-007 and FR-012 titles were
// corrected; they are `.txt` so no runner or row counter reads them as tests.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

import '../helpers/fake_sealer_credit_scan.dart';

Map<String, String> collectTestSourceFiles() => {
      for (final file in Directory('test').listSync(recursive: true))
        if (file is File && file.path.endsWith('.dart'))
          file.path: file.readAsStringSync(),
    };

/// A synthetic test file; `@REQ` and `@ROW` are filled in at run time so this
/// guard's own source holds no crediting title.
String _synthetic(String body, {String title = '@REQ @ROW: synthetic'}) => '''
import '../core/offline/intent/intent_test_support.dart';

void main() {
  test('$title', () async {
$body
  });
}
'''
    .replaceAll('@REQ', ['BP', 'SYNTHETIC', '001'].join('-'))
    .replaceAll('@ROW', ['FR', '901'].join('-'));

const _syntheticPath = 'test/sync/synthetic_test.dart';

void main() {
  final tree = collectTestSourceFiles();

  test('no crediting row-proof title reaches a successful FakeSealer seal', () {
    final found = [
      for (final entry in tree.entries)
        if (entry.key.endsWith('_test.dart'))
          ...scanFakeSealerCredits(entry.key, entry.value, tree),
    ];
    expect(
      found.map((f) => f.toString()),
      isEmpty,
      reason: 'retitle each with NOT_PROVEN (production at-rest intent sealer '
          'pending the native custody ADR) or prove it without the fake',
    );
  });

  test('the scan flags the pre-correction feature-57 FR-007 and FR-012 titles',
      () {
    List<int> flaggedLines(String fixture, String originalPath) =>
        scanFakeSealerCredits(
          originalPath,
          File('test/sync/fixtures/$fixture').readAsStringSync(),
          tree,
        ).map((f) => f.line).toList();

    // FR-012: the store is built over the fake through `_WireHarness` and the
    // imported `Harness`, never by a literal `FakeSealer(` in the test body.
    final b2 = flaggedLines(
      'feature57_native_rows_b_2_before.dart.txt',
      'test/sync/feature57_native_rows_b_2_test.dart',
    );
    expect(b2, [339]);

    // FR-007 seals through the fake; FR-006 (line 668) uses the fake only
    // behind a disabled release gate inside a throw expectation and is quiet.
    final a = flaggedLines(
      'feature57_native_rows_a_before.dart.txt',
      'test/sync/feature57_native_rows_a_test.dart',
    );
    expect(a, [760]);
  });

  test('the scan separates sealing, refusal-only and NOT_PROVEN uses', () {
    List<FakeSealerCredit> scan(String source) =>
        scanFakeSealerCredits(_syntheticPath, source, tree);

    const sealing = '''
    final store = IntentStore(memoryDb(), FakeSealer(), clock: () => 1);
    await IntentAuthor(store: store, gate: gateAll).author();
''';
    const failingFake = '''
    final store = IntentStore(memoryDb(), FakeSealer(failing: true));
    await IntentAuthor(store: store, gate: gateAll).author();
''';
    const refusalOnly = '''
    final store = IntentStore(memoryDb(), FakeSealer(), clock: () => 1);
    await expectLater(
      IntentAuthor(store: store, gate: disabled).author(),
      throwsA(isA<IntentRefusal>()),
    );
''';
    const viaHarness = '    await Harness().attendance();';

    // Authoring outside a throw expectation seals through the fake.
    expect(scan(_synthetic(sealing)), hasLength(1));

    // A harness that builds the fake counts the same as a literal fake.
    expect(scan(_synthetic(viaHarness)), hasLength(1));

    // A fake that always fails can never seal.
    expect(scan(_synthetic(failingFake)), isEmpty);

    // Authoring only inside a throw expectation is a refusal path.
    expect(scan(_synthetic(refusalOnly)), isEmpty);

    // A harness built in the group body beside the test is in scope too.
    final inGroup = _synthetic('    await h.attendance();').replaceFirst(
      'void main() {',
      'void main() {\n  final h = Harness();',
    );
    expect(scan(inGroup), hasLength(1));

    // The same sealing test titled NOT_PROVEN credits nothing.
    const notProven = '@REQ @ROW NOT_PROVEN (sealer faked): synthetic';
    expect(scan(_synthetic(viaHarness, title: notProven)), isEmpty);
  });
}
