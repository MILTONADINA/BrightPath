import 'dart:convert';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/offline/sync_failed_operations_copy.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_status_banner.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../../helpers/fake_auth_notifier.dart';
import '../../helpers/fake_secure_storage.dart';
import 'sync_service_test_helpers.dart';

class _MutableAuthNotifier extends FakeAuthNotifier {
  _MutableAuthNotifier() : super(fakeUserId: 'user-a');

  void switchTo(String userId) {
    state = AuthState(
      status: AuthStatus.authenticated,
      tenantId: 'tenant-1',
      // tenantClockProvider fails closed for a signed-in tenant with no zone
      tenantTimezone: 'Africa/Nairobi',
      roles: const ['teacher'],
      user: User(
        id: userId,
        appMetadata: const {},
        userMetadata: const {},
        aud: 'authenticated',
        createdAt: '2026-01-01T00:00:00Z',
      ),
    );
  }

  void updateRoles() => state = state.copyWith(roles: const ['admin']);
}

class _AuthAwareBannerHost extends ConsumerWidget {
  const _AuthAwareBannerHost();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.watch(authProvider);
    return const SyncStatusBanner(child: Scaffold(body: Text('App')));
  }
}

void main() {
  Widget buildWidget({
    int failedCount = 0,
    int pendingCount = 0,
  }) {
    return ProviderScope(
      overrides: [
        authProvider.overrideWith(
          () => FakeAuthNotifier(fakeUserId: 'user-a'),
        ),
        syncStateProvider.overrideWithValue(
          SyncState(failedCount: failedCount, pendingCount: pendingCount),
        ),
        // Override syncServiceProvider to avoid needing ApiClient
        syncServiceProvider.overrideWith((_) => throw UnimplementedError()),
      ],
      child: const MaterialApp(
        home: SyncStatusBanner(
          child: Scaffold(
            body: Center(child: Text('App Content')),
          ),
        ),
      ),
    );
  }

  testWidgets('SyncStatusBanner renders child', (tester) async {
    await tester.pumpWidget(buildWidget());
    expect(find.text('App Content'), findsOneWidget);
  });

  testWidgets('does not show banner when failedCount is 0', (tester) async {
    await tester.pumpWidget(buildWidget(failedCount: 0));
    expect(find.byIcon(Icons.sync_problem), findsNothing);
    expect(find.text('Retry'), findsNothing);
  });

  testWidgets('shows banner when failedCount > 0', (tester) async {
    await tester.pumpWidget(buildWidget(failedCount: 2));
    await tester.pump(); // allow addPostFrameCallback to execute
    expect(find.byIcon(Icons.sync_problem), findsOneWidget);
  });

  testWidgets('shows correct singular "change" for 1 failure', (tester) async {
    await tester.pumpWidget(buildWidget(failedCount: 1));
    await tester.pump();
    expect(find.textContaining("1 change couldn't sync"), findsOneWidget);
  });

  testWidgets('shows correct plural "changes" for multiple failures',
      (tester) async {
    await tester.pumpWidget(buildWidget(failedCount: 4));
    await tester.pump();
    expect(find.textContaining("4 changes couldn't sync"), findsOneWidget);
  });

  testWidgets('shows Copy, Retry, and dismiss buttons when banner visible',
      (tester) async {
    await tester.pumpWidget(buildWidget(failedCount: 2));
    await tester.pump();
    expect(find.text('Copy'), findsOneWidget);
    expect(find.text('Retry'), findsOneWidget);
    expect(find.byIcon(Icons.close), findsOneWidget);
  });

  testWidgets('dismiss button hides banner', (tester) async {
    await tester.pumpWidget(buildWidget(failedCount: 2));
    await tester.pump();

    // Banner is visible
    expect(find.byIcon(Icons.sync_problem), findsOneWidget);

    // Tap dismiss
    await tester.tap(find.byIcon(Icons.close));
    await tester.pump();

    // Banner should be gone
    expect(find.byIcon(Icons.sync_problem), findsNothing);
  });

  testWidgets('child is always visible regardless of banner state',
      (tester) async {
    await tester.pumpWidget(buildWidget(failedCount: 3));
    await tester.pump();
    expect(find.text('App Content'), findsOneWidget);
  });

  testWidgets('dismissal does not leak to the next signed-in account',
      (tester) async {
    final auth = _MutableAuthNotifier();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith(() => auth),
          syncStateProvider.overrideWithValue(
            const SyncState(failedCount: 1),
          ),
          syncServiceProvider.overrideWith((_) => throw UnimplementedError()),
        ],
        child: const MaterialApp(home: _AuthAwareBannerHost()),
      ),
    );
    await tester.pump();
    expect(find.byIcon(Icons.sync_problem), findsOneWidget);

    await tester.tap(find.byIcon(Icons.close));
    await tester.pump();
    expect(find.byIcon(Icons.sync_problem), findsNothing);

    auth.switchTo('user-b');
    await tester.pump();
    await tester.pump();
    expect(find.byIcon(Icons.sync_problem), findsOneWidget);
  });

  testWidgets('same-account role refresh keeps an explicit dismissal',
      (tester) async {
    final auth = _MutableAuthNotifier();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith(() => auth),
          syncStateProvider.overrideWithValue(
            const SyncState(failedCount: 1),
          ),
          syncServiceProvider.overrideWith((_) => throw UnimplementedError()),
        ],
        child: const MaterialApp(home: _AuthAwareBannerHost()),
      ),
    );
    await tester.pump();
    await tester.tap(find.byIcon(Icons.close));
    await tester.pump();

    auth.updateRoles();
    await tester.pump();
    expect(find.byIcon(Icons.sync_problem), findsNothing);
  });

  // F-007: the banner's Retry must actually resurrect permanently-failed ops
  // (requeueFailed → pending) and then drain them. Before the fix it only
  // called processQueue, which iterates `pending` and is a no-op for failed.
  testWidgets('Retry requeues failed ops and drains them', (tester) async {
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    await queue.enqueue(makeOp(id: 'op-1'));
    for (var i = 0; i < SyncQueueManager.maxRetries; i++) {
      await queue.markFailed('op-1', 'boom');
    }
    expect(queue.failedCount, 1);

    final api = RecordingApiClient(); // now reachable → succeeds
    final service = SyncService(
        enabledLegacyOperations: kTestEnabledLegacyReplays,
        api: api,
        queue: queue,);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith(
            () => FakeAuthNotifier(fakeUserId: 'user-a'),
          ),
          syncQueueProvider.overrideWithValue(queue),
          syncStateProvider.overrideWithValue(const SyncState(failedCount: 1)),
          syncServiceProvider.overrideWithValue(service),
        ],
        child: const MaterialApp(
          home: SyncStatusBanner(child: Scaffold(body: Text('App'))),
        ),
      ),
    );
    await tester.pump();

    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();

    // The previously-failed op was requeued AND drained.
    expect(queue.failedCount, 0);
    expect(queue.pendingCount, 0);
    expect(api.calls, contains('POST /sync/record/grades'));
  });

  test('failed-operation export has exact owner count and tagged content', () {
    final own = SyncOperation(
      id: 'own-failed',
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'security_incident:own-incident',
      tenantId: 'tenant-1',
      userId: 'user-a',
      status: SyncStatus.failed,
      lastError: 'HTTP 400 title must be shorter',
      data: const {'title': 'recover-this-exact-title'},
    );
    final foreign = SyncOperation(
      id: 'foreign-failed',
      type: SyncOperationType.create,
      table: 'messages',
      entityId: 'security_incident:foreign-incident',
      tenantId: 'tenant-1',
      userId: 'user-b',
      status: SyncStatus.failed,
      data: const {'title': 'never-copy-foreign-title'},
    );

    final text = buildFailedOperationsCopyText(
      operations: [foreign, own],
      tenantId: 'tenant-1',
      userId: 'user-a',
    );
    final decoded = jsonDecode(text!) as Map<String, dynamic>;
    final changes = decoded['failedChanges'] as List<dynamic>;

    expect(decoded['failedChangeCount'], 1);
    expect(changes, hasLength(1));
    expect(
      (changes.single as Map<String, dynamic>)['operationId'],
      'own-failed',
    );
    expect(
      ((changes.single as Map<String, dynamic>)['payload']
          as Map<String, dynamic>)['title'],
      'recover-this-exact-title',
    );
    expect(text, isNot(contains('never-copy-foreign-title')));
  });

  testWidgets('Copy exports only the signed-in owner failed payload',
      (tester) async {
    final queue = SyncQueueManager(
      storage: FakeSecureStorage(),
      lock: InMemorySyncQueueLock(),
    );
    await queue.init();
    for (final operation in [
      SyncOperation(
        id: 'own-failed',
        type: SyncOperationType.create,
        table: 'messages',
        entityId: 'message-own',
        tenantId: 'tenant-1',
        userId: 'user-a',
        data: const {'content': 'recover-own-chat'},
      ),
      SyncOperation(
        id: 'foreign-failed',
        type: SyncOperationType.create,
        table: 'messages',
        entityId: 'message-foreign',
        tenantId: 'tenant-1',
        userId: 'user-b',
        data: const {'content': 'never-copy-foreign-chat'},
      ),
    ]) {
      await queue.enqueue(operation);
      await queue.markFailed(operation.id, 'HTTP 400', permanent: true);
    }
    expect(queue.failed, hasLength(2));

    String? copied;
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    messenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
      if (call.method == 'Clipboard.setData') {
        copied = (call.arguments as Map<dynamic, dynamic>)['text'] as String?;
      }
      return null;
    });
    addTearDown(
      () => messenger.setMockMethodCallHandler(SystemChannels.platform, null),
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith(
            () => FakeAuthNotifier(fakeUserId: 'user-a'),
          ),
          syncQueueProvider.overrideWithValue(queue),
          syncStateProvider.overrideWithValue(const SyncState(failedCount: 1)),
          syncServiceProvider.overrideWith((_) => throw UnimplementedError()),
        ],
        child: const MaterialApp(
          home: SyncStatusBanner(child: Scaffold(body: Text('App'))),
        ),
      ),
    );
    await tester.pump();
    await tester.tap(find.text('Copy'));
    await tester.pump();

    expect(copied, isNotNull);
    final decoded = jsonDecode(copied!) as Map<String, dynamic>;
    final changes = decoded['failedChanges'] as List<dynamic>;
    expect(decoded['failedChangeCount'], 1);
    expect(changes, hasLength(1));
    expect(
      ((changes.single as Map<String, dynamic>)['payload']
          as Map<String, dynamic>)['content'],
      'recover-own-chat',
    );
    expect(copied, isNot(contains('never-copy-foreign-chat')));
    expect(find.text('Failed change details copied'), findsOneWidget);
  });
}
