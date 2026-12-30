import 'package:brightpath/core/auth/auth_compliance_api.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/features/auth/screens/mfa_required_screen.dart';
import 'package:brightpath/features/auth/screens/password_change_required_screen.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

class _FakeComplianceGateway implements AuthComplianceGateway {
  MfaComplianceStatus status =
      const MfaComplianceStatus(enabled: false, verified: false);
  MfaEnrollment enrollment = const MfaEnrollment(
    secret: 'BASE32SECRET',
    qrCode: 'manual-setup-only',
    backupCodes: ['recovery-one', 'recovery-two'],
  );
  bool verificationResult = true;
  String? changedPassword;
  String? enrollmentUserId;
  String? verificationUserId;
  String? verificationCode;

  @override
  Future<void> changeRequiredPassword(String newPassword) async {
    changedPassword = newPassword;
  }

  @override
  Future<MfaEnrollment> beginMfaEnrollment(String userId) async {
    enrollmentUserId = userId;
    return enrollment;
  }

  @override
  Future<MfaComplianceStatus> loadMfaStatus() async => status;

  @override
  Future<bool> verifyMfa(String userId, String code) async {
    verificationUserId = userId;
    verificationCode = code;
    return verificationResult;
  }
}

class _ComplianceAuth extends AuthNotifier {
  _ComplianceAuth(this.initialStatus);

  final AuthStatus initialStatus;
  int refreshes = 0;

  @override
  AuthState build() => AuthState(
        status: initialStatus,
        user: const User(
          id: 'user-1',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-08-10T00:00:00Z',
        ),
      );

  @override
  Future<void> refreshIdentityAfterCompliance() async {
    refreshes++;
    state = state.copyWith(status: AuthStatus.authenticated);
  }
}

Widget _app({
  required Widget screen,
  required _FakeComplianceGateway gateway,
  required _ComplianceAuth auth,
}) {
  return ProviderScope(
    overrides: [
      authComplianceGatewayProvider.overrideWithValue(gateway),
      authProvider.overrideWith(() => auth),
    ],
    child: MaterialApp(home: screen),
  );
}

void main() {
  test('password validator mirrors the backend policy', () {
    expect(validateCompliancePassword('short'), isNotNull);
    expect(validateCompliancePassword('lowercaseonly1!'), isNotNull);
    expect(validateCompliancePassword('StrongEnough1!'), isNull);
  });

  testWidgets(
      'forced-password screen rotates password then rehydrates identity',
      (tester) async {
    final gateway = _FakeComplianceGateway();
    final auth = _ComplianceAuth(AuthStatus.passwordChangeRequired);
    await tester.pumpWidget(
      _app(
        screen: const PasswordChangeRequiredScreen(),
        gateway: gateway,
        auth: auth,
      ),
    );

    await tester.enterText(
      find.byKey(const ValueKey('required-password')),
      'StrongEnough1!',
    );
    await tester.enterText(
      find.byKey(const ValueKey('required-password-confirmation')),
      'StrongEnough1!',
    );
    await tester.tap(find.text('Change password'));
    await tester.pumpAndSettle();

    expect(gateway.changedPassword, 'StrongEnough1!');
    expect(auth.refreshes, 1);
  });

  testWidgets('mismatched password never calls the compliance API',
      (tester) async {
    final gateway = _FakeComplianceGateway();
    final auth = _ComplianceAuth(AuthStatus.passwordChangeRequired);
    await tester.pumpWidget(
      _app(
        screen: const PasswordChangeRequiredScreen(),
        gateway: gateway,
        auth: auth,
      ),
    );

    await tester.enterText(
      find.byKey(const ValueKey('required-password')),
      'StrongEnough1!',
    );
    await tester.enterText(
      find.byKey(const ValueKey('required-password-confirmation')),
      'DifferentPass1!',
    );
    await tester.tap(find.text('Change password'));
    await tester.pump();

    expect(find.text('Passwords do not match'), findsOneWidget);
    expect(gateway.changedPassword, isNull);
    expect(auth.refreshes, 0);
  });

  testWidgets('MFA screen enrolls, retains recovery codes, and verifies',
      (tester) async {
    final gateway = _FakeComplianceGateway();
    final auth = _ComplianceAuth(AuthStatus.mfaRequired);
    await tester.pumpWidget(
      _app(
        screen: const MfaRequiredScreen(),
        gateway: gateway,
        auth: auth,
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const ValueKey('begin-mfa-enrollment')));
    await tester.pumpAndSettle();
    expect(gateway.enrollment.backupCodes, isNotEmpty);
    expect(find.text('BASE32SECRET'), findsOneWidget);
    expect(find.text('recovery-one\nrecovery-two'), findsOneWidget);

    await tester.enterText(
      find.byKey(const ValueKey('mfa-code')),
      '123456',
    );
    final verify = find.byKey(const ValueKey('verify-mfa'));
    await tester.ensureVisible(verify);
    await tester.pump();
    await tester.tap(verify);
    await tester.pumpAndSettle();

    expect(gateway.enrollmentUserId, 'user-1');
    expect(gateway.verificationUserId, 'user-1');
    expect(gateway.verificationCode, '123456');
    expect(auth.refreshes, 1);
  });

  testWidgets('invalid MFA code does not unblock the authenticated session',
      (tester) async {
    final gateway = _FakeComplianceGateway()
      ..status = const MfaComplianceStatus(enabled: true, verified: true)
      ..verificationResult = false;
    final auth = _ComplianceAuth(AuthStatus.mfaRequired);
    await tester.pumpWidget(
      _app(
        screen: const MfaRequiredScreen(),
        gateway: gateway,
        auth: auth,
      ),
    );
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const ValueKey('mfa-code')), '000000');
    await tester.tap(find.byKey(const ValueKey('verify-mfa')));
    await tester.pumpAndSettle();

    expect(find.text('That code was not accepted.'), findsOneWidget);
    expect(auth.refreshes, 0);
  });
}
