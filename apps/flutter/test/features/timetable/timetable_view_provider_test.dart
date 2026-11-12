// Coverage-map anchor (PRODUCT-D4-BPB-TERTIARY-TIMETABLE, US-89.6):
// timetable view provider BP-BLUEPRINT-0513-R03-AC-001.

import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/providers/timetable_current_sync.dart';
import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';

import 'current_view_fakes.dart';

void main() {
  late AppDatabase db;
  setUp(() => db = AppDatabase(NativeDatabase.memory()));
  tearDown(() async => db.close());

  Future<TimetableFeed> sync(CurrentViewApi api, String scope) =>
      syncCurrentTimetable(
        api: api,
        dao: db.timetableDao,
        tenantId: 'tenant-1',
        feedScope: 'user-1:org-1:$scope',
        scope: scope == 'staff' ? 'school' : 'mine',
        now: DateTime.now().toUtc(),
        isCurrent: () => true,
      );

  group('timetable view provider', () {
    test(
      'BP-BLUEPRINT-0513-R03-AC-001 returns only the currently authorized '
      'published or superseding version',
      () async {
        // A learner and a teacher each had version 7 cached; it was withdrawn
        // with its draft kept and superseded by version 8.
        for (final scope in ['student', 'teacher']) {
          await sync(CurrentViewApi([currentViewBody()]), scope);
          final feed = await sync(
            CurrentViewApi([
              currentViewBody(
                versionId: 'version-8',
                versionNo: 8,
                pointerVersion: 5,
                slots: [currentSlot(2)],
              ),
            ]),
            scope,
          );
          expect(feed.freshness!.versionId, 'version-8', reason: scope);
          expect(
            feed.rows.every((row) => row['version_id'] == 'version-8'),
            isTrue,
            reason: scope,
          );
          expect(feed.replacedVersionNo, 7, reason: scope);
        }
        // The draft kept by the withdrawal is never accepted as current.
        await expectLater(
          sync(CurrentViewApi([currentViewBody(state: 'draft')]), 'student'),
          throwsA(isA<FormatException>()),
        );
        // With no successor, nothing is shown at all.
        final none = await sync(
          CurrentViewApi([
            currentViewError(404, 'TIMETABLE.NO_PUBLISHED_VERSION'),
          ]),
          'student',
        );
        expect(none.rows, isEmpty);
        expect(none.mayShowSchedule, isFalse);
      },
    );
  });
}
