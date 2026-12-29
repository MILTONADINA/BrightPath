// Feature 57 FR-025: the saved-work states are localisation keys, carried by
// every shipped ARB locale, not English constants in code.

import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

const _keys = [
  'offlineWorkUnavailableTitle',
  'offlineWorkUnavailableBody',
  'offlineStatusUnavailable',
  'offlineStatusChecking',
  'offlineOtherWorkBody',
  'offlineOtherWorkOpen',
  'offlineWorkWaitingCount',
  'offlineWorkDecisionCount',
  'offlineWorkUnknownCount',
  'offlineWorkLockedCount',
  'offlineWorkStateWaiting',
  'offlineWorkStateDecision',
  'offlineWorkStateUnknown',
  'offlineWorkStateLocked',
];

void main() {
  test('every saved-work string is a key in all seven locales', () {
    for (final locale in ['en', 'am', 'ar', 'fr', 'ha', 'sw', 'yo']) {
      final arb = jsonDecode(
        File('lib/l10n/app_$locale.arb').readAsStringSync(),
      ) as Map<String, Object?>;
      expect(
        _keys.where((key) => arb[key] is! String),
        isEmpty,
        reason: 'app_$locale.arb',
      );
    }
  });
}
