// FR-013 (BP-TIMETABLE-VIEW-001): the native view reads GET /timetables/current,
// the projection of the one currently published (or superseding) version, with
// version id, school timezone, observation time and freshness; empty, denied
// and cross-school answers are labelled and reveal no schedule.

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/providers/timetable_current_loader.dart';
import 'package:brightpath/features/timetable/providers/timetable_view_provider.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_auth_notifier.dart';
import 'current_view_fakes.dart';

void main() {
  late AppDatabase db;
  setUp(() => db = AppDatabase(NativeDatabase.memory()));
  tearDown(() async => db.close());

  Future<TimetableFeed> load(
    CurrentViewApi api, {
    List<String> roles = const ['teacher'],
    String? userId = 'user-1',
  }) async {
    final container = ProviderContainer(
      // Riverpod retries FormatException by default; a contract failure must
      // reach the test as a failure, not as an endless loading state.
      retry: (_, __) => null,
      overrides: [
        authProvider.overrideWith(
          () => FakeAuthNotifier(fakeRoles: roles, fakeUserId: userId),
        ),
        apiClientProvider.overrideWithValue(api),
        appDatabaseProvider.overrideWithValue(db),
      ],
    );
    addTearDown(container.dispose);
    container.listen(timetableFeedProvider, (_, __) {});
    return container.read(timetableFeedProvider.future);
  }

  group('FR-013 current published view', () {
    test('reads only GET /timetables/current, never a legacy feed', () async {
      final api = CurrentViewApi([currentViewBody()]);
      final feed = await load(api);
      expect(api.paths, everyElement(timetableCurrentPath));
      expect(feed.status, TimetableFeedStatus.current);
      expect(feed.rows, hasLength(1));
    });

    test(
      'labels version id, number, school timezone and observation time',
      () async {
        final feed = await load(CurrentViewApi([currentViewBody()]));
        expect(feed.freshness!.versionId, 'version-7');
        expect(feed.freshness!.versionNo, 7);
        expect(feed.freshness!.schoolTimezone, 'Africa/Nairobi');
        expect(feed.observedAt, DateTime.parse('2026-11-12T08:00:00.000Z'));
      },
    );

    test(
      'a teacher asks for their own projection, staff for the school',
      () async {
        final teacher = CurrentViewApi([currentViewBody()]);
        await load(teacher);
        expect(teacher.queries.single['scope'], 'mine');

        final admin = CurrentViewApi([currentViewBody()]);
        await load(admin, roles: const ['principal']);
        expect(admin.queries.single['scope'], 'school');
      },
    );

    test('pages through every slot of one version (<= 100 per page)', () async {
      final api = CurrentViewApi([
        currentViewBody(
          slots: [currentSlot(1), currentSlot(2)],
          hasMore: true,
          nextCursor: 2,
        ),
        currentViewBody(slots: [currentSlot(3)]),
      ]);
      final feed = await load(api);
      expect(feed.rows.map((r) => r['slot_no']), [1, 2, 3]);
      expect(api.queries.first['limit'], 100);
      expect(api.queries.last['cursor'], 2);
    });

    test('a version change between pages fails the whole read', () async {
      final api = CurrentViewApi([
        currentViewBody(hasMore: true, nextCursor: 1),
        currentViewBody(versionId: 'version-8', slots: [currentSlot(2)]),
      ]);
      await expectLater(load(api), throwsA(isA<FormatException>()));
    });

    test(
      'slots become school-local rows the screen and dashboard read',
      () async {
        final feed = await load(
          CurrentViewApi([
            currentViewBody(slots: [currentSlot(5, day: 3, start: '10:00')]),
          ]),
        );
        final row = feed.rows.single;
        expect(row['id'], 'version-7:5');
        expect(row['day_of_week'], 3);
        expect(row['start_time'], '10:00');
        expect(row['end_time'], '08:40');
      },
    );

    test(
      'TIMETABLE.NO_PUBLISHED_VERSION is the empty state, no schedule',
      () async {
        final feed = await load(
          CurrentViewApi([
            currentViewError(404, 'TIMETABLE.NO_PUBLISHED_VERSION'),
          ]),
        );
        expect(feed.status, TimetableFeedStatus.noPublishedVersion);
        expect(feed.rows, isEmpty);
        expect(feed.mayShowSchedule, isFalse);
      },
    );

    test('denied with nothing cached is a generic unavailable', () async {
      final feed = await load(
        CurrentViewApi([currentViewError(403, 'TIMETABLE.CAPABILITY_DENIED')]),
      );
      expect(feed.status, TimetableFeedStatus.unavailable);
      expect(feed.rows, isEmpty);
    });

    test('a cross-school or disabled answer reveals nothing', () async {
      final feed = await load(
        CurrentViewApi([currentViewError(404, 'RELEASE.OPERATION.DISABLED')]),
      );
      expect(feed.status, TimetableFeedStatus.unavailable);
      expect(feed.freshness, isNull);
      expect(feed.rows, isEmpty);
    });

    test('a parent-only account stays disabled and sends no request', () async {
      final api = CurrentViewApi(const []);
      final feed = await load(api, roles: const ['parent']);
      expect(api.paths, isEmpty);
      expect(feed.status, TimetableFeedStatus.unavailable);
    });
  });
}
