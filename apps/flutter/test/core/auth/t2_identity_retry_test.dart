// F-3 (ADR-012 5, INV-SEC-025): the identity-unavailable Retry calls
// `refreshIdentityAfterCompliance` from a bare button callback. An
// indeterminate refresh must stay a retryable outcome there, not throw.
import 'package:brightpath/core/api/native_session_refresh.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' hide AuthState;

import '../../helpers/fake_secure_storage.dart';

const _custodyKey = 'sb-testref-auth-token';

class _UnavailableRefresh extends NativeSessionRefresh {
  _UnavailableRefresh(FlutterSecureStorage storage)
      : super(
          storage,
          persistSessionKey: _custodyKey,
          authClient: () => null,
        );

  int calls = 0;

  @override
  Future<String?> refresh() async {
    calls++;
    throw const SessionRefreshUnavailable();
  }
}

class _Retrying extends AuthNotifier {
  _Retrying(this.storage);

  final FlutterSecureStorage storage;

  static const user = User(
    id: 'user-26',
    appMetadata: {},
    userMetadata: {},
    aud: 'authenticated',
    createdAt: '2026-01-01T00:00:00Z',
  );

  @override
  FlutterSecureStorage get secureStorage => storage;

  @override
  AuthState build() => const AuthState(
        status: AuthStatus.identityUnavailable,
        user: user,
      );
}

void main() {
  test('Retry while offline keeps the retryable identity-unavailable state',
      () async {
    final storage = FakeSecureStorage();
    final refresher = _UnavailableRefresh(storage);
    NativeSessionAuthority.installForTesting(
      storage,
      NativeSessionAuthority(
        storage,
        persistSessionKey: _custodyKey,
        activation: NativeCustodyActivation.enabledForTesting,
        authClient: () => null,
        refresher: refresher,
      ),
    );
    final container = ProviderContainer(
      overrides: [authProvider.overrideWith(() => _Retrying(storage))],
    );
    addTearDown(container.dispose);
    container.read(authProvider);

    // The button callback awaits this with no try/catch of its own.
    await expectLater(
      container.read(authProvider.notifier).refreshIdentityAfterCompliance(),
      completes,
    );

    expect(refresher.calls, 1);
    final state = container.read(authProvider);
    expect(state.status, AuthStatus.identityUnavailable);
    expect(state.user?.id, 'user-26');
  });
}
