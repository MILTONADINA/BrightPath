import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
// flutter_riverpod 3.x keeps the `Override` type in the `misc.dart`
// sub-library rather than its main barrel.
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/attendance/screens/attendance_list_screen.dart';
import 'package:brightpath/features/attendance/screens/attendance_models.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../../helpers/fake_auth_notifier.dart';
import '../../../helpers/fake_secure_storage.dart';

/// The class list is a signed-in teacher's screen: its "Today" header is the
/// tenant's calendar day, read through `tenantClockProvider` from the
/// authenticated identity's timezone — never the device zone. Without an
/// identity the real notifier reaches `Supabase.instance`, which no widget test
/// initialises, and every dependent provider lands in an error state.
Override _signedInTeacher() => authProvider.overrideWith(
      () => FakeAuthNotifier(fakeRoles: const ['teacher']),
    );

List<AttendanceClassItem> _sampleClasses() => [
      const AttendanceClassItem(
        id: 'c1',
        name: 'Grade 5A',
        subject: 'Mathematics',
        students: 30,
        time: '08:00',
        marked: false,
      ),
      const AttendanceClassItem(
        id: 'c2',
        name: 'Grade 6B',
        subject: 'English',
        students: 28,
        time: '10:00',
        marked: true,
      ),
    ];

Widget _buildScreen({List<AttendanceClassItem>? preloadedClasses}) {
  final fakeStorage = FakeSecureStorage();
  return ProviderScope(
    overrides: [
      _signedInTeacher(),
      apiClientProvider.overrideWithValue(ApiClient(storage: fakeStorage)),
      isOnlineProvider.overrideWithValue(true),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
      if (preloadedClasses != null)
        attendanceClassesProvider.overrideWith((_) async => preloadedClasses),
    ],
    child: const MaterialApp(
      home: AttendanceListScreen(),
    ),
  );
}

void main() {
  group('AttendanceListScreen — loading state', () {
    // The FutureProvider fires an immediate Dio call; we let it settle and verify
    // the widget handled it gracefully (no crash from the real API failure path).
    testWidgets('settles without crash (real API not available in tests)',
        (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle(const Duration(seconds: 5));
      // Either error scaffold or data scaffold — never a raw exception.
      expect(find.byType(Scaffold), findsAtLeastNWidgets(1));
    });
  });

  group('AttendanceListScreen — error state', () {
    testWidgets('shows error scaffold after provider throws', (tester) async {
      final errorOverride = attendanceClassesProvider.overrideWith(
        (_) async => throw Exception('Server error'),
      );
      final fakeStorage = FakeSecureStorage();
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            _signedInTeacher(),
            apiClientProvider
                .overrideWithValue(ApiClient(storage: fakeStorage)),
            isOnlineProvider.overrideWithValue(true),
            syncStateProvider.overrideWithValue(
              const SyncState(pendingCount: 0, failedCount: 0),
            ),
            errorOverride,
          ],
          child: const MaterialApp(home: AttendanceListScreen()),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Failed to load classes'), findsOneWidget);
    });

    testWidgets('Retry button present in error state', (tester) async {
      final errorOverride = attendanceClassesProvider.overrideWith(
        (_) async => throw Exception('Timeout'),
      );
      final fakeStorage = FakeSecureStorage();
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            _signedInTeacher(),
            apiClientProvider
                .overrideWithValue(ApiClient(storage: fakeStorage)),
            isOnlineProvider.overrideWithValue(true),
            syncStateProvider.overrideWithValue(
              const SyncState(pendingCount: 0, failedCount: 0),
            ),
            errorOverride,
          ],
          child: const MaterialApp(home: AttendanceListScreen()),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Retry'), findsOneWidget);
    });

    testWidgets('error state AppBar shows Attendance title', (tester) async {
      final errorOverride = attendanceClassesProvider.overrideWith(
        (_) async => throw Exception('error'),
      );
      final fakeStorage = FakeSecureStorage();
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            _signedInTeacher(),
            apiClientProvider
                .overrideWithValue(ApiClient(storage: fakeStorage)),
            isOnlineProvider.overrideWithValue(true),
            syncStateProvider.overrideWithValue(
              const SyncState(pendingCount: 0, failedCount: 0),
            ),
            errorOverride,
          ],
          child: const MaterialApp(home: AttendanceListScreen()),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Attendance'), findsOneWidget);
    });
  });

  group('AttendanceListScreen — data state (mobile layout)', () {
    testWidgets('renders class cards after data loads', (tester) async {
      await tester.pumpWidget(_buildScreen(preloadedClasses: _sampleClasses()));
      await tester.pumpAndSettle();
      expect(find.text('Grade 5A'), findsOneWidget);
      expect(find.text('Grade 6B'), findsOneWidget);
    });

    testWidgets('shows Attendance in AppBar after data loads', (tester) async {
      await tester.pumpWidget(_buildScreen(preloadedClasses: _sampleClasses()));
      await tester.pumpAndSettle();
      expect(find.text('Attendance'), findsWidgets);
    });

    testWidgets('shows Today date header in mobile view', (tester) async {
      await tester.pumpWidget(_buildScreen(preloadedClasses: _sampleClasses()));
      await tester.pumpAndSettle();
      expect(find.textContaining('Today —'), findsOneWidget);
    });

    testWidgets('shows Done badge on marked class', (tester) async {
      await tester.pumpWidget(_buildScreen(preloadedClasses: _sampleClasses()));
      await tester.pumpAndSettle();
      expect(find.text('Done'), findsOneWidget);
    });

    testWidgets('renders empty class list without error', (tester) async {
      await tester.pumpWidget(_buildScreen(preloadedClasses: []));
      await tester.pumpAndSettle();
      expect(find.byType(AttendanceListScreen), findsOneWidget);
    });
  });

  group('attendanceClassesProvider', () {
    test('provider is defined', () {
      expect(attendanceClassesProvider, isNotNull);
    });
  });
}
