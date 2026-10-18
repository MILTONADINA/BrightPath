import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:drift/native.dart';
import 'package:brightpath/features/attendance/screens/attendance_marking_body.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';

import '../../../helpers/fake_secure_storage.dart';

class _FakeAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['teacher'],
        tenantId: 'tenant-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
      );
}

// Helper: build the body and pump until the API call fails (it always does in
// test environment since there is no server). After pumpAndSettle the widget
// will be in the error state.
Widget _buildBody({
  String classId = 'cls-1',
  String className = 'Grade 5A',
  int studentCount = 30,
  void Function(int, int)? onSaved,
  bool useSafeArea = false,
  bool useAllPresentLabel = false,
}) {
  final fakeStorage = FakeSecureStorage();
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  return ProviderScope(
    overrides: [
      apiClientProvider.overrideWithValue(ApiClient(storage: fakeStorage)),
      syncQueueProvider.overrideWithValue(
        SyncQueueManager(storage: fakeStorage),
      ),
      studentsDaoProvider.overrideWithValue(db.studentsDao),
      attendanceDaoProvider.overrideWithValue(db.attendanceDao),
      authProvider.overrideWith(_FakeAuth.new),
      isOnlineProvider.overrideWithValue(true),
      syncStateProvider.overrideWithValue(
        const SyncState(pendingCount: 0, failedCount: 0),
      ),
    ],
    child: MaterialApp(
      home: Scaffold(
        body: AttendanceMarkingBody(
          classId: classId,
          className: className,
          studentCount: studentCount,
          onSaved: onSaved,
          useSafeArea: useSafeArea,
          useAllPresentLabel: useAllPresentLabel,
        ),
      ),
    ),
  );
}

void main() {
  group('AttendanceMarkingBody', () {
    testWidgets('shows error state after API call fails', (tester) async {
      await tester.pumpWidget(_buildBody());
      await tester.pumpAndSettle(const Duration(seconds: 5));
      expect(find.text('Failed to load students'), findsOneWidget);
    });

    testWidgets('Retry button is shown in error state', (tester) async {
      await tester.pumpWidget(_buildBody());
      await tester.pumpAndSettle(const Duration(seconds: 5));
      expect(find.text('Retry'), findsOneWidget);
    });

    testWidgets('error state shows error_outline icon', (tester) async {
      await tester.pumpWidget(_buildBody());
      await tester.pumpAndSettle(const Duration(seconds: 5));
      expect(find.byIcon(Icons.error_outline), findsOneWidget);
    });

    testWidgets('tapping Retry resets to loading state', (tester) async {
      await tester.pumpWidget(_buildBody());
      await tester.pumpAndSettle(const Duration(seconds: 5));
      // Tap Retry and immediately pump one frame — should be loading.
      await tester.tap(find.text('Retry'));
      await tester.pump();
      expect(find.byType(CircularProgressIndicator), findsOneWidget);
      // Settle the retry attempt.
      await tester.pumpAndSettle(const Duration(seconds: 5));
    });

    testWidgets('error state has a FilledButton for Retry', (tester) async {
      await tester.pumpWidget(_buildBody());
      await tester.pumpAndSettle(const Duration(seconds: 5));
      expect(find.byType(FilledButton), findsOneWidget);
    });

    testWidgets('error state does not show save bar', (tester) async {
      await tester.pumpWidget(_buildBody());
      await tester.pumpAndSettle(const Duration(seconds: 5));
      // AttendanceSaveBar is not rendered in error state
      expect(find.text('Save Attendance'), findsNothing);
    });

    testWidgets('useSafeArea parameter accepted without throwing',
        (tester) async {
      await tester.pumpWidget(_buildBody(useSafeArea: true));
      await tester.pumpAndSettle(const Duration(seconds: 5));
      expect(find.text('Failed to load students'), findsOneWidget);
    });

    testWidgets('useAllPresentLabel parameter accepted without throwing',
        (tester) async {
      await tester.pumpWidget(_buildBody(useAllPresentLabel: true));
      await tester.pumpAndSettle(const Duration(seconds: 5));
      expect(find.text('Failed to load students'), findsOneWidget);
    });

    testWidgets('custom className accepted without throwing', (tester) async {
      await tester.pumpWidget(_buildBody(className: 'Chemistry Lab'));
      await tester.pumpAndSettle(const Duration(seconds: 5));
      // In error state the class name is not shown, but no crash.
      expect(find.byType(AttendanceMarkingBody), findsOneWidget);
    });
  });
}
