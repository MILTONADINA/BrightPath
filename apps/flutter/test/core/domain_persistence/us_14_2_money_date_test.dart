// US-14.2 (feature 14): FR-004 exact money and FR-005 civil dates.
// Scenarios BP-BLUEPRINT-0032-AC-001 and BP-BLUEPRINT-0033-AC-001.

import 'dart:convert';

import 'package:brightpath/core/domain_persistence/civil_date.dart';
import 'package:brightpath/core/domain_persistence/exact_money.dart';
import 'package:brightpath/core/domain_persistence/school_calendar_version.dart';
import 'package:brightpath/core/time/tenant_clock.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('BP-BLUEPRINT-0032-AC-001 exact money', () {
    test('Decimal JSON strings round-trip byte-identically', () {
      for (final amount in [
        '0',
        '0.01',
        '0.1',
        '1234567.89',
        '-0.01',
        '99999999999999999999.99',
        '0.000001',
        '1.10',
      ]) {
        final wire = jsonEncode({'amount': amount, 'currency': 'KES'});
        final money = ExactMoney.fromJson(
          jsonDecode(wire) as Map<String, Object?>,
        );
        expect(money.amount, amount);
        expect(jsonEncode(money.toJson()), wire);
      }
    });

    test(
      'a JSON number amount is refused (it already went through double)',
      () {
        expect(
          () => ExactMoney.parse(amount: 0.1, currency: 'KES'),
          throwsFormatException,
        );
        expect(
          () => ExactMoney.parse(amount: 10, currency: 'KES'),
          throwsFormatException,
        );
        expect(
          () => ExactMoney.parse(amount: '1e3', currency: 'KES'),
          throwsFormatException,
        );
        expect(
          () => ExactMoney.parse(amount: '01.00', currency: 'KES'),
          throwsFormatException,
        );
        expect(
          () => ExactMoney.parse(amount: '1.00', currency: 'kes'),
          throwsFormatException,
        );
      },
    );

    test('fractional boundary sums are exact (0.1 + 0.2 == 0.3)', () {
      final a = ExactMoney.parse(amount: '0.1', currency: 'NGN');
      final b = ExactMoney.parse(amount: '0.2', currency: 'NGN');
      expect((a + b).amount, '0.3');
      final c = ExactMoney.parse(amount: '0.005', currency: 'NGN');
      final d = ExactMoney.parse(amount: '0.995', currency: 'NGN');
      expect((c + d).amount, '1.000');
      final big = ExactMoney.parse(
        amount: '9007199254740993.01',
        currency: 'NGN',
      );
      expect((big + a).amount, '9007199254740993.11');
      expect((a - b).amount, '-0.1');
    });

    test('combining different currencies is rejected', () {
      final kes = ExactMoney.parse(amount: '100.00', currency: 'KES');
      final ugx = ExactMoney.parse(amount: '100', currency: 'UGX');
      expect(() => kes + ugx, throwsA(isA<CurrencyMixRejected>()));
      expect(
        () => sumExactMoney([kes, kes, ugx]),
        throwsA(
          predicate(
            (e) =>
                e is CurrencyMixRejected && e.code == 'CURRENCY_MIX_REJECTED',
          ),
        ),
      );
      expect(() => kes.compareTo(ugx), throwsA(isA<CurrencyMixRejected>()));
    });

    test('a country default never reinterprets the stored currency', () {
      final stored = ExactMoney.parse(amount: '50.00', currency: 'GHS');
      expect(stored.displayCurrency('NGN'), 'GHS');
      expect(stored.toJson()['currency'], 'GHS');
    });

    test('scale-2 units reuse the payments parser without a double', () {
      expect(
        ExactMoney.parse(amount: '12.34', currency: 'KES').toScale2Units(),
        1234,
      );
      expect(
        ExactMoney.parse(amount: '0.1', currency: 'KES').unitsAt(2),
        BigInt.from(10),
      );
      expect(
        () => ExactMoney.parse(amount: '0.001', currency: 'KES').unitsAt(2),
        throwsFormatException,
      );
    });
  });

  group('BP-BLUEPRINT-0033-AC-001 civil dates across offsets and DST', () {
    // A device clock in a given zone is simulated with TenantClock, which is
    // what any device-local conversion would produce.
    final deviceMinus11 = TenantClock('Pacific/Pago_Pago'); // UTC-11
    final devicePlus14 = TenantClock('Pacific/Kiritimati'); // UTC+14
    final school = TenantClock('Africa/Nairobi'); // UTC+3, no DST

    test(
      'a stored attendance and due date read the same at UTC-11 and UTC+14',
      () {
        for (final stored in ['2026-03-10', '2026-12-31', '2028-02-29']) {
          expect(readCivilDate(stored, deviceOffsetMinutes: -11 * 60), stored);
          expect(readCivilDate(stored, deviceOffsetMinutes: 14 * 60), stored);
          expect(CivilDate.parse(stored).toJson(), stored);
        }
        expect(() => CivilDate.parse('2026-02-30'), throwsFormatException);
        expect(
          () => CivilDate.parse('2026-03-10T00:00:00Z'),
          throwsFormatException,
        );
      },
    );

    test('the school civil day of an instant ignores the device zone', () {
      final instant = DateTime.utc(2026, 3, 10, 10, 30);
      // The two devices disagree about "today" ...
      expect(deviceMinus11.localize(instant).day, 9);
      expect(devicePlus14.localize(instant).day, 11);
      // ... but the school day is the school's, on both.
      expect(schoolCivilDayOf(instant, school).iso, '2026-03-10');
    });

    test(
      'across a school DST transition the civil day follows school time',
      () {
        // Africa/Cairo moves from UTC+2 to UTC+3 at the end of April 2026.
        final cairo = TenantClock('Africa/Cairo');
        final beforeDst = DateTime.utc(2026, 4, 23, 12);
        final afterDst = DateTime.utc(2026, 4, 30, 21, 30); // 00:30 local (+3)
        expect(schoolCivilDayOf(beforeDst, cairo).iso, '2026-04-23');
        expect(schoolCivilDayOf(afterDst, cairo).iso, '2026-05-01');
        // Civil-day arithmetic never shifts across the transition.
        expect(CivilDate.parse('2026-04-23').addDays(7).iso, '2026-04-30');
      },
    );

    test('instants retain their offsets', () {
      final plus3 = OffsetInstant.parse('2026-03-10T13:30:00+03:00');
      final minus11 = OffsetInstant.parse('2026-03-09T23:30:00-11:00');
      expect(plus3.toJson(), '2026-03-10T13:30:00+03:00');
      expect(plus3.offset, '+03:00');
      expect(minus11.offset, '-11:00');
      expect(OffsetInstant.parse('2026-03-10T10:30:00Z').offset, 'Z');
      expect(plus3.utc, DateTime.utc(2026, 3, 10, 10, 30));
      expect(
        () => OffsetInstant.parse('2026-03-10T13:30:00'),
        throwsFormatException,
      );
    });

    test('a historical day keeps its effective school calendar version', () {
      final versions = [
        SchoolCalendarVersion(
          version: 1,
          effectiveFrom: CivilDate.parse('2026-01-05'),
        ),
        SchoolCalendarVersion(
          version: 2,
          effectiveFrom: CivilDate.parse('2026-05-04'),
        ),
      ];
      expect(
        calendarVersionFor(versions, CivilDate.parse('2026-03-10'))?.version,
        1,
      );
      expect(
        calendarVersionFor(versions, CivilDate.parse('2026-05-04'))?.version,
        2,
      );
      expect(
        calendarVersionFor(versions, CivilDate.parse('2025-12-31')),
        isNull,
      );
    });
  });
}
