// F0002 — a mutable device clock could extend the offline authorization lease
// indefinitely.
//
// The cache stamped `saved_at: now` and later asked `now - saved_at <= 7 days`.
// Both sides came from the same user-settable wall clock, so setting the device
// time to `saved_at + 1 day` before every cold start renewed a REVOKED user's
// roles forever, and with them every tenant-scoped cached roster, grade,
// timetable and clinic record the app renders offline.
//
// The lease now ratchets: a clock reading behind an instant this device already
// observed is refused, and every offline read charges lease outright, so a
// frozen clock still runs the cache out. Only a successful ONLINE fetch — which
// a revoked user cannot obtain — mints a new lease.

import 'dart:convert';

import 'package:brightpath/core/auth/auth_identity_fetcher.dart';
import 'package:brightpath/core/auth/offline_identity_lease.dart';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../helpers/fake_secure_storage.dart';

// Distinctly tagged fixtures: a value from any other source cannot pass.
const _role = 'teacher-lease-fixture';
const _tenant = 'tenant-lease-fixture';
const _userId = 'user-lease-1';
const _cacheKey = 'auth_identity_$_userId';

/// Secure storage whose writes always fail — models a device that can no
/// longer record the lease charge.
class _UnwritableStorage extends FakeSecureStorage {
  @override
  Future<void> write({
    required String key,
    required String? value,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async =>
      throw StateError('keystore unavailable');
}

AuthIdentityFetcher _online(FlutterSecureStorage storage, DateTime now) =>
    AuthIdentityFetcher(
      (path) async => path == '/auth/roles'
          ? {
              'roles': [_role],
            }
          : path == '/users/me/profile'
              ? {
                  'id': _userId,
                  'tenant_id': _tenant,
                  'organization_id': 'school-1',
                }
              : {'timezone': 'Africa/Nairobi'},
      storage: storage,
      userId: _userId,
      now: () => now,
    );

AuthIdentityFetcher _offline(FlutterSecureStorage storage, DateTime now) =>
    AuthIdentityFetcher(
      (path) async => throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
      ),
      storage: storage,
      userId: _userId,
      now: () => now,
    );

Map<String, dynamic> _blob(FakeSecureStorage storage) =>
    jsonDecode(storage.rawRead(_cacheKey)!) as Map<String, dynamic>;

void main() {
  final t0 = DateTime.utc(2026, 8, 1, 8);

  group('AuthIdentityFetcher offline lease', () {
    test('[F0002 regression] a rolled-back clock cannot renew the lease',
        () async {
      final storage = FakeSecureStorage();
      final online = await _online(storage, t0).fetch();
      expect(online.roles, [_role], reason: 'fixture must be cached first');

      final sixDaysLater =
          await _offline(storage, t0.add(const Duration(days: 6))).fetch();
      expect(sixDaysLater.roles, [_role]);
      expect(sixDaysLater.tenantId, _tenant);
      expect(sixDaysLater.organizationId, 'school-1');

      // The revoked user winds the device clock back to an instant the lease
      // already covered. Pre-fix this read age as one day and re-authorized.
      for (var attempt = 0; attempt < 3; attempt++) {
        final rolledBack =
            await _offline(storage, t0.add(const Duration(days: 1))).fetch();
        expect(rolledBack.roles, isEmpty, reason: 'attempt $attempt');
        expect(rolledBack.tenantId, isNull, reason: 'attempt $attempt');
      }
    });

    test('[F0002 regression] a frozen clock still exhausts the lease',
        () async {
      final storage = FakeSecureStorage();
      expect((await _online(storage, t0).fetch()).roles, [_role]);
      final frozen = t0.add(const Duration(days: 1));

      var reads = 0;
      var servedRoles = <String>[];
      while (reads < 2000) {
        final identity = await _offline(storage, frozen).fetch();
        reads++;
        if (identity.roles.isEmpty) break;
        servedRoles = identity.roles;
      }

      expect(servedRoles, [_role], reason: 'early reads must still be served');
      expect(
        reads,
        greaterThan(1),
        reason: 'offline work must not die at once',
      );
      // Pre-fix this loop never ended: age stayed at one day forever.
      expect(reads, lessThan(2000), reason: 'the lease must run out');
    });

    test(
        '[F0002 preservation] an ordinary offline school week keeps admitting '
        'the teacher', () async {
      final storage = FakeSecureStorage();
      expect((await _online(storage, t0).fetch()).roles, [_role]);

      // 279 cold starts spread across just under seven offline days — far more
      // relaunches than a Galaxy A03 teacher makes in a week-long outage.
      final served = <String?>[];
      for (var read = 1; read <= 279; read++) {
        final identity = await _offline(
          storage,
          t0.add(Duration(minutes: 36 * read)),
        ).fetch();
        expect(identity.roles, [_role], reason: 'read $read');
        served.add(identity.tenantId);
      }

      expect(served, hasLength(279));
      expect(served.every((tenant) => tenant == _tenant), isTrue);
    });

    test('[F0002 preservation] the seven-day wall-clock bound still expires',
        () async {
      final storage = FakeSecureStorage();
      expect((await _online(storage, t0).fetch()).roles, [_role]);

      final identity =
          await _offline(storage, t0.add(const Duration(days: 8))).fetch();

      expect(identity.roles, isEmpty);
      expect(identity.tenantId, isNull);
    });

    test(
        '[F0002 preservation] a blob without ratchet fields is '
        'still honoured inside the window', () async {
      final storage = FakeSecureStorage()
        ..seed(
          _cacheKey,
          jsonEncode({
            'roles': [_role],
            'tenant_id': _tenant,
            'tenant_timezone': 'Africa/Nairobi',
            'saved_at': t0.subtract(const Duration(days: 1)).toIso8601String(),
          }),
        );

      final identity = await _offline(storage, t0).fetch();

      // Upgrading must not sign every offline teacher out.
      expect(identity.roles, [_role]);
      expect(identity.tenantId, _tenant);
    });

    test(
        '[R121-19][INV-TIME-001] the preceding build tenant lease is refused '
        'until its timezone can be refreshed', () async {
      final at = t0.subtract(const Duration(hours: 1));
      final storage = FakeSecureStorage()
        ..seed(
          _cacheKey,
          jsonEncode({
            // This is the preceding writer's complete schema: it could not
            // produce tenant_timezone, so absence is a version marker.
            'roles': [_role],
            'tenant_id': _tenant,
            'saved_at': at.toIso8601String(),
            'last_seen_at': at.toIso8601String(),
            'consumed_ms': 0,
          }),
        );

      final first = await _offline(storage, t0).fetch();
      final second = await _offline(
        storage,
        t0.add(const Duration(hours: 1)),
      ).fetch();

      // The missing key must not mint an authenticated tenant identity whose
      // null timezone would become UTC at tenantClockProvider.
      expect(first.roles, isEmpty);
      expect(first.tenantId, isNull);
      expect(first.isAvailable, isFalse);
      expect(second.roles, isEmpty);
      expect(second.tenantId, isNull);
      expect(second.isAvailable, isFalse);
      expect(_blob(storage).containsKey('tenant_timezone'), isFalse);
    });

    test('[F0002] only a successful online fetch mints a new lease', () async {
      final storage = FakeSecureStorage();
      expect((await _online(storage, t0).fetch()).roles, [_role]);
      final frozen = t0.add(const Duration(days: 1));
      var reads = 0;
      while (reads < 2000) {
        reads++;
        if ((await _offline(storage, frozen).fetch()).roles.isEmpty) break;
      }
      expect(reads, lessThan(2000), reason: 'lease must be exhausted first');

      // Reaching the backend re-authorizes the user, so the budget resets.
      expect((await _online(storage, frozen).fetch()).roles, [_role]);
      expect((await _offline(storage, frozen).fetch()).roles, [_role]);
    });

    test('[F0002 regression] every offline read is charged to the lease',
        () async {
      final storage = FakeSecureStorage();
      await _online(storage, t0).fetch();
      expect(_blob(storage)['consumed_ms'], 0);

      final readAt = t0.add(const Duration(hours: 3));
      expect((await _offline(storage, readAt).fetch()).roles, [_role]);

      final after = _blob(storage);
      // Pre-fix nothing was written back, so the read was free and unlimited.
      expect(after['consumed_ms'], const Duration(hours: 3).inMilliseconds);
      expect(after['last_seen_at'], readAt.toIso8601String());
      expect(after['saved_at'], t0.toIso8601String());
    });

    test(
        '[F0002 regression] a lease charge that cannot be persisted denies '
        'the read', () async {
      final storage = _UnwritableStorage()
        ..seed(
          _cacheKey,
          jsonEncode(
            newOfflineIdentityLease(
              roles: const [_role],
              tenantId: _tenant,
              tenantTimezone: 'Africa/Nairobi',
              now: t0,
            ),
          ),
        );

      final identity =
          await _offline(storage, t0.add(const Duration(hours: 1))).fetch();

      // Serving an uncharged read would restore the unbounded lease.
      expect(identity.roles, isEmpty);
      expect(identity.tenantId, isNull);
    });
  });

  group('evaluateOfflineIdentityLease', () {
    Map<String, dynamic> lease({
      required DateTime savedAt,
      DateTime? lastSeenAt,
      int consumedMs = 0,
    }) =>
        <String, dynamic>{
          'roles': [_role],
          'tenant_id': _tenant,
          'tenant_timezone': 'Africa/Nairobi',
          'saved_at': savedAt.toIso8601String(),
          'last_seen_at': (lastSeenAt ?? savedAt).toIso8601String(),
          'consumed_ms': consumedMs,
        };

    test('grants a fresh lease and returns the tagged fixture', () {
      final decision = evaluateOfflineIdentityLease(lease(savedAt: t0), t0);

      expect(decision.isGranted, isTrue);
      expect(decision.roles, [_role]);
      expect(decision.tenantId, _tenant);
      expect(decision.tenantTimezone, 'Africa/Nairobi');
      expect(
        decision.renewal!['consumed_ms'],
        offlineAuthIdentityReadCost.inMilliseconds,
      );
    });

    test('[R121-19][INV-TIME-001] denies a tenant lease with no timezone key',
        () {
      final value = lease(savedAt: t0)..remove('tenant_timezone');

      final decision = evaluateOfflineIdentityLease(value, t0);

      expect(decision.isGranted, isFalse);
      expect(decision.reason, 'no-tenant-timezone');
      expect(decision.roles, isEmpty);
      expect(decision.renewal, isNull);
    });

    test(
        '[INV-SEC-003 preservation] grants a tenantless lease without a '
        'timezone', () {
      final value = lease(savedAt: t0)
        ..['tenant_id'] = null
        ..remove('tenant_timezone');

      final decision = evaluateOfflineIdentityLease(value, t0);

      // Maximally rejecting every missing timezone would lock out legitimate
      // platform identities that have no tenant calendar at all.
      expect(decision.isGranted, isTrue);
      expect(decision.roles, [_role]);
      expect(decision.tenantId, isNull);
      expect(decision.tenantTimezone, isNull);
      expect(decision.renewal!.containsKey('tenant_timezone'), isFalse);
    });

    test('denies a present but empty tenant timezone', () {
      final value = lease(savedAt: t0)..['tenant_timezone'] = '  ';

      final decision = evaluateOfflineIdentityLease(value, t0);

      expect(decision.isGranted, isFalse);
      expect(decision.reason, 'no-tenant-timezone');
    });

    test('denies a blob whose clock reads behind the observed high-water mark',
        () {
      final decision = evaluateOfflineIdentityLease(
        lease(savedAt: t0, lastSeenAt: t0.add(const Duration(days: 3))),
        t0.add(const Duration(days: 2)),
      );

      expect(decision.isGranted, isFalse);
      expect(decision.reason, 'clock-rollback');
      expect(decision.roles, isEmpty);
    });

    test('tolerates sub-skew jitter behind the high-water mark', () {
      final decision = evaluateOfflineIdentityLease(
        lease(savedAt: t0, lastSeenAt: t0.add(const Duration(days: 2))),
        t0.add(const Duration(days: 2) - const Duration(minutes: 2)),
      );

      expect(decision.isGranted, isTrue);
      expect(decision.roles, [_role]);
    });

    test('denies an exhausted budget even with no wall-clock progress', () {
      final decision = evaluateOfflineIdentityLease(
        lease(
          savedAt: t0,
          consumedMs: offlineAuthIdentityMaxAge.inMilliseconds,
        ),
        t0,
      );

      expect(decision.isGranted, isFalse);
      expect(decision.reason, 'exhausted');
    });

    test('denies a future-dated blob beyond the skew tolerance', () {
      final decision = evaluateOfflineIdentityLease(
        lease(savedAt: t0.add(const Duration(hours: 1))),
        t0,
      );

      expect(decision.isGranted, isFalse);
      expect(decision.reason, 'future-dated');
    });

    test('denies malformed and unstamped blobs', () {
      expect(evaluateOfflineIdentityLease('not-a-map', t0).reason, 'malformed');
      expect(
        evaluateOfflineIdentityLease({'roles': 'teacher'}, t0).reason,
        'malformed',
      );
      expect(
        evaluateOfflineIdentityLease(
          {
            'roles': [_role],
          },
          t0,
        ).reason,
        'no-saved-at',
      );
      expect(
        evaluateOfflineIdentityLease(
          {
            'roles': [_role],
            'saved_at': 'not-a-timestamp',
          },
          t0,
        ).reason,
        'no-saved-at',
      );
    });

    test('a corrupt negative counter cannot buy back lease time', () {
      final decision = evaluateOfflineIdentityLease(
        lease(
          savedAt: t0,
          consumedMs: -1 * const Duration(days: 30).inMilliseconds,
        ),
        t0.add(const Duration(days: 8)),
      );

      expect(decision.isGranted, isFalse);
      expect(decision.reason, 'exhausted');
    });
  });
}
