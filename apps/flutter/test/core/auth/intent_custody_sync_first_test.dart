// ADR-012 7.1 step 2, criterion AC4: "Sync first" confirms the sign-out only
// when a recount of ALL the owner's unsynced work, typed stores included,
// reaches zero. Anything else is not a confirmation.
import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/unsynced_intent_count.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/connectivity_monitor.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:brightpath/features/auth/widgets/logout_prompt.dart';
import 'package:brightpath/l10n/app_localizations_generated/l10n/app_localizations.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/isolated_sync_queue.dart';
import '../offline/intent/intent_test_support.dart';
import 'intent_custody_test_support.dart';

const _shown = UnsyncedIntentCount(unsent: 1);
const _stillOne = '1 unsynced changes on this device';

class _Auth extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        user: User(
          id: owner,
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-08-10T00:00:00Z',
        ),
        tenantId: tenant,
      );

  void lose() => state = state.signedOut();
}

/// The foreground drain; [onDrain] stands for what happens while it runs.
class _Drain extends SyncService {
  _Drain(SyncQueueManager queue, this.onDrain)
      : super(api: ApiClient(storage: FakeSecureStorage()), queue: queue);

  final Future<void> Function() onDrain;

  @override
  Future<int> processQueue({
    bool force = false,
    bool connectivityRestored = false,
  }) async {
    await onDrain();
    return 0;
  }
}

/// Opens the real prompt for one typed intent and taps "Sync first".
/// Returns a reader of the confirmer's answer (null while still asking).
Future<bool? Function()> _syncFirst(
  WidgetTester tester,
  Future<void> Function(AppDatabase db, String intentId, _Auth auth) onDrain, {
  FakeSecureStorage? legacy,
}) async {
  final db = AppDatabase(NativeDatabase.memory());
  addTearDown(db.close);
  final intentId = await seedIntent(Harness(db: db));
  // Not loaded yet: only the recount's own load can see what is stored.
  final queue = isolatedSyncQueue(storage: legacy ?? FakeSecureStorage());
  final auth = _Auth();
  bool? result;
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        isOnlineProvider.overrideWithValue(true),
        appDatabaseProvider.overrideWithValue(db),
        syncQueueProvider.overrideWithValue(queue),
        syncServiceProvider.overrideWithValue(
          _Drain(queue, () => onDrain(db, intentId, auth)),
        ),
        authProvider.overrideWith(() => auth),
      ],
      child: MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Consumer(
          builder: (context, ref, _) => TextButton(
            onPressed: () async {
              result = await logoutPromptFor(context, ref)(_shown);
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
  return () => result;
}

void main() {
  testWidgets(
      'ADR-012 7.1 intent custody AC4: Sync first that leaves a typed intent '
      'unsent is not a confirmation', (tester) async {
    final result = await _syncFirst(tester, (_, __, ___) async {});
    expect(result(), isNull, reason: 'discard confirmed without a choice');
    expect(find.text(_stillOne), findsOneWidget);
  });

  testWidgets(
      'ADR-012 7.1 intent custody AC4: a session lost while Sync first runs is '
      'not a confirmation', (tester) async {
    final result = await _syncFirst(tester, (_, __, auth) async => auth.lose());
    expect(result(), isNull, reason: 'discard confirmed without a choice');
    expect(find.text(_stillOne), findsOneWidget);
  });

  testWidgets(
      'ADR-012 7.1 intent custody AC4: a typed count that cannot be read after '
      'Sync first is not a confirmation', (tester) async {
    final result = await _syncFirst(
      tester,
      (db, _, __) => db.customStatement('DROP TABLE offline_intents'),
    );
    expect(result(), isNull, reason: 'discard confirmed without a choice');
    expect(find.text(_stillOne), findsOneWidget);
  });

  testWidgets(
      'ADR-012 7.1 intent custody AC4: a drain that fails before the legacy '
      'queue loads does not read it as empty', (tester) async {
    final legacy = FakeSecureStorage();
    final writer = isolatedSyncQueue(storage: legacy);
    await writer.init();
    await writer.enqueueBatch([legacyOp('left-behind')]);

    final result = await _syncFirst(
      tester,
      (db, intentId, _) async {
        await setIntentState(db, intentId, 'committed');
        throw StateError('the drain failed early');
      },
      legacy: legacy,
    );
    expect(result(), isNull, reason: 'discard confirmed without a choice');
    expect(find.text(_stillOne), findsOneWidget);
  });

  testWidgets(
      'ADR-012 7.1 intent custody AC4: Sync first that commits every typed '
      'intent confirms the sign-out', (tester) async {
    final result = await _syncFirst(
      tester,
      (db, intentId, _) => setIntentState(db, intentId, 'committed'),
    );
    expect(result(), isTrue);
  });
}
