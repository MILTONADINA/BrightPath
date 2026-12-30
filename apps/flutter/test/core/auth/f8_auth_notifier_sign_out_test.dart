// ADR-012 F8 / NATIVE-SESSION-AC-002 through the real AuthNotifier: signOut
// must route through the NativeLogout coordinator, the real Drift wipe and the
// real credential purge. Fakes: provider sign-out (throws: offline), the
// platform secure-storage channel and the clock.
import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/auth_sign_out.dart';
import 'package:brightpath/core/auth/native_logout.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/revocation_tombstone.dart';
import 'package:brightpath/core/database/app_database.dart' hide SyncOperation;
import 'package:brightpath/core/database/database_provider.dart';
import 'package:brightpath/core/offline/sync_payloads.dart';
import 'package:brightpath/core/offline/sync_queue.dart';
import 'package:brightpath/core/offline/sync_queue_drift_store.dart';
import 'package:brightpath/core/offline/sync_service.dart';
import 'package:drift/drift.dart' show Value;
import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Session, User;

const _owner = 'teacher-a';
const _tenant = 'tenant-a';
const _sessionId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
final _issuedAt = DateTime.utc(2026, 11, 20, 9);

const _user = User(
  id: _owner,
  appMetadata: {},
  userMetadata: {},
  aud: 'authenticated',
  createdAt: '2026-11-20T00:00:00Z',
);

String _jwt() {
  String part(Object o) =>
      base64Url.encode(utf8.encode(jsonEncode(o))).replaceAll('=', '');
  return '${part({'alg': 'none'})}.${part({
        'session_id': _sessionId,
        'sub': _owner,
      })}.sig';
}

class _SignedIn extends AuthNotifier {
  @override
  AuthState build() => const AuthState(
        status: AuthStatus.authenticated,
        user: _user,
        roles: ['teacher'],
        tenantId: _tenant,
      );

  @override
  FlutterSecureStorage get secureStorage => appSecureStorage;

  @override
  Session? get currentSession =>
      Session(accessToken: _jwt(), tokenType: 'bearer', user: _user);

  @override
  Future<void> providerSignOut() async =>
      throw const SocketException('Network is unreachable');
}

SyncOperation _op(String id, String user) => SyncPayloads.attendanceOp(
      classId: 'class-$id',
      date: '2026-11-20',
      studentStatuses: const {'stu-1': 'present'},
      tenantId: _tenant,
      userId: user,
    ).copyWith(id: id, organizationId: 'org-a');

void main() {
  late Map<String, String> keychain;
  late AppDatabase db;
  late SyncQueueManager queue;
  late Directory dir;
  late ProviderContainer container;

  setUp(() async {
    keychain = <String, String>{};
    FlutterSecureStorage.setMockInitialValues(keychain);
    db = AppDatabase(NativeDatabase.memory());
    queue = driftSyncQueue(db, legacyStorage: appSecureStorage);
    await queue.init();
    await queue.enqueueBatch([_op('mine', _owner), _op('theirs', 'teacher-b')]);
    await db.studentsDao.upsertFromApi([
      const CachedStudentsCompanion(
        id: Value('s1'),
        data: Value('{"name":"A"}'),
        tenantId: Value(_tenant),
        locallyModified: Value(false),
      ),
    ]);
    dir = await Directory.systemTemp.createTemp('f8n-');
    keychain[NativeSessionAuthority.forStorage(appSecureStorage)
        .persistSessionKey] = '{"refresh_token":"rt-secret"}';
    keychain[syncUserIdKey] = _owner;
    keychain['auth_identity_$_owner'] = '{}';
    keychain['auth_identity_other'] = '{}';
    container = ProviderContainer(
      overrides: [
        authProvider.overrideWith(_SignedIn.new),
        appDatabaseProvider.overrideWithValue(db),
        syncQueueProvider.overrideWithValue(queue),
        revocationTombstoneStoreProvider
            .overrideWithValue(RevocationTombstoneStore(() async => dir)),
        logoutClockProvider.overrideWithValue(() => _issuedAt),
      ],
    );
    container.read(authProvider);
  });

  tearDown(() async {
    container.dispose();
    await db.close();
    await dir.delete(recursive: true);
  });

  Future<List<String>> rows() async {
    await queue.init();
    return queue.all.map((o) => o.id).toList();
  }

  test(
      'F8 NATIVE-SESSION-AC-002 AuthNotifier.signOutConfirmed offline: count '
      'shown, tombstone written, Drift wiped, owner rows and tokens purged',
      () async {
    var shown = -1;
    final result = await container
        .read(authProvider.notifier)
        .signOutConfirmed((count) async {
      shown = count.total;
      return true;
    });
    expect(shown, 1);
    expect(result.status, LogoutStatus.revocationPending);
    final t = (await RevocationTombstoneStore(() async => dir).list()).single;
    expect(t.sessionId, _sessionId);
    expect(t.issuedAt, _issuedAt);
    expect(await rows(), ['theirs']);
    expect(await db.studentsDao.getAllForTenant(_tenant), isEmpty);
    expect(keychain.keys.where((k) => k.startsWith('sb-')), isEmpty);
    expect(keychain.keys.where((k) => k.startsWith('auth_identity_')), isEmpty);
    expect(keychain.containsKey(syncUserIdKey), isFalse);
  });

  test(
      'F8 NATIVE-SESSION-AC-002 bare AuthNotifier.signOut never discards '
      'unsynced work but still purges credentials', () async {
    await container.read(authProvider.notifier).signOut();
    expect(await rows(), unorderedEquals(['mine', 'theirs']));
    expect(keychain.keys.where((k) => k.startsWith('auth_identity_')), isEmpty);
    expect(keychain.containsKey(syncUserIdKey), isFalse);
  });

  test(
      'F8 wiring (mfa_required, identity_unavailable and '
      'password_change_required screens) offers the logoutPromptFor discard '
      'prompt on the signOutConfirmed path and never calls the bare signOut()',
      () {
    for (final screen in [
      'mfa_required_screen.dart',
      'identity_unavailable_screen.dart',
      'password_change_required_screen.dart',
    ]) {
      final src = File('lib/features/auth/screens/$screen').readAsStringSync();
      expect(src, contains('signOutConfirmed('));
      expect(src, contains('logoutPromptFor(context, ref)'));
      expect(src, isNot(contains('.signOut()')));
    }
  });
}
