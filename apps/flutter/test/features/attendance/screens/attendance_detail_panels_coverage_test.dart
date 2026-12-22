import 'package:material_ui/material_ui.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/features/attendance/screens/attendance_detail_panels.dart';
import 'package:brightpath/features/attendance/screens/attendance_marking_body.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/shared/widgets/sync_status_indicator.dart';

import '../../../helpers/fake_secure_storage.dart';
import '../../../helpers/isolated_sync_queue.dart';

class _AttendanceAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        tenantId: 'tenant-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
        roles: ['teacher'],
      );
}

ApiClient _testApi(FakeSecureStorage storage) {
  final api = ApiClient(storage: storage);
  api.dio.interceptors.insert(
    0,
    InterceptorsWrapper(
      onRequest: (options, handler) {
        if (options.path == '/attendance/policies/current') {
          handler.resolve(
            Response<Object?>(
              requestOptions: options,
              statusCode: 200,
              data: {'configuration': {
                'sessions': [{'id': 'morning'}],
                'statuses': ['PRESENT', 'ABSENT'],
              },},
            ),
          );
        } else {
          handler.reject(
            DioException(
              requestOptions: options,
              type: DioExceptionType.connectionError,
            ),
          );
        }
      },
    ),
  );
  return api;
}

/// Wraps [child] in a ProviderScope (with fake API + online overrides) and a
/// MaterialApp/Scaffold so widgets that need a Material context render cleanly.
Widget _wrap(Widget child, {bool online = true}) {
  final fakeStorage = FakeSecureStorage();
  return ProviderScope(
    overrides: [
      apiClientProvider.overrideWithValue(_testApi(fakeStorage)),
      syncQueueProvider.overrideWithValue(
        isolatedSyncQueue(storage: fakeStorage),
      ),
      authProvider.overrideWith(_AttendanceAuth.new),
      isOnlineProvider.overrideWithValue(online),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
    ],
    child: MaterialApp(home: Scaffold(body: child)),
  );
}

void main() {
  group('AttendanceEmptyDetail', () {
    testWidgets('renders prompt text and touch icon', (tester) async {
      await tester.pumpWidget(_wrap(const AttendanceEmptyDetail()));
      await tester.pump();

      expect(find.text('Select a class to mark attendance'), findsOneWidget);
      expect(find.byIcon(Icons.touch_app_outlined), findsOneWidget);
    });

    testWidgets('centers its content in a Column', (tester) async {
      await tester.pumpWidget(_wrap(const AttendanceEmptyDetail()));
      await tester.pump();

      expect(find.byType(Center), findsWidgets);
      expect(find.byType(Column), findsOneWidget);
    });
  });

  group('AttendanceAlreadyMarkedPanel', () {
    testWidgets('shows the class name and already-marked message',
        (tester) async {
      await tester.pumpWidget(
        _wrap(const AttendanceAlreadyMarkedPanel(className: 'Grade 5A')),
      );
      await tester.pump();

      expect(find.text('Grade 5A'), findsOneWidget);
      expect(find.text('Attendance already marked'), findsOneWidget);
    });

    testWidgets('shows a green check_circle_outline icon', (tester) async {
      await tester.pumpWidget(
        _wrap(const AttendanceAlreadyMarkedPanel(className: 'Chemistry Lab')),
      );
      await tester.pump();

      expect(find.byIcon(Icons.check_circle_outline), findsOneWidget);
    });

    testWidgets('renders a different class name without throwing',
        (tester) async {
      await tester.pumpWidget(
        _wrap(const AttendanceAlreadyMarkedPanel(className: 'Form 2B Maths')),
      );
      await tester.pump();

      expect(find.text('Form 2B Maths'), findsOneWidget);
    });
  });

  group('MarkAttendancePanel', () {
    testWidgets('renders an AttendanceMarkingBody (no Scaffold of its own)',
        (tester) async {
      await tester.pumpWidget(
        _wrap(
          const MarkAttendancePanel(
            classId: 'cls-1',
            className: 'Grade 5A',
            studentCount: 30,
          ),
        ),
      );
      // Explicitly choose before exercising the original editor assertions.
      await tester.pumpAndSettle();
      expect(find.text('Choose attendance session'), findsOneWidget);
      expect(find.byType(AttendanceMarkingBody), findsNothing);
      await tester.tap(find.text('morning'));
      await tester.pump();
      expect(find.byType(AttendanceMarkingBody), findsOneWidget);

      // API call fails in the test environment → error state appears.
      await tester.pumpAndSettle(const Duration(seconds: 5));
      expect(find.text('Failed to load students'), findsOneWidget);
    });
  });

  group('MarkAttendanceScreen', () {
    // The screen builds its own Scaffold/AppBar, so wrap it directly in a
    // MaterialApp + ProviderScope rather than the shared Scaffold helper.
    Widget screen({
      String classId = 'cls-1',
      String className = 'Grade 5A',
      int studentCount = 30,
    }) {
      final fakeStorage = FakeSecureStorage();
      return ProviderScope(
        overrides: [
          apiClientProvider.overrideWithValue(_testApi(fakeStorage)),
          syncQueueProvider.overrideWithValue(
            isolatedSyncQueue(storage: fakeStorage),
          ),
          authProvider.overrideWith(_AttendanceAuth.new),
          isOnlineProvider.overrideWithValue(true),
          syncStateProvider.overrideWithValue(
            const SyncState(pendingCount: 0, failedCount: 0),
          ),
        ],
        child: MaterialApp(
          home: MarkAttendanceScreen(
            classId: classId,
            className: className,
            studentCount: studentCount,
          ),
        ),
      );
    }

    testWidgets('shows an AppBar with the class name', (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(screen(className: 'Grade 5A'));
      // Settle the live Dio request fired in AttendanceMarkingBody.initState
      // (it always fails in the headless test env) so no timer is left pending
      // at teardown. The AppBar title persists across all body states.
      await tester.pumpAndSettle(const Duration(seconds: 5));

      expect(find.byType(AppBar), findsOneWidget);
      // The class name lives in the AppBar title; the error-state body does not
      // render it, so exactly one match is expected.
      expect(find.text('Grade 5A'), findsOneWidget);
    });

    testWidgets('renders a SyncStatusIndicator in the app bar actions',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(screen());
      await tester.pumpAndSettle(const Duration(seconds: 5));

      // When online with no pending sync, the indicator shows cloud_done.
      expect(find.byType(SyncStatusIndicator), findsOneWidget);
      expect(find.byIcon(Icons.cloud_done), findsOneWidget);
    });

    testWidgets('embeds an AttendanceMarkingBody and reaches error state',
        (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(screen());
      await tester.pumpAndSettle();
      expect(find.text('Choose attendance session'), findsOneWidget);
      expect(find.byType(AttendanceMarkingBody), findsNothing);
      await tester.tap(find.text('morning'));
      await tester.pump();
      expect(find.byType(AttendanceMarkingBody), findsOneWidget);

      await tester.pumpAndSettle(const Duration(seconds: 5));
      expect(find.text('Failed to load students'), findsOneWidget);
    });

    testWidgets('renders a custom class name in the app bar', (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      await tester.pumpWidget(screen(className: 'Biology Lab'));
      await tester.pumpAndSettle(const Duration(seconds: 5));

      expect(find.text('Biology Lab'), findsOneWidget);
    });
  });
}
