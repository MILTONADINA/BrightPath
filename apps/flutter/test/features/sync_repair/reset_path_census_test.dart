// INV-VERIFY-024-CLASS: Enumerates every Dart file under lib and asserts the queue delete is reached only through the one reset path.
// test/features/sync_repair/reset_path_census_test.dart
//
// BP-OFFLINE-REPAIR-001 (FR-023): failed offline work has one way to be
// deleted. No production Dart file may reach the queue delete outside the reset
// path and the queue itself.

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

/// A call or a tear-off of the failed-work delete, or of the mutation behind it.
final _delete = RegExp(
  r'\bdiscardFailed\b|\bSyncFailedQueueMutations\s*\.\s*discard\b',
);
final _comment = RegExp(r'//[^\n]*|/\*[\s\S]*?\*/');

/// The queue itself: where the delete is declared.
const _queueFiles = {
  'lib/core/offline/sync_queue_scoped_ops.dart',
  'lib/core/offline/sync_failed_queue_mutations.dart',
};

/// The reset caller, which runs it through `resetOwnFailedIntents`.
const _resetPath = 'lib/features/sync_repair/screens/sync_repair_screen.dart';

/// The one other caller: the confirmed delete of one row with no school, which
/// no school's reset policy or server advisory can cover (ruled 2026-12-23).
const _unmatchedPath =
    'lib/features/offline_attention/unmatched_work_discard.dart';

/// Every file that reaches the delete more often than it may.
List<String> secondCallers(Map<String, String> sources) => [
      for (final entry in sources.entries)
        if (!_queueFiles.contains(entry.key) &&
            _delete.allMatches(entry.value.replaceAll(_comment, '')).length >
                (entry.key == _resetPath || entry.key == _unmatchedPath
                    ? 1
                    : 0))
          entry.key,
    ];

/// A conflicted row is evidence: nothing outside the queue may discard one.
final _conflictDiscard = RegExp(
  r'\bdiscardConflict(?:ed|ById|edAtomically)?\b',
);
const _conflictQueueFiles = {
  'lib/core/offline/sync_queue_scoped_ops.dart',
  'lib/core/offline/sync_queue_conflict_ops.dart',
  'lib/core/offline/sync_queue_conflict_mutations.dart',
};

/// The caller of the confirmed "use the server version" for one row; the
/// school-less delete is the other.
const _conflictPath =
    'lib/features/sync_repair/data/sync_conflict_discard.dart';

List<String> conflictDiscarders(Map<String, String> sources) => [
      for (final entry in sources.entries)
        if (!_conflictQueueFiles.contains(entry.key) &&
            _conflictDiscard
                    .allMatches(entry.value.replaceAll(_comment, ''))
                    .length >
                (entry.key == _conflictPath || entry.key == _unmatchedPath
                    ? 1
                    : 0))
          entry.key,
    ];

Map<String, String> productionSources() => {
      for (final file in Directory('lib').listSync(recursive: true))
        if (file is File && file.path.endsWith('.dart'))
          file.path: file.readAsStringSync(),
    };

void main() {
  test('AC5 no production file deletes failed work outside the reset path', () {
    final sources = productionSources();

    expect(secondCallers(sources), isEmpty);
    expect(sources[_resetPath], contains('resetOwnFailedIntents('));
    expect(_delete.allMatches(sources[_resetPath]!), hasLength(1));
  });

  test('AC5 a second caller, tear-off or direct mutation fails the census', () {
    final sources = productionSources();
    for (final planted in [
      'Future<void> f(q) => q.discardFailed(userId: "u", tenantId: "t");',
      'final onTap = queue.discardFailed;',
      'int f(q) => SyncFailedQueueMutations.discard(q);',
    ]) {
      expect(
        secondCallers({...sources, 'lib/features/planted.dart': planted}),
        ['lib/features/planted.dart'],
        reason: planted,
      );
    }
    expect(
      secondCallers({
        ...sources,
        _resetPath: '${sources[_resetPath]}\nfinal again = q.discardFailed;',
      }),
      [_resetPath],
    );
    expect(
      secondCallers({
        ...sources,
        'lib/features/planted.dart': '// discardFailed(\n/* discardFailed( */',
      }),
      isEmpty,
    );
  });

  test('the school-less delete uses owner-scoped removals, from one button',
      () {
    final sources = productionSources();

    expect(sources[_unmatchedPath], contains('discardFailed('));
    expect(sources[_unmatchedPath], contains('discardConflictById('));
    expect(
      [
        for (final entry in sources.entries)
          if (entry.value.replaceAll(_comment, '').contains(
                    'discardUnmatchedChange(',
                  ) &&
              entry.key != _unmatchedPath)
            entry.key,
      ],
      ['lib/features/offline_attention/unmatched_work_tile.dart'],
    );
  });

  test('only the confirmed one-row paths discard a conflicted row', () {
    final sources = productionSources();

    expect(conflictDiscarders(sources), isEmpty);
    expect(_conflictDiscard.allMatches(sources[_conflictPath]!), hasLength(1));
    expect(sources[_conflictPath], contains('discardConflictById('));
    expect(
      conflictDiscarders({
        ...sources,
        _conflictPath:
            '${sources[_conflictPath]}\nfinal again = q.discardConflicted;',
      }),
      [_conflictPath],
    );
  });

  test('a conflict discard call or tear-off fails the census', () {
    final sources = productionSources();
    for (final planted in [
      'f(q) => q.discardConflictById("id");',
      'f(q) => q.discardConflicted(userId: "u");',
      'final onTap = queue.discardConflictedAtomically;',
      'int f(q) => SyncQueueConflictMutations.discardConflicted(q);',
    ]) {
      expect(
        conflictDiscarders(
          {...sources, 'lib/features/planted.dart': planted},
        ),
        ['lib/features/planted.dart'],
        reason: planted,
      );
    }
  });
}
