// ADR-012 falsifier F11 "Offline cold start without the session"
// (docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md, falsifier table):
// "Session entry unreadable or revoked. Fail if the database cannot open or
// scoped reads fail." ADR-012 section 6 states the rule directly: "Opening the
// database needs only the ADR-011 key, never the session. So an offline cold
// start works even when the session is expired, revoked or unreadable."
//
// These tests run the app's REAL startup path, not a hand-built stack:
//   * `initCritical()` (lib/app_bootstrap.dart) — the gate that decides whether
//     the application is admitted at all, i.e. whether main() ever reaches
//     `AppDatabase.open()`;
//   * the real `AuthNotifier` boot (lib/core/auth/auth_service.dart), which is
//     where a revoked refresh is classified;
//   * the real `NativeSessionAuthority` and the real Drift `AppDatabase` with
//     its real DAOs (in-memory here, as the falsifier harness requires).
//
// Only the platform secure-storage channel (the session entry is unreadable,
// or holds a credential the provider rejects) and the provider refresh endpoint
// are fake. Nothing here reads or writes a credential.
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:brightpath/app_bootstrap.dart';
import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/install_marker.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/native_session_generation.dart';
import 'package:brightpath/core/auth/offline_identity_lease.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:brightpath/core/database/app_database.dart';
import 'package:brightpath/core/database/local_store_key.dart';
import 'package:drift/drift.dart' show Value;
import 'package:drift/native.dart';
import 'package:flutter/services.dart' show PlatformException;
import 'package:flutter_riverpod/flutter_riverpod.dart' show ProviderContainer;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:path_provider_platform_interface/path_provider_platform_interface.dart';
import 'package:plugin_platform_interface/plugin_platform_interface.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart'
    show Session, Supabase, User;

import '../../../helpers/boot_custody_harness.dart';
import '../../../helpers/fake_secure_storage.dart';

const _tenantA = 'tenant-a';
const _tenantB = 'tenant-b';

/// The ADR-011 database key is a separate entry with a separate owner
/// (ADR-012 section 9); it must stay readable while the session entry is not.
final _dbKey = Uint8List.fromList(List<int>.generate(32, (i) => i));

/// Platform channel fake whose session entry cannot be read, the way a locked
/// or invalidated Keychain/Keystore behaves. Every other entry is untouched.
class _UnreadableSessionStorage extends FakeSecureStorage {
  final List<String> deletes = [];

  @override
  Future<String?> read({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    if (key == nativeSessionPersistKey()) {
      throw PlatformException(code: 'Exception encountered', message: 'locked');
    }
    return super.read(key: key);
  }

  @override
  Future<void> delete({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    deletes.add(key);
    return super.delete(key: key);
  }
}

/// Platform channel fake whose entry becomes unreadable after admission, the
/// way a device that locks between startup and the session restore behaves.
class _LockableStorage extends FakeSecureStorage {
  bool locked = false;

  @override
  Future<String?> read({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    if (locked && key == nativeSessionPersistKey()) {
      throw PlatformException(code: 'Exception encountered', message: 'locked');
    }
    return super.read(key: key);
  }
}

/// Provider refresh that answers "this credential is no longer valid".
class _RejectedRefresh extends NativeSessionRefresh {
  _RejectedRefresh(super.storage)
      : super(
          persistSessionKey: nativeSessionPersistKey(),
          authClient: () => null,
        );

  int calls = 0;

  @override
  Future<String?> refresh() async {
    calls++;
    return null;
  }
}

/// The app-support directory `initCritical` resolves for the install marker.
class _SupportPathProvider extends PathProviderPlatform
    with MockPlatformInterfaceMixin {
  _SupportPathProvider(this.path);

  final String path;

  @override
  Future<String?> getApplicationSupportPath() async => path;
}

/// Install one authority over [storage] AND over the process's shared custody
/// adapter, so both `initCritical()` and the real notifier boot resolve it.
NativeSessionAuthority _installAuthority(
  FlutterSecureStorage storage, {
  NativeSessionRefresh? refresher,
}) {
  final authority = NativeSessionAuthority(
    storage,
    activation: NativeCustodyActivation.enabledForTesting,
    authClient: () => null,
    refresher: refresher,
  );
  NativeSessionAuthority.installForTesting(storage, authority);
  NativeSessionAuthority.installForTesting(appSecureStorage, authority);
  return authority;
}

/// The at-rest entry a real sign-in leaves: refresh-only, no reusable token,
/// stamped with the generation its bind record names (draft A2).
String _refreshOnlyEntry() => withSessionGeneration(_entry(), t2Generation);

String _entry() => toRefreshOnlyRepresentation(
      jsonEncode(
        Session(
          accessToken: 'at-old',
          refreshToken: 'rt-old',
          tokenType: 'bearer',
          user: const User(
            id: t2UserId,
            appMetadata: {},
            userMetadata: {},
            aud: 'authenticated',
            createdAt: '2026-01-01T00:00:00Z',
          ),
        ).toJson(),
      ),
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory dir;
  var supabaseReady = false;

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('f11-app-');
    PathProviderPlatform.instance = _SupportPathProvider(dir.path);
    // A present install marker: F9's reinstall purge is not this falsifier.
    await SandboxInstallMarker(() async => dir).write();
    FlutterSecureStorage.setMockInitialValues({});
    SharedPreferences.setMockInitialValues({});
    supabaseReady = false;
  });

  tearDown(() async {
    if (supabaseReady) await Supabase.instance.dispose();
    await dir.delete(recursive: true);
  });

  /// Cold start exactly as main() sequences it: critical admission first, then
  /// the real session notifier, then the Drift store the app opens.
  Future<({AppDatabase db, ProviderContainer container})> coldStart(
    FlutterSecureStorage storage, {
    void Function()? afterAdmission,
  }) async {
    await initCritical();
    supabaseReady = true;
    afterAdmission?.call();
    final container = await bootCustodyApp(storage);
    final db = AppDatabase(NativeDatabase.memory());
    addTearDown(db.close);
    await db.studentsDao.upsertFromApi(const [
      CachedStudentsCompanion(
        id: Value('student-a1'),
        data: Value('{"name":"Amina"}'),
        tenantId: Value(_tenantA),
        locallyModified: Value(false),
      ),
      CachedStudentsCompanion(
        id: Value('student-b1'),
        data: Value('{"name":"Baraka"}'),
        tenantId: Value(_tenantB),
        locallyModified: Value(false),
      ),
    ]);
    return (db: db, container: container);
  }

  test(
      'F11 ADR-012-S6 unreadable session entry: critical admission still '
      'succeeds, the ADR-011 key stays readable, and the Drift store opens and '
      'serves scoped reads', () async {
    final storage = _UnreadableSessionStorage()
      ..seed(nativeSessionPersistKey(), _refreshOnlyEntry())
      ..seed(syncUserIdKey, t2UserId)
      ..seed(syncTenantIdKey, _tenantA)
      ..seed(localStoreKeyEntryName, base64Encode(_dbKey));
    _installAuthority(storage);

    final cold = await coldStart(storage);
    final db = cold.db;

    // ADR-012 section 9: the database key is a separate entry with a separate
    // owner; the session's unreadability must not touch it.
    final key = await SecureLocalStoreKeyCustodian(
      store: AppSecureLocalStoreSecretStore(storage),
    ).read();
    expect(key, _dbKey);
    // An unreadable entry is never deleted as if it were invalidated
    // (ADR-012 section 8: a transient read error retries later).
    expect(storage.deletes, isNot(contains(nativeSessionPersistKey())));
    expect(storage.rawRead(nativeSessionPersistKey()), isNotNull);

    final rows = await db.studentsDao.getAllForTenant(_tenantA);
    expect(rows.map((r) => r.id), ['student-a1']);
    expect(await db.studentsDao.getAllForTenant(_tenantB), hasLength(1));
  });

  test(
      'F11 ADR-012-S6 revoked session entry: cold start opens the Drift store '
      'and serves the retained scoped read after the revocation is classified',
      () async {
    final storage = FakeSecureStorage()
      ..seed(nativeSessionPersistKey(), _refreshOnlyEntry());
    seedBindRecord(storage);
    final refresh = _RejectedRefresh(storage);
    _installAuthority(storage, refresher: refresh);

    final cold = await coldStart(storage);
    final db = cold.db;

    // The real notifier classified the revocation (one provider attempt).
    expect(refresh.calls, greaterThanOrEqualTo(1));
    expect(
      storage.rawRead(nativeSessionPersistKey()),
      isNull,
      reason: 'a revoked credential is dropped, not kept as a usable session',
    );
    // The revocation ends the session, never the offline data.
    final rows = await db.studentsDao.getAllForTenant(_tenantA);
    expect(rows.map((r) => r.id), ['student-a1']);
    expect(await db.studentsDao.getAllForTenant(_tenantB), hasLength(1));
  });

  test(
      'F11 ADR-012-S6 a session entry that turns unreadable after admission '
      'restores no principal, deletes nothing and still opens the Drift store '
      'with its scoped reads', () async {
    final storage = _LockableStorage()
      ..seed(nativeSessionPersistKey(), _refreshOnlyEntry());
    _installAuthority(storage);

    // The device locks after critical admission, before the session restore.
    final cold = await coldStart(
      storage,
      afterAdmission: () => storage.locked = true,
    );

    expect(
      cold.container.read(authProvider).status,
      AuthStatus.unauthenticated,
      reason: 'the unreadable entry is not a sign-in and not a sign-out',
    );
    expect(storage.rawRead(nativeSessionPersistKey()), isNotNull);
    final rows = await cold.db.studentsDao.getAllForTenant(_tenantA);
    expect(rows.map((r) => r.id), ['student-a1']);
    expect(await cold.db.studentsDao.getAllForTenant(_tenantB), hasLength(1));
  });

  test(
      'F11 ADR-012-S8 a locked session entry (told apart from an invalidated '
      'one by classifySecureEntryReadFailure) with no cached offline identity '
      'lease admits no principal, resolves no read partition and keeps the '
      'entry', () async {
    final storage = _UnreadableSessionStorage()
      ..seed(nativeSessionPersistKey(), _refreshOnlyEntry())
      ..seed(syncUserIdKey, t2UserId);
    _installAuthority(storage);

    await initCritical();
    supabaseReady = true;
    final container = await bootCustodyApp(storage);

    expect(
      container.read(authProvider).status,
      isNot(AuthStatus.authenticated),
    );
    expect(container.read(authProvider).user, isNull);
    expect(container.read(authProvider).tenantId, isNull);
    expect(storage.rawRead(nativeSessionPersistKey()), isNotNull);
  });

  test(
      'F11 ADR-012-S8 a locked session entry with a cached offline lease for '
      'the fenced tenant: the app path resolves the read-only scope, the Drift '
      'store serves that tenant, and the scope authorizes nothing', () async {
    final storage = _UnreadableSessionStorage()
      ..seed(nativeSessionPersistKey(), _refreshOnlyEntry())
      ..seed(syncUserIdKey, t2UserId)
      ..seed(syncTenantIdKey, _tenantA)
      ..seed(
        'auth_identity_$t2UserId',
        jsonEncode(
          newOfflineIdentityLease(
            roles: const ['teacher'],
            tenantId: _tenantA,
            tenantTimezone: 'Africa/Nairobi',
            organizationId: 'school-1',
            now: DateTime.now().toUtc(),
          ),
        ),
      );
    _installAuthority(storage);

    final cold = await coldStart(storage);
    final state = cold.container.read(authProvider);

    expect(state.user?.id, t2UserId);
    expect(state.tenantId, _tenantA);
    // Non-authorizing: not signed in and no roles, so no guard admits anything.
    expect(state.status, AuthStatus.unauthenticated);
    expect(state.roles, isEmpty);
    expect(storage.rawRead(nativeSessionPersistKey()), isNotNull);
    final rows = await cold.db.studentsDao.getAllForTenant(_tenantA);
    expect(rows.map((r) => r.id), ['student-a1']);
    expect(await cold.db.studentsDao.getAllForTenant(_tenantB), hasLength(1));
  });
}
