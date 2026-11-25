import 'package:supabase_flutter/supabase_flutter.dart'
    show EmptyLocalStorage, FlutterAuthClientOptions, LocalStorage;

import 'native_custody_activation.dart';

/// Where the provider SDK may keep a session (ADR-012 4.5, F4).
enum NativeSessionPersistence {
  /// The authority's gated platform-backed secure adapter.
  secureAdapter,

  /// SDK memory only: nothing reaches the Keychain/Keystore.
  memoryOnly,
}

/// Pure decision, testable for a release configuration under `flutter test`
/// (which always runs a debug build). With no approved profile and no
/// debug-only opt-in the switch is off, and the SDK gets no persistent store,
/// so even a ceremony that ran could not reach the keystore.
NativeSessionPersistence nativeSessionPersistence(
  NativeCustodyActivation activation,
) =>
    activation.enabled
        ? NativeSessionPersistence.secureAdapter
        : NativeSessionPersistence.memoryOnly;

/// The SDK auth options bootstrap passes to `Supabase.initialize`.
FlutterAuthClientOptions nativeAuthClientOptions({
  required NativeCustodyActivation activation,
  required LocalStorage secureAdapter,
}) =>
    switch (nativeSessionPersistence(activation)) {
      NativeSessionPersistence.secureAdapter => FlutterAuthClientOptions(
          autoRefreshToken: false,
          localStorage: CeremonyOnlyLocalStorage(secureAdapter),
        ),
      // No auth-callback deep link may run an ungated ceremony either.
      NativeSessionPersistence.memoryOnly => const FlutterAuthClientOptions(
          localStorage: EmptyLocalStorage(),
          autoRefreshToken: false,
          detectSessionInUri: false,
        ),
    };

/// ADR-012 4.3: the SDK may persist a ceremony, but never restore custody.
class CeremonyOnlyLocalStorage extends LocalStorage {
  CeremonyOnlyLocalStorage(this._delegate);

  final LocalStorage _delegate;

  @override
  Future<void> initialize() => _delegate.initialize();
  @override
  Future<bool> hasAccessToken() async => false;
  @override
  Future<String?> accessToken() async => null;
  @override
  Future<void> persistSession(String persistSessionString) =>
      _delegate.persistSession(persistSessionString);
  @override
  Future<void> removePersistedSession() => _delegate.removePersistedSession();
}
