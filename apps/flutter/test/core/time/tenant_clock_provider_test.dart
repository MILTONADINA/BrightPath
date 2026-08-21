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
import 'package:brightpath/core/time/tenant_clock_provider.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

/// An identity whose tenant timezone can be re-published mid-test, the way
/// hydration does when `/organization/config` resolves.
class _MutableAuth extends AuthNotifier {
  _MutableAuth(this._timezone);

  final String? _timezone;

  @override
  AuthState build() => AuthState(
        status: AuthStatus.authenticated,
        roles: const ['teacher'],
        tenantId: 'tenant-1',
        tenantTimezone: _timezone,
      );

  void publishTimezone(String? timezone) {
    state = AuthState(
      status: AuthStatus.authenticated,
      roles: const ['teacher'],
      tenantId: 'tenant-1',
      tenantTimezone: timezone,
    );
  }
}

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

    test('falls back to UTC only when no tenant zone is known', () {
      final container = _containerFor(_MutableAuth(null));

      final localized = container.read(tenantClockProvider).localize(_instant);

      expect(localized.hour, 22);
      expect(localized.day, 4);
    });

    test('re-resolves when hydration publishes the tenant timezone', () {
      final auth = _MutableAuth(null);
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
