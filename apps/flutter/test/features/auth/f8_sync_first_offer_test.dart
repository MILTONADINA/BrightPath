// ADR-012 F8 / NATIVE-SESSION-AC-002 (section 7.1 step 2): when unsynced work
// exists and the device is online, the logout prompt offers "Sync first" beside
// Cancel and Log out. Syncing empties the queue before sign-out is confirmed;
// a failed sync keeps the user signed in with the count still shown; offline,
// the offer is absent.
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/unsynced_intent_count.dart';
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/database_provider.dart';
import 'package:drift/native.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/features/auth/widgets/logout_discard_dialog.dart';
import 'package:brightpath/features/auth/widgets/logout_prompt.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/isolated_sync_queue.dart';

const _two = UnsyncedIntentCount(unsent: 2);
const _countText = '2 unsynced changes on this device';

/// Opens the prompt from a button and records the confirmer's result.
class _Harness {
  bool? result;
  int? queueWhenReturned;
}

Future<void> _open(
  WidgetTester tester,
  _Harness h, {
  required bool Function()? isOnline,
  required SyncFirstDrain? syncFirst,
  List<String>? queue,
}) async {
  await tester.pumpWidget(
    MaterialApp(
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Builder(
        builder: (context) => TextButton(
          onPressed: () async {
            h.result = await confirmLogoutDiscard(
              context,
              _two,
              isOnline: isOnline,
              syncFirst: syncFirst,
            );
            h.queueWhenReturned = queue?.length;
          },
          child: const Text('open'),
        ),
      ),
    ),
  );
  await tester.tap(find.text('open'));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets(
      'ADR-012 F8 NATIVE-SESSION-AC-002: online with unsynced work offers Sync '
      'first beside Cancel and Log out', (tester) async {
    final h = _Harness();
    await _open(
      tester,
      h,
      isOnline: () => true,
      syncFirst: () async => UnsyncedIntentCount.none,
    );
    expect(find.text(_countText), findsOneWidget);
    expect(find.text('Sync first'), findsOneWidget);
    expect(find.text('Cancel'), findsOneWidget);
    expect(find.text('Log out'), findsOneWidget);
  });

  testWidgets(
      'ADR-012 F8 NATIVE-SESSION-AC-002: offline hides the Sync first offer; '
      'the prompt is the original Cancel and Log out', (tester) async {
    final h = _Harness();
    await _open(
      tester,
      h,
      isOnline: () => false,
      syncFirst: () async => UnsyncedIntentCount.none,
    );
    expect(find.text(_countText), findsOneWidget);
    expect(find.text('Sync first'), findsNothing);
    expect(find.text('Cancel'), findsOneWidget);
    expect(find.text('Log out'), findsOneWidget);
  });

  testWidgets(
      'ADR-012 F8 NATIVE-SESSION-AC-002: without a drain to run, Sync first is '
      'not offered even online', (tester) async {
    final h = _Harness();
    await _open(tester, h, isOnline: () => true, syncFirst: null);
    expect(find.text('Sync first'), findsNothing);
  });

  testWidgets(
      'ADR-012 F8 NATIVE-SESSION-AC-002: Sync first empties the queue before '
      'sign-out is confirmed', (tester) async {
    final queue = ['attendance-1', 'grade-1'];
    final h = _Harness();
    await _open(
      tester,
      h,
      isOnline: () => true,
      queue: queue,
      syncFirst: () async {
        queue.clear();
        return UnsyncedIntentCount.none;
      },
    );
    await tester.tap(find.text('Sync first'));
    await tester.pumpAndSettle();
    expect(h.result, isTrue, reason: 'sign-out was not confirmed');
    expect(h.queueWhenReturned, 0, reason: 'queue not empty at sign-out');
  });

  testWidgets(
      'ADR-012 F8 NATIVE-SESSION-AC-002: a failed sync keeps the user signed in '
      'with the count still shown', (tester) async {
    final h = _Harness();
    await _open(
      tester,
      h,
      isOnline: () => true,
      syncFirst: () async => const UnsyncedIntentCount(unsent: 1),
    );
    await tester.tap(find.text('Sync first'));
    await tester.pumpAndSettle();
    expect(h.result, isNull, reason: 'a failed sync confirmed sign-out');
    expect(find.text('1 unsynced changes on this device'), findsOneWidget);
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();
    expect(h.result, isFalse, reason: 'Cancel must keep the session');
  });

  testWidgets(
      'ADR-012 F8 NATIVE-SESSION-AC-002: the sign-out prompt runs the foreground '
      'drain forced, then recounts the owner work', (tester) async {
    final recording = _RecordingSync();
    // The recount reads the typed stores too, so the fixture needs a database.
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    bool? result;
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          isOnlineProvider.overrideWithValue(true),
          appDatabaseProvider.overrideWithValue(db),
          syncServiceProvider.overrideWithValue(recording),
          syncQueueProvider.overrideWithValue(_EmptyQueue()),
          authProvider.overrideWith(_SignedInAuth.new),
        ],
        child: MaterialApp(
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: Consumer(
            builder: (context, ref, _) => TextButton(
              onPressed: () async {
                result = await logoutPromptFor(context, ref)(_two);
              },
              child: const Text('open'),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sync first'));
    await tester.pumpAndSettle();
    expect(
      recording.forcedCalls,
      1,
      reason: 'the foreground drain did not run',
    );
    expect(result, isTrue);
  });
}

/// The foreground drain, recorded instead of sending over the network.
class _RecordingSync extends SyncService {
  _RecordingSync()
      : super(
          api: ApiClient(storage: FakeSecureStorage()),
          queue: _EmptyQueue(),
        );

  int forcedCalls = 0;

  @override
  Future<int> processQueue({
    bool force = false,
    bool connectivityRestored = false,
  }) async {
    if (force) forcedCalls++;
    return 0;
  }
}

class _EmptyQueue extends SyncQueueManager {
  _EmptyQueue() : super(lock: testSyncQueueLock());

  // Already loaded: the recount must not reach the secure-storage channel.
  @override
  Future<void> init() async {}

  @override
  List<SyncOperation> get all => const [];
}

class _SignedInAuth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        user: User(
          id: 'teacher-a',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-08-10T00:00:00Z',
        ),
        tenantId: 'tenant-1',
      );
}
