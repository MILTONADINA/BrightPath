import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Session, User;

/// FR-022/023: an explicitly enabled test authority holds access in memory;
/// retired durable token keys are never a transport credential source.
void installTransportSession(FlutterSecureStorage storage, String token) {
  final authority = NativeSessionAuthority(
    storage,
    activation: NativeCustodyActivation.enabledForTesting,
    authClient: () => null,
  );
  authority.adoptSession(
    Session(
      accessToken: token,
      tokenType: 'bearer',
      user: const User(
        id: 'transport-test-user',
        appMetadata: {},
        userMetadata: {},
        aud: 'authenticated',
        createdAt: '2026-01-01T00:00:00Z',
      ),
    ),
  );
  NativeSessionAuthority.installForTesting(storage, authority);
}
