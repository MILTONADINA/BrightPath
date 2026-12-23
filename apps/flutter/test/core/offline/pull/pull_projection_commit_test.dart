// AC2 and AC4: the page, its tombstones and the checkpoint commit together;
// replay is harmless and equal timestamps lose nothing (FR-016, FR-017).
import 'dart:io';

import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/offline/pull/pull_client.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import 'projection_support.dart';

Map<String, dynamic> _student(String id, {String name = 'A'}) =>
    {'id': id, 'first_name': name, 'updated_at': '2026-01-01T00:00:00Z'};

Map<String, dynamic> _first() => pack(
      rows: {
        'students': [_student('s1'), _student('s2')],
        'classes': [
          {'id': 'k1', 'name': 'One'},
          {'id': 'k2', 'name': 'Two'},
        ],
      },
      cursor: 'c1.sig',
    );

Map<String, dynamic> _second() => pack(
      rows: {
        'students': [_student('s3')],
      },
      gone: {
        'students': ['s1'],
        'classes': ['k2'],
      },
      cursor: 'c2.sig',
    );

void main() {
  late ProjectionHarness h;

  setUp(() async {
    h = ProjectionHarness()..serve(_first());
    expect(await h.pull(), PullOutcome.applied);
  });
  tearDown(() => h.db.close());

  test(
    'BP-OFFLINE-PULL-001 FR-016: a page, its tombstones and the checkpoint are '
    'committed together',
    () async {
      h.serve(_second());
      expect(await h.pull(), PullOutcome.applied);
      expect(h.sent.last['cursor'], 'c1.sig');
      expect(
        (await h.stored()).keys.toSet(),
        {'students/s2', 'students/s3', 'classes/k1'},
      );
      expect(await h.cursor(), 'c2.sig');
    },
  );

  test(
    'BP-OFFLINE-PULL-001 FR-016: a checkpoint that cannot be written keeps '
    'none of the page',
    () async {
      final before = await h.stored();
      await h.failOn('INSERT', 'sync_pull_checkpoints');
      h.serve(_second());
      await expectLater(h.pull(), throwsA(anything));
      expect(await h.stored(), before);
      expect(await h.cursor(), 'c1.sig');
    },
  );

  test(
    'BP-OFFLINE-PULL-001 FR-016: replaying the same page changes nothing',
    () async {
      h.serve(_second());
      expect(await h.pull(), PullOutcome.applied);
      final once = await h.stored();
      expect(await h.pull(), PullOutcome.applied);
      expect(await h.stored(), once);
      expect(await h.totalRows(), once.length);
      expect(await h.cursor(), 'c2.sig');
    },
  );

  test(
    'BP-OFFLINE-PULL-001 FR-017: rows and changes sharing one timestamp are '
    'all applied',
    () async {
      // s1 and s2 already share updated_at; the change to s2 keeps it too.
      expect((await h.stored()).keys, containsAll(['students/s1']));
      h.serve(
        pack(
          rows: {
            'students': [_student('s2', name: 'Changed'), _student('s4')],
          },
          cursor: 'c2.sig',
        ),
      );
      expect(await h.pull(), PullOutcome.applied);
      final rows = await h.stored();
      expect(rows.keys, containsAll(['students/s1', 'students/s4']));
      expect(rows['students/s2'], contains('Changed'));
    },
  );

  test(
    'BP-OFFLINE-PULL-001 FR-017: a failure halfway through a tombstone page '
    'keeps the old cursor and rows across a restart, and the replay applies',
    () async {
      final dir = await Directory.systemTemp.createTemp('bp_pulled_rows');
      addTearDown(() => dir.delete(recursive: true));
      final file = File('${dir.path}/projection.sqlite');
      final before = ProjectionHarness(
        database: AppDatabase(NativeDatabase(file)),
      )..serve(_first());
      expect(await before.pull(), PullOutcome.applied);
      final kept = await before.stored();
      // The students tombstone has run when the classes one fails.
      await before.failOn('DELETE', 'pulled_rows', "OLD.row_id = 'k2'");
      before.serve(_second());
      await expectLater(before.pull(), throwsA(anything));
      await before.db.close();

      final after = ProjectionHarness(
        database: AppDatabase(NativeDatabase(file)),
      )..serve(_second());
      addTearDown(after.db.close);
      expect(await after.stored(), kept);
      expect(await after.cursor(), 'c1.sig');

      await after.db.customStatement('DROP TRIGGER simulated_failure');
      expect(await after.pull(), PullOutcome.applied);
      expect(after.sent.last['cursor'], 'c1.sig');
      expect(
        (await after.stored()).keys.toSet(),
        {'students/s2', 'students/s3', 'classes/k1'},
      );
      expect(await after.cursor(), 'c2.sig');
    },
  );
}
