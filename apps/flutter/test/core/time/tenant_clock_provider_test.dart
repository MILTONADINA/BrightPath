// test/core/time/tenant_clock_provider_test.dart
//
// The wiring test for `tenantClockProvider`.
//
// School-day values (`@db.Date` columns: attendance day, clinic visit_date,
// timetable weekday) must come from the TENANT's IANA zone, never from the
// device zone — a teacher travelling, or a phone set to another country, would
// otherwise load and overwrite the adjacent school day. That guarantee lives in
// exactly one place: this provider reading `tenantTimezone` off the
// authenticated identity. These tests pin that contract so a future refactor
// cannot quietly drop back to `DateTime.now()`.

import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/offline_identity_lease.dart';
import 'package:brightpath/core/time/tenant_clock_provider.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

/// An identity whose tenant timezone can be re-published mid-test, the way
/// hydration does when `/organization/config` resolves.
class _MutableAuth extends AuthNotifier {
  _MutableAuth(
    this._timezone, {
    this.tenantId = 'tenant-1',
    this.status = AuthStatus.authenticated,
    this.user,
  });

  final String? _timezone;
  final String? tenantId;
  final AuthStatus status;
  final User? user;

  @override
  AuthState build() => AuthState(
        status: status,
        user: user,
        roles: const ['teacher'],
        tenantId: tenantId,
        tenantTimezone: _timezone,
      );

  void publishTimezone(String? timezone) {
    state = AuthState(
      status: AuthStatus.authenticated,
      user: user,
      roles: const ['teacher'],
      tenantId: tenantId ?? 'tenant-1',
      tenantTimezone: timezone,
    );
  }
}

const _sessionUser = User(
  id: 'user-1',
  appMetadata: {},
  userMetadata: {},
  aud: 'authenticated',
  createdAt: '2026-08-21T00:00:00Z',
);

ProviderContainer _containerFor(_MutableAuth auth) {
  final container = ProviderContainer(
    overrides: [authProvider.overrideWith(() => auth)],
  );
  addTearDown(container.dispose);
  return container;
}

/// A fixed instant; every expectation below is an offset from it, so the
/// assertions are independent of the machine running the suite.
final _instant = DateTime.utc(2026, 3, 4, 22, 30);

void main() {
  group('tenantClockProvider', () {
    test('localizes into the tenant timezone from the signed-in identity', () {
      final container = _containerFor(_MutableAuth('Africa/Nairobi'));

      final localized = container.read(tenantClockProvider).localize(_instant);

      // 22:30Z is 01:30 the NEXT day in Nairobi (UTC+3).
      expect(localized.hour, 1);
      expect(localized.day, 5);
    });

    test(
        'a different tenant zone yields a different school day for the '
        'same instant', () {
      final nairobi = _containerFor(_MutableAuth('Africa/Nairobi'))
          .read(tenantClockProvider)
          .localize(_instant);
      final lagos = _containerFor(_MutableAuth('Africa/Lagos'))
          .read(tenantClockProvider)
          .localize(_instant);

      // Lagos (UTC+1) is still on the 4th at 23:30 while Nairobi has rolled
      // over — the exact boundary an attendance day must not get wrong.
      expect(lagos.day, 4);
      expect(nairobi.day, 5);
    });

    test('[INV-SEC-003 preservation] unauthenticated bootstrap uses UTC', () {
      final container = _containerFor(
        _MutableAuth(
          null,
          tenantId: null,
          status: AuthStatus.unauthenticated,
        ),
      );

      final localized = container.read(tenantClockProvider).localize(_instant);

      expect(localized.hour, 22);
      expect(localized.day, 4);
    });

    test(
        '[INV-SEC-003 preservation] a tenantless authenticated identity uses '
        'the bootstrap clock', () {
      final container = _containerFor(
        _MutableAuth(
          null,
          tenantId: null,
          user: _sessionUser,
        ),
      );

      final localized = container.read(tenantClockProvider).localize(_instant);

      expect(localized.hour, 22);
      expect(localized.day, 4);
    });

    test(
        '[R121-19][INV-TIME-001] a missing-zone tenant lease cannot produce '
        'a UTC clock', () {
      final savedAt = DateTime.utc(2026, 8, 21, 8);
      final decision = evaluateOfflineIdentityLease(
        <String, dynamic>{
          'roles': <String>['teacher'],
          'tenant_id': 'tenant-legacy',
          'saved_at': savedAt.toIso8601String(),
          'last_seen_at': savedAt.toIso8601String(),
          'consumed_ms': 0,
        },
        savedAt.add(const Duration(hours: 1)),
      );

      Object? restoredClock;
      if (decision.isGranted) {
        restoredClock = _containerFor(
          _MutableAuth(
            decision.tenantTimezone,
            tenantId: decision.tenantId,
          ),
        ).read(tenantClockProvider);
      }

      // The identity boundary must refuse the blob before the provider's UTC
      // bootstrap fallback can become school-day authority.
      expect(decision.isGranted, isFalse);
      expect(decision.reason, 'no-tenant-timezone');
      expect(restoredClock, isNull);
    });

    test('[INV-SEC-003 preservation] live-session hydration keeps UTC usable',
        () {
      final container = _containerFor(
        _MutableAuth(
          null,
          tenantId: null,
          status: AuthStatus.unknown,
          user: _sessionUser,
        ),
      );

      final localized = container.read(tenantClockProvider).localize(_instant);

      expect(localized.hour, 22);
      expect(localized.day, 4);
    });

    test('re-resolves when hydration publishes the tenant timezone', () {
      final auth = _MutableAuth(
        null,
        tenantId: null,
        status: AuthStatus.unknown,
      );
      final container = _containerFor(auth);

      expect(container.read(tenantClockProvider).localize(_instant).day, 4);

      auth.publishTimezone('Pacific/Kiritimati'); // UTC+14

      // The provider WATCHES the identity, so the clock is rebuilt: 22:30Z is
      // 12:30 on the 5th in Kiritimati.
      final rehydrated = container.read(tenantClockProvider).localize(_instant);
      expect(rehydrated.day, 5);
      expect(rehydrated.hour, 12);
    });

    test('an unusable tenant zone fails closed instead of guessing', () {
      final container = _containerFor(_MutableAuth('Mars/Olympus_Mons'));

      // Riverpod re-wraps a build failure, so assert on the cause rather than
      // the wrapper: the clock must refuse an unknown IANA name instead of
      // silently substituting UTC or the device zone.
      Object? thrown;
      try {
        container.read(tenantClockProvider);
      } catch (error) {
        thrown = error;
      }
      expect(thrown, isNotNull);
      expect(thrown.toString(), contains('FormatException'));
      expect(
        thrown.toString(),
        contains('Invalid tenant timezone: Mars/Olympus_Mons'),
      );
    });
  });
}
