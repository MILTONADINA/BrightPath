// Feature 80 FR-018 (BP-NATIVE-TRANSPORT-TRUST-001), widget-level portion:
// every biometric unavailable / fail / cancel / lockout / factor-change
// branch offers password sign-in, biometric unlock stays disabled by
// default, and root/jailbreak false positives and negatives never decide
// access. The Android/iOS target-artifact matrix is a device-case suite.
import 'package:brightpath/core/security/transport_trust.dart';
import 'package:brightpath/features/security_trust/biometric_outcome_view.dart';
import 'package:brightpath/features/security_trust/biometric_unlock_policy.dart';
import 'package:brightpath/features/security_trust/device_integrity_notice_card.dart';
import 'package:brightpath/features/security_trust/security_trust_copy.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

Widget _host(Widget child) => MaterialApp(
  theme: ThemeData(useMaterial3: true),
  home: Scaffold(body: Center(child: child)),
);

const _failureBranches = [
  BiometricResult.unavailable,
  BiometricResult.failed,
  BiometricResult.cancelled,
  BiometricResult.lockedOut,
  BiometricResult.factorChanged,
];

void main() {
  group('biometric unlock is deny-by-default', () {
    test('the only policy value is disabled and it allows no prompt', () {
      expect(BiometricUnlockPolicy.values, [BiometricUnlockPolicy.disabled]);
      expect(activeBiometricUnlockPolicy.allowsBiometricPrompt, isFalse);
    });

    test('every raw result, including success, unlocks nothing', () {
      for (final raw in BiometricResult.values) {
        expect(presentableBiometricResult(raw), BiometricResult.unavailable);
        final d = decideBiometricUnderPolicy(raw);
        expect(d.unlocksLocalSession, isFalse, reason: '$raw');
        expect(d.offerPassword, isTrue, reason: '$raw');
        expect(d.grantsServerAuthority, isFalse, reason: '$raw');
      }
    });

    testWidgets('a spoofed success renders the unavailable branch', (
      tester,
    ) async {
      await tester.pumpWidget(
        _host(
          BiometricOutcomeView(
            result: BiometricResult.success,
            onPasswordSignIn: () {},
          ),
        ),
      );
      expect(find.text(SecurityTrustCopy.biometricUnavailable), findsOneWidget);
      expect(find.text(SecurityTrustCopy.signInWithPassword), findsOneWidget);
    });
  });

  group('every failure branch offers password sign-in', () {
    for (final branch in _failureBranches) {
      testWidgets('$branch', (tester) async {
        final semantics = tester.ensureSemantics();
        var passwordTaps = 0;
        await tester.pumpWidget(
          _host(
            BiometricBranchPanel(
              branch: branch,
              onPasswordSignIn: () => passwordTaps++,
            ),
          ),
        );
        final copy = SecurityTrustCopy.biometric(branch);
        expect(copy, isNotNull);
        expect(find.text(copy!), findsOneWidget);
        expect(
          find.byKey(Key('biometric-outcome-${branch.name}')),
          findsOneWidget,
        );
        final button = find.byKey(const Key('biometric-password-sign-in'));
        expect(tester.getSize(button).height, greaterThanOrEqualTo(48));
        await tester.tap(button);
        expect(passwordTaps, 1);
        expect(
          find.bySemanticsLabel(RegExp(RegExp.escape(SecurityTrustCopy.biometricIconLabel))),
          findsOneWidget,
        );
        semantics.dispose();
      });
    }

    test('each failure branch has distinct plain-language copy', () {
      final copies = _failureBranches.map(SecurityTrustCopy.biometric).toSet();
      expect(copies.length, _failureBranches.length);
      expect(SecurityTrustCopy.biometric(BiometricResult.success), isNull);
    });
  });

  group('device-integrity signal never decides access', () {
    testWidgets('a suspected compromise shows an advisory notice only', (
      tester,
    ) async {
      const notice = DeviceIntegrityNotice(
        DeviceIntegritySignal.compromisedSuspected,
      );
      var dismissed = false;
      await tester.pumpWidget(
        _host(
          DeviceIntegrityNoticeCard(
            notice: notice,
            onDismiss: () => dismissed = true,
          ),
        ),
      );
      expect(find.text(SecurityTrustCopy.deviceIntegrityTitle), findsOneWidget);
      expect(find.text(SecurityTrustCopy.deviceIntegrityBody), findsOneWidget);
      expect(notice.grantsAccess || notice.deniesAccess, isFalse);
      expect(notice.grantsTelemetryPermission, isFalse);
      final dismiss = find.byKey(const Key('device-integrity-dismiss'));
      expect(tester.getSize(dismiss).height, greaterThanOrEqualTo(48));
      await tester.tap(dismiss);
      expect(dismissed, isTrue);
    });

    test('notice copy never claims to grant or deny access', () {
      final body = SecurityTrustCopy.deviceIntegrityBody.toLowerCase();
      for (final claim in [
        'access denied',
        'blocked',
        'access granted',
        'verified secure',
        'not allowed',
      ]) {
        expect(body.contains(claim), isFalse, reason: claim);
      }
    });

    for (final signal in [
      DeviceIntegritySignal.clean,
      DeviceIntegritySignal.notChecked,
    ]) {
      testWidgets('$signal (possible false negative) claims nothing', (
        tester,
      ) async {
        await tester.pumpWidget(
          _host(
            DeviceIntegrityNoticeCard(notice: DeviceIntegrityNotice(signal)),
          ),
        );
        expect(find.byType(Card), findsNothing);
        expect(find.textContaining('secure'), findsNothing);
      });
    }
  });
}
