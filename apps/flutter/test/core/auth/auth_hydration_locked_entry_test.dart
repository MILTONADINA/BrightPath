// ADR-012 F11 (section 6/8): a cold start whose session entry is LOCKED
// (SecureEntryReadFailure.locked) hydrates the last principal's leased offline
// identity into a read-only, non-authorizing partition through the production
// AuthNotifier boot. Everything else stays denied: an invalidated entry, a
// missing or refused lease, a tenant that disagrees with the sync fence, and a
// build whose custody kill switch is off.
import 'dart:convert';

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/offline_identity_lease.dart';
import 'package:brightpath/core/router/app_router_redirect.dart';
import 'package:brightpath/core/storage/secure_entry_read_failure.dart';
import 'package:flutter/services.dart' show PlatformException;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;

import '../../helpers/boot_custody_harness.dart';
import '../../helpers/fake_secure_storage.dart';

const _leaseKey = 'auth_identity_$t2UserId';

/// The platform refuses to read the custody entry with [failure] while it
/// exists; every other entry reads normally.
class _RefusingCustodyStorage extends FakeSecureStorage {
  _RefusingCustodyStorage(this.failure);
  final PlatformException failure;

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
    final value = await super.read(key: key);
    if (key == t2CustodyKey && value != null) throw failure;
    return value;
  }
}

PlatformException _ios(int status) => PlatformException(
      code: iosSecurityResultCode,
      message: 'Code: $status',
      details: status,
    );

String _lease({String tenantId = 'tenant-1'}) => jsonEncode(
      newOfflineIdentityLease(
        roles: const ['teacher'],
        tenantId: tenantId,
        tenantTimezone: 'Africa/Nairobi',
        organizationId: 'school-1',
        now: DateTime.now().toUtc(),
      ),
    );

_RefusingCustodyStorage _device(
  PlatformException failure, {
  String? lease,
  String fencedTenant = 'tenant-1',
}) {
  final storage = _RefusingCustodyStorage(failure)
    ..seed(t2CustodyKey, refreshOnlyEntry('rt-locked'))
    ..seed(syncUserIdKey, t2UserId)
    ..seed(syncTenantIdKey, fencedTenant);
  if (lease != null) storage.seed(_leaseKey, lease);
  return storage;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    await initSupabaseForBootTests();
  });

  tearDownAll(() => Supabase.instance.dispose());

  NativeCustodyActivation enabled() => NativeCustodyActivation.enabledForTesting;

  test('F11 locked entry: the leased identity resolves a read-only scope that '
      'authorizes nothing, keeps the entry and charges the lease', () async {
    final storage = _device(_ios(iosInteractionNotAllowed), lease: _lease());
    final refresh = CountingRefresh(storage);
    t2Authority(storage, activation: enabled(), refresher: refresh);

    final container = await bootCustodyApp(storage);
    final state = container.read(authProvider);

    expect(state.user?.id, t2UserId);
    expect(state.tenantId, 'tenant-1');
    expect(state.organizationId, 'school-1');
    expect(state.tenantTimezone, 'Africa/Nairobi');
    // Non-authorizing: not signed in, no roles, every guarded route denied.
    expect(state.status, AuthStatus.unauthenticated);
    expect(state.roles, isEmpty);
    expect(redirectForAuthState(state, '/attendance'), '/login');
    expect(redirectForAuthState(state, '/home'), '/login');
    // Locked is retried later, never revoked: no provider call, entry kept.
    expect(refresh.calls, 0);
    expect(storage.rawRead(t2CustodyKey), isNotNull);
    expect(storage.rawRead(syncUserIdKey), t2UserId);
    expect(storage.rawRead(syncTenantIdKey), 'tenant-1');
    // The lease is charged on this read (ADR-012 6), not served for free.
    final charged = jsonDecode(storage.rawRead(_leaseKey)!) as Map;
    expect(charged['consumed_ms'] as int, greaterThan(0));
  });

  test('F11 invalidated entry: deleted, typed sign-in, no partition', () async {
    final storage = _device(_ios(-26275), lease: _lease());
    t2Authority(
      storage,
      activation: enabled(),
      refresher: CountingRefresh(storage),
    );

    final container = await bootCustodyApp(storage);

    expect(container.read(authProvider).status, AuthStatus.unauthenticated);
    expect(container.read(authProvider).user, isNull);
    expect(container.read(authProvider).tenantId, isNull);
    expect(storage.rawRead(t2CustodyKey), isNull);
  });

  test('F11 locked entry without a cached lease resolves no partition',
      () async {
    final storage = _device(_ios(iosInteractionNotAllowed));
    t2Authority(
      storage,
      activation: enabled(),
      refresher: CountingRefresh(storage),
    );

    final container = await bootCustodyApp(storage);

    expect(container.read(authProvider).user, isNull);
    expect(container.read(authProvider).tenantId, isNull);
    expect(storage.rawRead(t2CustodyKey), isNotNull);
  });

  test('F11 locked entry whose lease names another tenant than the sync '
      'fence resolves no partition', () async {
    final storage = _device(
      _ios(iosInteractionNotAllowed),
      lease: _lease(tenantId: 'tenant-2'),
    );
    t2Authority(
      storage,
      activation: enabled(),
      refresher: CountingRefresh(storage),
    );

    final container = await bootCustodyApp(storage);

    expect(container.read(authProvider).user, isNull);
    expect(container.read(authProvider).tenantId, isNull);
  });

  test('F11 kill switch off: restoring a locked entry resolves no partition',
      () async {
    final storage = _device(_ios(iosInteractionNotAllowed), lease: _lease());
    t2Authority(
      storage,
      activation: NativeCustodyActivation.current,
      refresher: CountingRefresh(storage),
    );

    final container = await bootCustodyApp(storage);
    // The kill-switch boot purged custody; put the locked device back so only
    // the activation guard can refuse the partition.
    storage
      ..seed(t2CustodyKey, refreshOnlyEntry('rt-locked'))
      ..seed(syncUserIdKey, t2UserId)
      ..seed(syncTenantIdKey, 'tenant-1')
      ..seed(_leaseKey, _lease());
    await container.read(authProvider.notifier).restoreCustodySession();

    expect(container.read(authProvider).user, isNull);
    expect(container.read(authProvider).tenantId, isNull);
  });
}
