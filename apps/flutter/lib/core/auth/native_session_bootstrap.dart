import 'package:supabase_flutter/supabase_flutter.dart'
    show EmptyLocalStorage, FlutterAuthClientOptions, LocalStorage;

import 'native_custody_activation.dart';
import 'native_key_hardware.dart';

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
/// so even a ceremony that ran could not reach the keystore. D4 / O4: a
/// software-only or unknown Keystore level also gets memory only.
NativeSessionPersistence nativeSessionPersistence(
  NativeCustodyActivation activation, {
  required NativeKeyHardwareLevel keyHardware,
}) =>
    activation.enabled && keyHardware.admitsPersistence
        ? NativeSessionPersistence.secureAdapter
        : NativeSessionPersistence.memoryOnly;

/// The level bootstrap decides with. A disabled build makes no channel call:
/// it is memory-only whatever the key is.
Future<NativeKeyHardwareLevel> bootKeyHardwareLevel(
  NativeCustodyActivation activation,
  Future<NativeKeyHardwareLevel> Function() probe,
) async =>
    activation.enabled ? probe() : NativeKeyHardwareLevel.unknown;

/// The SDK auth options bootstrap passes to `Supabase.initialize`.
FlutterAuthClientOptions nativeAuthClientOptions({
  required NativeCustodyActivation activation,
  required NativeKeyHardwareLevel keyHardware,
  required LocalStorage secureAdapter,
  void Function({required bool value})? reportStore,
}) {
  final store = nativeSessionPersistence(activation, keyHardware: keyHardware);
  // The sign-in admission must know which store the SDK got (see the bridge).
  reportStore?.call(value: store == NativeSessionPersistence.secureAdapter);
  return _authClientOptions(store, secureAdapter);
}

FlutterAuthClientOptions _authClientOptions(
  NativeSessionPersistence store,
  LocalStorage secureAdapter,
) =>
    switch (store) {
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
