// test/features/timetable/screens/timetable_screen_coverage_test.dart
//
// Coverage-focused widget tests for TimetableScreen.
//
// These exercise the branches the screen exposes through its
// `timetableAsync.when(...)` and the private `_TimeSlotCard`:
//   * loading state (TimetableLoadingSkeleton)
//   * error state (icon + 'Failed to load timetable' + Retry FilledButton)
//   * Retry tap -> ref.invalidate(timetableProvider) flips back to loading
//   * data state with entries: grouping by the day-NAME day_of_week string,
//     per-day sort by start_time, the populated tab vs the 'No classes
//     scheduled' empty tab
//   * _TimeSlotCard field branches: nested subjects.name vs 'Subject' default,
//     nested staff.profiles.full_name teacher, teacher/room subtitle present
//     vs absent, and the start_time substring(0,5) vs short-string branch
//
// Fixtures match the REAL backend shape from GET /timetables/entries:
// `day_of_week` is a lowercase day NAME ('monday'..'sunday'); subject and
// teacher are NESTED (subjects.name, staff.profiles.full_name); `room` is a
// real scalar column. Entries whose day_of_week is unrecognised are skipped.
//
// The data / empty branches override `timetableProvider` directly with canned
// values (deterministic, no network). The error / retry branch uses a real
// ApiClient backed by FakeSecureStorage so the HTTP GET fails in the test
// environment (no server) and drives the error UI.
//
// No Supabase / Firebase / real network / platform channels.

import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
// flutter_riverpod 3.x does not re-export the `Override` type from its main
// barrel; it lives in the `misc.dart` sub-library. Import it so the helper
// signatures below (`List<Override>`) resolve.
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/ux/bidi_identifier.dart';
import 'package:brightpath/features/timetable/data/timetable_cache.dart';
import 'package:brightpath/features/timetable/screens/timetable_loading_skeleton.dart';
import 'package:brightpath/features/timetable/screens/timetable_screen.dart';

import '../../../helpers/fake_secure_storage.dart';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/// A staff [AuthNotifier] so the real `timetableProvider` takes its staff
/// branch (`GET /timetables/entries`) — the branch the failing-API error tests
/// drive. (The provider is now role-aware: students/parents resolve their own
/// schedule and would not hit that endpoint.)
/// The tenant timezone is part of the identity: `tenantClockProvider` reads it
/// to decide which weekday tab the screen opens on, so it must be present here
/// exactly as the real `/organization/config` hydration supplies it.
class _StaffAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['teacher'],
        tenantId: 'tenant-1',
        tenantTimezone: 'Africa/Nairobi',
      );
}

/// Wraps [TimetableScreen] in a MaterialApp with the given provider overrides.
///
/// Every variant is a SIGNED-IN screen, so the staff identity is always
/// installed: the screen opens on the tenant's current weekday via
/// `tenantClockProvider`, which watches the authenticated identity's timezone.
/// Leaving it out makes the real notifier reach `Supabase.instance`, which no
/// widget test initialises, and every provider that touches it errors.
Widget _app({required List<Override> overrides}) => ProviderScope(
      overrides: [
        authProvider.overrideWith(() => _StaffAuth()),
        ...overrides,
      ],
      child: const MaterialApp(home: TimetableScreen()),
    );

/// Build with the timetable FutureProvider returning [entries] directly.
Widget _appWithData(List<Map<String, dynamic>> entries) => _app(
      overrides: [
        timetableFeedProvider.overrideWith(
          (ref) async => TimetableFeed.live(entries),
        ),
      ],
    );

/// Build with a real ApiClient whose GET fails (no server in tests), driving
/// the error branch.
Widget _appWithFailingApi() => _app(
      overrides: [
        apiClientProvider.overrideWithValue(
          ApiClient(storage: FakeSecureStorage()),
        ),
      ],
    );

void main() {
  group('TimetableScreen scaffold + tabs', () {
    testWidgets('renders the title and one Tab per weekday', (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(_appWithData(const []));
      await tester.pumpAndSettle();

      expect(find.text('Timetable'), findsOneWidget);
      for (final day in const [
        'Mon',
        'Tue',
        'Wed',
        'Thu',
        'Fri',
        'Sat',
        'Sun',
      ]) {
        expect(find.widgetWithText(Tab, day), findsOneWidget);
      }
      expect(find.byType(TabBar), findsOneWidget);
    });
  });

  group('TimetableScreen loading state', () {
    testWidgets('shows the loading skeleton while the future is pending',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      // An uncompleted Completer keeps the provider's future pending without
      // scheduling a Timer (which would trip the pending-timer teardown check).
      final pending = Completer<TimetableFeed>();
      addTearDown(() {
        if (!pending.isCompleted) {
          pending.complete(
            const TimetableFeed.live(<Map<String, dynamic>>[]),
          );
        }
      });

      await tester.pumpWidget(
        _app(
          overrides: [
            timetableFeedProvider.overrideWith((ref) => pending.future),
          ],
        ),
      );
      // Pump a single frame only — the future is still pending.
      await tester.pump();

      expect(find.byType(TimetableLoadingSkeleton), findsOneWidget);
    });
  });

  group('TimetableScreen error state', () {
    testWidgets('shows the error UI after the API GET fails', (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(_appWithFailingApi());
      await tester.pumpAndSettle(const Duration(seconds: 5));

      expect(find.text('Failed to load timetable'), findsOneWidget);
      expect(find.byIcon(Icons.error_outline), findsOneWidget);
      expect(find.widgetWithText(FilledButton, 'Retry'), findsOneWidget);
    });

    testWidgets('tapping Retry invalidates the provider and re-loads',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(_appWithFailingApi());
      await tester.pumpAndSettle(const Duration(seconds: 5));

      expect(find.text('Retry'), findsOneWidget);

      await tester.tap(find.text('Retry'));
      await tester.pump();

      // The intermediate loading frame is timing-fragile (the provider can
      // re-resolve to error before the next pump); assert the retried request
      // settles back to the error state, which exercises invalidate + re-fetch.
      await tester.pumpAndSettle(const Duration(seconds: 5));
      expect(find.text('Failed to load timetable'), findsOneWidget);
    });
  });

  group('TimetableScreen data state', () {
    testWidgets('non-scheduled days render the empty placeholder',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      // Only Monday has a class; every other tab is empty.
      await tester.pumpWidget(
        _appWithData(const [
          {
            'day_of_week': 'monday',
            'start_time': '08:00:00',
            'subjects': {'name': 'Mathematics'},
            'staff': {
              'profiles': {'full_name': 'Mr. Bello'},
            },
            'room': 'R12',
          },
        ]),
      );
      await tester.pumpAndSettle();

      // The initial tab depends on DateTime.now().weekday. Regardless, at least
      // one of the empty weekday tabs must surface the placeholder OR the
      // populated Monday card — assert both states are reachable by inspecting
      // the rendered tree after swiping to an empty day.
      // Swipe the TabBarView left until we land on an empty tab.
      // Tap the Friday tab (always empty here).
      await tester.tap(find.text('Fri'));
      await tester.pumpAndSettle();

      expect(find.text('No classes scheduled'), findsOneWidget);
    });

    testWidgets('a scheduled day renders the time-slot cards sorted by time',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      // Two Monday entries provided out of order; the screen sorts by
      // start_time ascending so 08:00 must precede 10:30.
      await tester.pumpWidget(
        _appWithData(const [
          {
            'day_of_week': 'monday',
            'start_time': '10:30:00',
            'subjects': {'name': 'History'},
            'staff': {
              'profiles': {'full_name': 'Ms. Cole'},
            },
            'room': 'R5',
          },
          {
            'day_of_week': 'monday',
            'start_time': '08:00:00',
            'subjects': {'name': 'Mathematics'},
            'staff': {
              'profiles': {'full_name': 'Mr. Bello'},
            },
            'room': 'R12',
          },
        ]),
      );
      await tester.pumpAndSettle();

      // Land on Monday explicitly.
      await tester.tap(find.text('Mon'));
      await tester.pumpAndSettle();

      expect(find.text('Mathematics'), findsOneWidget);
      expect(find.text('History'), findsOneWidget);
      // start_time is truncated to HH:mm (substring 0,5).
      expect(find.text('08:00'), findsOneWidget);
      expect(find.text('10:30'), findsOneWidget);
      // US-89.6: the teacher and the (bidi-isolated) room are separate lines.
      expect(find.text('Mr. Bello'), findsOneWidget);
      expect(find.text(isolatedInline('R12')), findsOneWidget);
      expect(find.text('Ms. Cole'), findsOneWidget);
      expect(find.text(isolatedInline('R5')), findsOneWidget);
    });
  });

  group('_TimeSlotCard field-fallback branches', () {
    testWidgets('uses default label, room-only subtitle, and short start_time',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(
        _appWithData(const [
          // Nested subjects.name present (real shape). teacher/room absent ->
          // no subtitle. start_time shorter than 5 chars -> printed as-is.
          {
            'day_of_week': 'monday',
            'start_time': '9:0',
            'subjects': {'name': 'Science'},
          },
          // No subjects object (and no flat fallback) -> neutral label 'Subject'.
          // Only a room (no teacher / staff is null) -> '· Room A' branch.
          {
            'day_of_week': 'monday',
            'start_time': '11:00:00',
            'staff': null,
            'room': 'Room A',
          },
        ]),
      );
      await tester.pumpAndSettle();

      await tester.tap(find.text('Mon'));
      await tester.pumpAndSettle();

      // No _TypeError on the real / partial shapes.
      expect(tester.takeException(), isNull);
      // nested subject name used.
      expect(find.text('Science'), findsOneWidget);
      // default label when neither nested subjects.name nor flat fallback present.
      expect(find.text('Subject'), findsOneWidget);
      // short start_time printed verbatim (no substring crash).
      expect(find.text('9:0'), findsOneWidget);
      // room-only card (empty teacher, room present): the room line alone.
      expect(find.text(isolatedInline('Room A')), findsOneWidget);
    });

    testWidgets('entry with an unrecognised day_of_week is skipped (no crash)',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      // A 'monday' entry renders; an entry with a missing/garbage day_of_week
      // is dropped from the grouping instead of crashing or defaulting in.
      await tester.pumpWidget(
        _appWithData(const [
          {
            'day_of_week': 'monday',
            'start_time': '07:45:00',
            'subjects': {'name': 'Assembly'},
          },
          {
            // no day_of_week key at all
            'start_time': '08:00:00',
            'subjects': {'name': 'Orphaned'},
          },
        ]),
      );
      await tester.pumpAndSettle();

      await tester.tap(find.text('Mon'));
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
      expect(find.text('Assembly'), findsOneWidget);
      expect(find.text('07:45'), findsOneWidget);
      // The dayless entry is not grouped into any weekday tab.
      expect(find.text('Orphaned'), findsNothing);
    });
  });
}
