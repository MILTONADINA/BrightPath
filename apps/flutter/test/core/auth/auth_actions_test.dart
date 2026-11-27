import 'package:brightpath/core/auth/auth_actions.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('primary-auth adapter preserves successful completion', () async {
    var called = false;

    await runOpaquePrimaryAuthentication(() async {
      called = true;
    });

    expect(called, isTrue);
  });

  test('primary-auth adapter replaces every provider failure identically',
      () async {
    for (final providerDetail in <String>[
      'User not found',
      'Account disabled',
      'invalid login credentials',
      'provider diagnostic 4817',
    ]) {
      Object? observed;
      try {
        await runOpaquePrimaryAuthentication(
          () async => throw StateError(providerDetail),
        );
      } catch (error) {
        observed = error;
      }

      expect(observed, isA<PrimaryAuthenticationFailure>());
      expect(observed.toString(), primaryAuthenticationFailureMessage);
      expect(observed.toString(), isNot(contains(providerDetail)));
    }
  });
}
