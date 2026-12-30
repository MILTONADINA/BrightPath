// Feature 57 FR-018 (BP-OFFLINE-PULL-001), native side, through the pumped
// timetable screen: "A cached timetable (or any cached projection) MUST
// display its observation time and stay inside its independently accepted
// custody/expiry boundary; authenticated observation of assignment revocation
// or expiry MUST trigger the approved lock/purge, and an offline client is not
// claimed to learn remote revocation instantly."
//
// Real path: syncCurrentTimetable writes the server answer into the Drift
// timetable cache (NativeDatabase.memory), the offline/denied answers are
// decided by the production custody code, and the resulting feed is rendered
// by the production TimetableScreen. Only the HTTP boundary
// (CurrentViewApi) and the clock passed to the sync are faked.
//
// The custody boundary is the server-issued `custody_minutes` of the view
// (backend authority); the client only enforces it.

import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/providers/timetable_current_sync.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:drift/native.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import '../features/timetable/current_view_fakes.dart';
import '../features/timetable/screens/timetable_screen_test_helpers.dart';

const _req = 'BP-OFFLINE-PULL-001';
const _tenant = 'tenant';
const _scope = 'teacher:school:teacher';
final _en = lookupAppLocalizations(const Locale('en'));

Future<TimetableFeed> _sync(
  AppDatabase db,
  List<CurrentViewAnswer> answers,
  DateTime now,
) =>
    syncCurrentTimetable(
      api: CurrentViewApi(answers),
      dao: db.timetableDao,
      tenantId: _tenant,
      feedScope: _scope,
      scope: 'mine',
      now: now,
      isCurrent: () => true,
    );

Future<List<Map<String, dynamic>>> _cachedRows(AppDatabase db) async =>
    (await readCachedTimetable(db.timetableDao, _tenant, feedScope: _scope))
        .rows;

Map<String, dynamic> _view(DateTime observed) => currentViewBody(
      observedAt: observed.toIso8601String(),
      custodyMinutes: 60,
    );

void main() {
  late AppDatabase db;
  setUp(() => db = AppDatabase(NativeDatabase.memory()));
  tearDown(() async => db.close());

  group('$_req FR-018 cached projection display, custody and purge', () {
    testWidgets(
      '$_req FR-018: an offline read of the Drift cache is rendered with its '
      'observation time, labelled offline and never as live',
      (tester) async {
        final now = DateTime.now().toUtc();
        final offline = (await tester.runAsync(() async {
          await _sync(db, [_view(now)], now);
          return _sync(db, [currentViewOffline()], now);
        }))!;
        expect(offline.isFromCache, isTrue);
        expect(offline.mayShowSchedule, isTrue);
        expect(offline.observedAt, now);

        await tester.pumpWidget(buildScreen(Future.value(offline)));
        await tester.pumpAndSettle();

        expect(
          find.text(_en.offlineLastSynced(_en.justNow)),
          findsOneWidget,
          reason: 'the cached copy must display when it was observed',
        );
        expect(
          find.textContaining('Last updated'),
          findsNothing,
          reason: 'an offline copy is never presented as a live answer',
        );
        expect(find.text(_en.timetableLockedTitle), findsNothing);
      },
    );

    testWidgets(
      '$_req FR-018: an authenticated revocation observation purges the Drift '
      'scope and the screen shows the lock, not the schedule',
      (tester) async {
        final now = DateTime.now().toUtc();
        final (locked, rows) = (await tester.runAsync(() async {
          await _sync(db, [_view(now)], now);
          expect(await _cachedRows(db), hasLength(1));
          final feed = await _sync(
            db,
            [currentViewError(403, 'TIMETABLE.CAPABILITY_DENIED')],
            now,
          );
          return (feed, await _cachedRows(db));
        }))!;
        expect(locked.status, TimetableFeedStatus.locked);
        expect(rows, isEmpty, reason: 'revocation purges the cached scope');

        await tester.pumpWidget(buildScreen(Future.value(locked)));
        await tester.pumpAndSettle();
        expect(find.text(_en.timetableLockedTitle), findsOneWidget);
        expect(find.text(_en.timetableLockedBody), findsOneWidget);
      },
    );

    testWidgets(
      '$_req FR-018: past the server-issued custody boundary the offline copy '
      'is purged and the screen shows it expired',
      (tester) async {
        final now = DateTime.now().toUtc();
        final (expired, rows) = (await tester.runAsync(() async {
          await _sync(db, [_view(now)], now);
          final feed = await _sync(
            db,
            [currentViewOffline()],
            now.add(const Duration(minutes: 61)),
          );
          return (feed, await _cachedRows(db));
        }))!;
        expect(expired.status, TimetableFeedStatus.expired);
        expect(expired.mayShowSchedule, isFalse);
        expect(rows, isEmpty, reason: 'an expired copy is purged');

        await tester.pumpWidget(buildScreen(Future.value(expired)));
        await tester.pumpAndSettle();
        expect(find.text(_en.timetableExpiredTitle), findsOneWidget);
        expect(find.text(_en.timetableExpiredBody), findsOneWidget);
      },
    );

    testWidgets(
      '$_req FR-018: inside the custody boundary an offline client keeps the '
      'copy: it cannot learn remote revocation without an authenticated answer',
      (tester) async {
        final now = DateTime.now().toUtc();
        final (offline, rows) = (await tester.runAsync(() async {
          await _sync(db, [_view(now)], now);
          final feed = await _sync(
            db,
            [currentViewOffline()],
            now.add(const Duration(minutes: 59)),
          );
          return (feed, await _cachedRows(db));
        }))!;
        expect(offline.status, isNot(TimetableFeedStatus.locked));
        expect(offline.mayShowSchedule, isTrue);
        expect(offline.isFromCache, isTrue);
        expect(rows, hasLength(1));
      },
    );
  });
}
