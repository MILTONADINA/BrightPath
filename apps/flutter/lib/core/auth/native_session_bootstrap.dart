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
      NativeSessionPersistence.secureAdapter =>
        FlutterAuthClientOptions(localStorage: secureAdapter),
      // No auth-callback deep link may run an ungated ceremony either.
      NativeSessionPersistence.memoryOnly => const FlutterAuthClientOptions(
          localStorage: EmptyLocalStorage(),
          detectSessionInUri: false,
        ),
    };
