// ADR-012 4.5/7.1: runNativeSignOut skips the provider sign-out while the
// kill switch is off. Each branch runs through the real Ref composition
// (Drift wipe, sync queue, tombstones, the production port provider when the
// switch is off) with the recording adapters of the F-series wiring tests and
// a recording provider sign-out.
import 'dart:io';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/auth_sign_out.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_logout.dart';
import 'package:brightpath/core/auth/native_logout_port.dart';
import 'package:brightpath/core/auth/revocation_tombstone.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'adr012_native_session_support.dart';

final _refProvider = Provider<Ref>((ref) => ref);
final _issuedAt = DateTime.utc(2026, 11, 28, 9);

/// Records every provider sign-out and what had been sent before it.
class _ProviderSignOut {
  _ProviderSignOut(this.rig, {this.fails = false});

  final Rig rig;
  final bool fails;
  final sentBefore = <List<String>>[];
  final heldAt = <bool>[];

  int get calls => sentBefore.length;

  Future<void> call() async {
    sentBefore.add(rig.api.requests.map((r) => r.path).toList());
    heldAt.add(rig.held);
    if (fails) throw const SocketException('Network is unreachable');
  }
}

void main() {
  late Directory dir;
  late AppDatabase db;
  late SyncQueueManager queue;
  late Rig rig;
  late RecordingAdapter apiClientAdapter;

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    dir = await Directory.systemTemp.createTemp('adr012-signout-');
    db = AppDatabase(NativeDatabase.memory());
  });

  tearDown(() async {
    await db.close();
    await dir.delete(recursive: true);
  });

  /// The real composition; [port] null keeps the production port provider.
  Future<ProviderContainer> compose({NativeLogoutPort? port}) async {
    queue = driftSyncQueue(db, legacyStorage: appSecureStorage);
    await queue.init();
    final client = ApiClient(storage: appSecureStorage);
    apiClientAdapter = RecordingAdapter();
    client.dio.httpClientAdapter = apiClientAdapter;
    final container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(client),
        appDatabaseProvider.overrideWithValue(db),
        syncQueueProvider.overrideWithValue(queue),
        revocationTombstoneStoreProvider.overrideWithValue(
          RevocationTombstoneStore(() async => dir),
        ),
        logoutClockProvider.overrideWithValue(() => _issuedAt),
        if (port != null) nativeLogoutPortProvider.overrideWithValue(port),
      ],
    );
    addTearDown(container.dispose);
    return container;
  }

  Future<LogoutResult> signOut(
    ProviderContainer container,
    _ProviderSignOut provider,
  ) =>
      runNativeSignOut(
        container.read(_refProvider),
        appSecureStorage,
        userId: 'u1',
        tenantId: 'tenant-a',
        accessToken: accessToken,
        providerSignOut: provider.call,
      );

  Future<List<RevocationTombstone>> tombstones() =>
      RevocationTombstoneStore(() async => dir).list();

  test(
      'ADR-012 4.5 skip taken: with the real (off) kill switch sign-out makes '
      'no bind, logout or provider call and still purges locally', () async {
    expect(NativeCustodyActivation.current.enabled, isFalse);
    rig = Rig.create(activation: NativeCustodyActivation.current, lockDir: dir)
      ..signedIn();
    final container = await compose();
    expect(
      container.read(nativeLogoutPortProvider),
      isA<UnbuiltNativeLogoutPort>(),
    );
    final provider = _ProviderSignOut(rig);

    final result = await signOut(container, provider);

    expect(provider.calls, 0);
    expect(apiClientAdapter.requests, isEmpty);
    expect(rig.api.requests, isEmpty);
    expect(result.status, LogoutStatus.revocationPending);
    expect(result.tombstoneRecorded, isTrue);
    expect((await tombstones()).single.sessionId, providerId);
    expect(rig.keychain.keys.where((k) => k.startsWith('sb-')), isEmpty);
  });

  test(
      'ADR-012 7.1 skip not taken: with the switch on the provider sign-out '
      'runs once, after the one logout and before the purge', () async {
    rig = Rig.create(lockDir: dir)..signedIn();
    rig.keychain[revocationCapabilityKey(providerId)] = binding;
    final container = await compose(port: rig.port());
    final provider = _ProviderSignOut(rig);

    final result = await signOut(container, provider);

    expect(provider.calls, 1);
    expect(provider.sentBefore.single, ['/auth/native/session/logout']);
    expect(provider.heldAt.single, isTrue);
    expect(rig.api.requests, hasLength(1));
    expect(apiClientAdapter.requests, isEmpty);
    expect(result.status, LogoutStatus.revoked);
    expect(await tombstones(), isEmpty);
    expect(
      rig.keychain.containsKey(revocationCapabilityKey(providerId)),
      isFalse,
    );
    expect(await rig.holdsNoCredential(), isTrue);
  });

  test(
      'ADR-012 7.1 NATIVE-SESSION-AC-002 a throwing provider sign-out (switch '
      'on) is called once and the local purge still completes', () async {
    rig = Rig.create(lockDir: dir)..signedIn();
    rig.keychain[revocationCapabilityKey(providerId)] = binding;
    rig.api.answer = Answer.serverError;
    final container = await compose(port: rig.port());
    final provider = _ProviderSignOut(rig, fails: true);

    final result = await signOut(container, provider);

    expect(provider.calls, 1);
    expect(provider.sentBefore.single, ['/auth/native/session/logout']);
    expect(rig.api.requests, hasLength(1));
    expect(result.status, LogoutStatus.revocationPending);
    expect(result.tombstoneRecorded, isTrue);
    expect((await tombstones()).single.sessionId, providerId);
    // The capability is kept for the deferred revoke.
    expect(rig.keychain[revocationCapabilityKey(providerId)], binding);
    expect(await rig.holdsNoCredential(), isTrue);
  });
}
