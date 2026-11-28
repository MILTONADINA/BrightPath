// ADR-012 falsifier F8 (logout safety), clause NATIVE-SESSION-AC-002.
//
// Fakes only the provider/network boundary (NativeLogoutPort, provider
// sign-out), the platform secure-storage channel (the plugin's own test
// platform via setMockInitialValues) and the clock. The coordinator, the
// credential purge, the real Drift queue (NativeDatabase.memory()) and the
// sandbox tombstone file are the production code.
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/api/auth_interceptor.dart';
import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/generated_native_session_port.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_logout.dart';
import 'package:brightpath/core/auth/native_logout_port.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/native_session_binding.dart';
import 'package:brightpath/core/auth/native_session_lock.dart';
import 'package:brightpath/core/auth/revocation_tombstone.dart';
import 'package:brightpath/core/auth/sync_session_fence.dart';
import 'package:brightpath/core/auth/unsynced_intent_count.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:dio/dio.dart';
import 'package:drift/native.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

import 'adr012_native_session_support.dart'
    show Answer, RecordingAdapter, apiBase, binding, liveSession, revokedReply;

const owner = 'teacher-a';
const tenant = 'tenant-a';
const sessionId = '11111111-2222-3333-4444-555555555555';
final issuedAt = DateTime.utc(2026, 11, 20, 8, 30);

class ScriptedPort implements NativeLogoutPort {
  ScriptedPort(this.logout, {this.revoke});
  final Future<RevocationAck> Function() logout;
  final Future<RevocationAck> Function(String capability)? revoke;
  final revokedWith = <String>[];
  var logoutCalls = 0;

  @override
  Future<bool> bindCurrentSession() async => false;

  @override
  Future<RevocationAck> logoutCurrentSession() {
    logoutCalls++;
    return logout();
  }

  @override
  Future<RevocationAck> revokeWithCapability(String capability) {
    revokedWith.add(capability);
    return revoke!(capability);
  }
}

SyncOperation op(String id, {String user = owner, SyncStatus? status}) =>
    SyncPayloads.attendanceOp(
      classId: 'class-$id',
      date: '2026-11-20',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: tenant,
      userId: user,
    ).copyWith(id: id, organizationId: 'org-a', status: status);

class Harness {
  Harness._(this.keychain, this.db, this.queue, this.dir);

  final Map<String, String> keychain;
  final AppDatabase db;
  final SyncQueueManager queue;
  final Directory dir;
  final calls = <String>[];

  static Future<Harness> create() async {
    final keychain = <String, String>{};
    FlutterSecureStorage.setMockInitialValues(keychain);
    final db = AppDatabase(NativeDatabase.memory());
    final queue = driftSyncQueue(db, legacyStorage: appSecureStorage);
    await queue.init();
    final dir = await Directory.systemTemp.createTemp('f8-');
    final h = Harness._(keychain, db, queue, dir);
    addTearDown(() async {
      await db.close();
      await dir.delete(recursive: true);
    });
    final authority = NativeSessionAuthority.forStorage(appSecureStorage);
    keychain[authority.persistSessionKey] = '{"refresh_token":"rt-secret"}';
    keychain[syncUserIdKey] = owner;
    keychain[syncTenantIdKey] = tenant;
    keychain['auth_identity_$owner'] = '{"roles":["teacher"]}';
    keychain['auth_identity_teacher-b'] = '{"roles":["parent"]}';
    keychain['auth_identity_orphan'] = '{"roles":["admin"]}';
    keychain[revocationCapabilityKey(sessionId)] = 'cap-opaque';
    return h;
  }

  RevocationTombstoneStore get tombstones =>
      RevocationTombstoneStore(() async => dir);

  Future<LogoutResult> logout(
    NativeLogoutPort port, {
    DiscardConfirmer? confirm,
    Future<void> Function()? providerSignOut,
  }) =>
      NativeLogout(
        storage: appSecureStorage,
        port: port,
        tombstones: tombstones,
        clock: () => issuedAt,
      ).run(
        userId: owner,
        tenantId: tenant,
        sessionId: sessionId,
        loadIntents: () async {
          await queue.init();
          return queue.all;
        },
        confirmDiscard: confirm,
        beforeRevocation: () async => calls.add('push-unregister'),
        providerSignOut:
            providerSignOut ?? () async => calls.add('provider-sign-out'),
        wipeLocal: ({required bool purgeOwnerQueue}) async {
          calls.add('wipe purge=$purgeOwnerQueue');
          if (purgeOwnerQueue) {
            await queue.purgeOwner(userId: owner, tenantId: tenant);
          }
        },
      );

  Future<List<String>> ownerRows() async {
    await queue.init();
    return [
      for (final o in queue.all)
        if (o.userId == owner) o.id,
    ];
  }

  bool get credentialsGone =>
      !keychain.keys.any((k) => k.startsWith('sb-')) &&
      !keychain.containsKey(syncUserIdKey) &&
      !keychain.keys.any((k) => k.startsWith('auth_identity_'));
}

Future<RevocationAck> ack() async => RevocationAck.acknowledged;
Future<RevocationAck> offline() async =>
    throw const SocketException('Network is unreachable');

void main() {
  test(
      'ADR-012 7.1 F8 F10 HTTP deferred reply deletes custody only on full ack',
      () async {
    final h = await Harness.create();
    final adapter = RecordingAdapter();
    // The real authority (kill switch forced on for this test only) behind
    // the real interceptor; the generated-client port over both transports.
    final authority = NativeSessionAuthority(
      appSecureStorage,
      activation: NativeCustodyActivation.enabledForTesting,
      authClient: () => null,
      lock: NativeSessionLock(lockPath: '${h.dir.path}/session.lock'),
    )..adoptSession(liveSession());
    NativeSessionAuthority.installForTesting(appSecureStorage, authority);
    addTearDown(
      () => NativeSessionAuthority.installForTesting(
        appSecureStorage,
        NativeSessionAuthority(appSecureStorage),
      ),
    );
    final dio = Dio(BaseOptions(baseUrl: apiBase))..httpClientAdapter = adapter;
    dio.interceptors.add(
      AuthInterceptor(appSecureStorage, dio, authority: authority),
    );
    final port = GeneratedNativeSessionPort(
      authenticated: dio,
      authority: authority,
      isOnline: () => true,
      capabilityTransport: () =>
          capabilityOnlyTransport(baseUrl: apiBase, adapter: adapter),
    );
    h.keychain[revocationCapabilityKey(sessionId)] = binding;
    adapter.answer = Answer.timeout;
    expect((await h.logout(port)).status, LogoutStatus.revocationPending);
    expect(h.credentialsGone, isTrue);
    adapter.answer = Answer.ok;
    adapter.body = revokedReply(provider: 'PENDING');
    expect(
      await flushPendingRevocations(
        storage: appSecureStorage,
        port: port,
        tombstones: h.tombstones,
      ),
      1,
    );
    expect(await h.tombstones.list(), hasLength(1));
    expect(h.keychain[revocationCapabilityKey(sessionId)], binding);
    adapter.body = revokedReply();
    expect(
      await flushPendingRevocations(
        storage: appSecureStorage,
        port: port,
        tombstones: h.tombstones,
      ),
      0,
    );
    expect(await h.tombstones.list(), isEmpty);
    expect(h.keychain.containsKey(revocationCapabilityKey(sessionId)), isFalse);
  });

  test(
      'F8 NATIVE-SESSION-AC-002 count classifies unsent, sent-unacknowledged '
      'and indeterminate owner rows and ignores committed and other owners',
      () {
    final count = UnsyncedIntentCount.of(
      [
        op('p', status: SyncStatus.pending),
        op('f', status: SyncStatus.failed),
        op('c', status: SyncStatus.conflicted),
        op('s', status: SyncStatus.syncing),
        op('i', status: SyncStatus.indeterminate),
        op('done', status: SyncStatus.committed),
        op('other', user: 'teacher-b'),
      ],
      userId: owner,
      tenantId: tenant,
    );
    expect(
      [count.unsent, count.sentUnacknowledged, count.indeterminate],
      [3, 1, 1],
    );
    expect(count.total, 5);
  });

  test(
      'F8 NATIVE-SESSION-AC-002 pending work: declined confirmation names the '
      'count and leaves work, session and tokens untouched', () async {
    final h = await Harness.create();
    await h.queue.enqueueBatch([
      op('a'),
      op('b', status: SyncStatus.indeterminate),
      op('x', user: 'teacher-b'),
    ]);
    final port = ScriptedPort(ack);
    UnsyncedIntentCount? shown;
    final result = await h.logout(
      port,
      confirm: (c) async {
        shown = c;
        return false;
      },
    );
    expect(result.status, LogoutStatus.cancelled);
    expect(shown!.total, 2);
    // Under the v1 boundary these rows load as held (failed); a held row is
    // still unsynced work an owner purge would destroy, so it is counted.
    expect(shown!.unsent + shown!.indeterminate, 2);
    expect(await h.ownerRows(), unorderedEquals(['a', 'b']));
    expect(h.keychain.containsKey(syncUserIdKey), isTrue);
    expect(h.keychain['auth_identity_$owner'], isNotNull);
    expect(port.logoutCalls, 0);
    expect(h.calls, isEmpty);
    expect(await h.tombstones.list(), isEmpty);
  });

  test(
      'F8 NATIVE-SESSION-AC-002 confirmed discard purges only the owner rows; '
      'the next principal cannot see earlier work', () async {
    final h = await Harness.create();
    await h.queue.enqueueBatch([op('a'), op('x', user: 'teacher-b')]);
    final result =
        await h.logout(ScriptedPort(ack), confirm: (_) async => true);
    expect(result.discardedUnsynced, isTrue);
    expect(await h.ownerRows(), isEmpty);
    expect(h.queue.all.map((o) => o.userId), ['teacher-b']);
  });

  test(
      'F8 NATIVE-SESSION-AC-002 with no confirmer unsynced work is never '
      'discarded: it stays fenced to its owner while credentials go', () async {
    final h = await Harness.create();
    await h.queue.enqueueBatch([op('a')]);
    final result = await h.logout(ScriptedPort(ack));
    expect(result.discardedUnsynced, isFalse);
    expect(h.calls, contains('wipe purge=false'));
    expect(await h.ownerRows(), ['a']);
    expect(h.credentialsGone, isTrue);
  });

  test(
      'F8 NATIVE-SESSION-AC-002 offline logout writes a {session_id, '
      'issued_at} tombstone outside Drift, purges tokens, reports pending',
      () async {
    final h = await Harness.create();
    final result = await h.logout(ScriptedPort(offline));
    expect(result.status, LogoutStatus.revocationPending);
    expect(result.tombstoneRecorded, isTrue);
    final files = Directory('${h.dir.path}/${RevocationTombstoneStore.folder}')
        .listSync()
        .whereType<File>()
        .toList();
    expect(files, hasLength(1));
    final raw = files.single.readAsStringSync();
    expect(
      (jsonDecode(raw) as Map).keys,
      unorderedEquals(['session_id', 'issued_at']),
    );
    expect(raw, isNot(contains('rt-secret')));
    expect(raw, isNot(contains('cap-opaque')));
    final t = (await h.tombstones.list()).single;
    expect(t.sessionId, sessionId);
    expect(t.issuedAt, issuedAt);
    expect(h.credentialsGone, isTrue);
    expect(h.keychain[revocationCapabilityKey(sessionId)], 'cap-opaque');
  });

  for (final c in <String, Future<RevocationAck> Function()>{
    'timeout': () async => throw TimeoutException('logout'),
    '5xx mapped to indeterminate': () async => RevocationAck.indeterminate,
    'dropped connection': () async =>
        throw const HttpException('Connection closed'),
  }.entries) {
    test(
        'F8 NATIVE-SESSION-AC-002 indeterminate online logout (${c.key}) '
        'writes the tombstone and never reports revoked', () async {
      final h = await Harness.create();
      final result = await h.logout(ScriptedPort(c.value));
      expect(result.status, LogoutStatus.revocationPending);
      expect((await h.tombstones.list()).single.sessionId, sessionId);
      expect(h.credentialsGone, isTrue);
    });
  }

  test(
      'F8 NATIVE-SESSION-AC-002 acknowledged logout writes no tombstone, '
      'deletes the capability and reports revoked', () async {
    final h = await Harness.create();
    final result = await h.logout(ScriptedPort(ack));
    expect(result.status, LogoutStatus.revoked);
    expect(await h.tombstones.list(), isEmpty);
    expect(h.keychain.containsKey(revocationCapabilityKey(sessionId)), isFalse);
    expect(
      h.calls,
      ['push-unregister', 'provider-sign-out', 'wipe purge=true'],
    );
  });

  test(
      'F8 NATIVE-SESSION-AC-002 every auth_identity_* entry is purged by '
      'prefix, not only the fenced user', () async {
    final h = await Harness.create();
    await h.logout(ScriptedPort(ack));
    expect(
      h.keychain.keys.where((k) => k.startsWith('auth_identity_')),
      isEmpty,
    );
  });

  test(
      'F8 NATIVE-SESSION-AC-002 a throwing provider sign-out (offline) never '
      'leaves tokens behind, and the tombstone is written first', () async {
    final h = await Harness.create();
    final result = await h.logout(
      ScriptedPort(offline),
      providerSignOut: () async {
        expect(await h.tombstones.list(), hasLength(1));
        throw const SocketException('offline');
      },
    );
    expect(result.status, LogoutStatus.revocationPending);
    expect(h.credentialsGone, isTrue);
  });

  test(
      'F8 NATIVE-SESSION-AC-002 tombstone and capability survive until an '
      'acknowledged deferred revocation', () async {
    final h = await Harness.create();
    await h.logout(ScriptedPort(offline));
    final failing = ScriptedPort(ack, revoke: (_) async => throw 'offline');
    expect(
      await flushPendingRevocations(
        storage: appSecureStorage,
        port: failing,
        tombstones: h.tombstones,
      ),
      1,
    );
    expect(failing.revokedWith, ['cap-opaque']);
    expect(await h.tombstones.list(), hasLength(1));
    expect(h.keychain[revocationCapabilityKey(sessionId)], 'cap-opaque');
    final acking =
        ScriptedPort(ack, revoke: (_) async => RevocationAck.acknowledged);
    expect(
      await flushPendingRevocations(
        storage: appSecureStorage,
        port: acking,
        tombstones: h.tombstones,
      ),
      0,
    );
    expect(await h.tombstones.list(), isEmpty);
    expect(h.keychain.containsKey(revocationCapabilityKey(sessionId)), isFalse);
  });

  test('ADR-012 7.1 F8 disabled profile port never claims a revocation',
      () async {
    const port = UnbuiltNativeLogoutPort();
    expect(await port.logoutCurrentSession(), RevocationAck.indeterminate);
    expect(await port.revokeWithCapability('c'), RevocationAck.indeterminate);
    final h = await Harness.create();
    final result = await h.logout(port);
    expect(result.status, LogoutStatus.revocationPending);
    expect(await h.tombstones.list(), hasLength(1));
  });
}
