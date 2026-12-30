// test/features/grades/screens/grade_entry_screen_test.dart
//
// Widget tests for GradeEntryScreen.
// All Riverpod providers that touch the network or platform channels are
// overridden with in-memory fakes.

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/grades/providers/grade_entry_provider.dart';
import 'package:brightpath/features/grades/screens/grade_entry_screen.dart';

// ---------------------------------------------------------------------------
// Fake notifier
// ---------------------------------------------------------------------------
class FakeGradeEntryNotifier extends GradeEntryNotifier {
  @override
  GradeEntryState build() => const GradeEntryState();

  @override
  Future<void> loadAssessments(String classId) async {}

  @override
  Future<void> selectAssessment(String assessmentId) async {}

  @override
  Future<bool> saveGrades() async => true;
}

class FakeAuthNotifier extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        roles: ['teacher'],
        tenantId: 'tenant-1',
        // tenantClockProvider fails closed for a signed-in tenant with no zone
        tenantTimezone: 'Africa/Nairobi',
      );
}

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------
Widget _buildScreen() {
  final router = GoRouter(
    routes: [
      GoRoute(
        path: '/',
        builder: (ctx, state) => const GradeEntryScreen(),
      ),
      GoRoute(path: '/grades', builder: (ctx, state) => const Scaffold(body: Text('Grades'))),
    ],
  );

  return ProviderScope(
    overrides: [
      gradeEntryProvider.overrideWith(FakeGradeEntryNotifier.new),
      gradeClassesProvider.overrideWith((_) async => <Map<String, dynamic>>[]),
      authProvider.overrideWith(FakeAuthNotifier.new),
      connectivityProvider.overrideWith((ref) => Stream.value(true)),
      isOnlineProvider.overrideWith((ref) => true),
      syncQueueProvider.overrideWith((_) => throw UnimplementedError()),
      syncStateProvider.overrideWith((_) => const SyncState()),
    ],
    child: MaterialApp.router(routerConfig: router),
  );
}

void main() {
  group('GradeEntryScreen', () {
    testWidgets('renders AppBar with Enter Grades title', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();

      expect(find.text('Enter Grades'), findsOneWidget);
    });

    testWidgets('shows back/navigation button', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();

      expect(find.byIcon(Icons.arrow_back), findsOneWidget);
    });

    testWidgets('shows empty state prompt when no class is selected', (tester) async {
      await tester.pumpWidget(_buildScreen());
      await tester.pumpAndSettle();

      expect(
        find.text('Select a class and assessment to begin'),
        findsOneWidget,
      );
    });

    testWidgets('shows CircularProgressIndicator when loading students', (tester) async {
      final notifier = _LoadingStudentsNotifier();
      final router = GoRouter(
        routes: [
          GoRoute(
            path: '/',
            builder: (ctx, state) => const GradeEntryScreen(),
          ),
          GoRoute(path: '/grades', builder: (ctx, state) => const Scaffold()),
        ],
      );

      await tester.pumpWidget(ProviderScope(
        overrides: [
          gradeEntryProvider.overrideWith(() => notifier),
          gradeClassesProvider.overrideWith((_) async => <Map<String, dynamic>>[]),
          authProvider.overrideWith(FakeAuthNotifier.new),
          connectivityProvider.overrideWith((ref) => Stream.value(true)),
          isOnlineProvider.overrideWith((ref) => true),
          syncQueueProvider.overrideWith((_) => throw UnimplementedError()),
          syncStateProvider.overrideWith((_) => const SyncState()),
        ],
        child: MaterialApp.router(routerConfig: router),
      ),);
      await tester.pump();

      expect(find.byType(CircularProgressIndicator), findsOneWidget);
    });

    testWidgets('shows error with Retry button on error state', (tester) async {
      final notifier = _ErrorStateNotifier();
      final router = GoRouter(
        routes: [
          GoRoute(
            path: '/',
            builder: (ctx, state) => const GradeEntryScreen(),
          ),
          GoRoute(path: '/grades', builder: (ctx, state) => const Scaffold()),
        ],
      );

      await tester.pumpWidget(ProviderScope(
        overrides: [
          gradeEntryProvider.overrideWith(() => notifier),
          gradeClassesProvider.overrideWith((_) async => <Map<String, dynamic>>[]),
          authProvider.overrideWith(FakeAuthNotifier.new),
          connectivityProvider.overrideWith((ref) => Stream.value(true)),
          isOnlineProvider.overrideWith((ref) => true),
          syncQueueProvider.overrideWith((_) => throw UnimplementedError()),
          syncStateProvider.overrideWith((_) => const SyncState()),
        ],
        child: MaterialApp.router(routerConfig: router),
      ),);
      await tester.pumpAndSettle();

      expect(find.text('Failed to load students'), findsOneWidget);
      expect(find.textContaining('Something went wrong'), findsNothing);
      expect(find.widgetWithText(FilledButton, 'Retry'), findsOneWidget);
    });
  });
}

// ---------------------------------------------------------------------------
// Additional fake notifiers for specific states
// ---------------------------------------------------------------------------
class _LoadingStudentsNotifier extends GradeEntryNotifier {
  @override
  GradeEntryState build() => const GradeEntryState(
        isLoadingStudents: true,
        selectedClassId: 'class-1',
      );
}

class _ErrorStateNotifier extends GradeEntryNotifier {
  @override
  GradeEntryState build() => const GradeEntryState(
        error: 'Something went wrong',
        selectedClassId: 'class-1',
      );
}
