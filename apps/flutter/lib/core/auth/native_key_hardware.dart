import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// ADR-012 section 3 (Android) and owner decision O4: the security level of
/// the Android Keystore key that protects the secure-storage entry.
///
/// The first five values are the closed channel vocabulary of the Android
/// probe (`KeyHardwareProbe.kt`). [notApplicable] never crosses the channel:
/// Dart answers it for iOS without a channel call, because the ADR places the
/// `KeyInfo` probe and the software-only rule in its Android bullet only; iOS
/// custody is the Keychain accessibility class of the same section.
enum NativeKeyHardwareLevel {
  strongbox,
  trustedEnvironment,

  /// API < 31: `KeyInfo.isInsideSecureHardware()` is true but cannot tell
  /// StrongBox from TEE.
  secureHardwareUnspecified,
  software,

  /// Any probe error, a missing key, an unexpected channel value, or a
  /// platform the probe does not cover.
  unknown,

  /// iOS: no Android Keystore probe applies.
  notApplicable;

  /// O4: a refresh token may be persisted only on a hardware-backed key (or
  /// on iOS, where the Android rule does not apply). Software and unknown
  /// fail closed: block the native profile, route the user to the portal/PWA.
  bool get admitsPersistence => switch (this) {
        strongbox ||
        trustedEnvironment ||
        secureHardwareUnspecified ||
        notApplicable =>
          true,
        software || unknown => false,
      };

  /// The probe's wire value, as printed by the D4 device phase.
  String get wire => switch (this) {
        strongbox => 'strongbox',
        trustedEnvironment => 'trusted_environment',
        secureHardwareUnspecified => 'secure_hardware_unspecified',
        software => 'software',
        unknown => 'unknown',
        notApplicable => 'not_applicable',
      };
}

/// Parse a channel reply. Only the five Android values are accepted; anything
/// else (including 'not_applicable', a null or a non-string) is [unknown].
NativeKeyHardwareLevel keyHardwareLevelFromWire(Object? value) =>
    switch (value) {
      'strongbox' => NativeKeyHardwareLevel.strongbox,
      'trusted_environment' => NativeKeyHardwareLevel.trustedEnvironment,
      'secure_hardware_unspecified' =>
        NativeKeyHardwareLevel.secureHardwareUnspecified,
      'software' => NativeKeyHardwareLevel.software,
      _ => NativeKeyHardwareLevel.unknown,
    };

/// Source of the key's security level.
abstract interface class NativeKeyHardwareProbe {
  Future<NativeKeyHardwareLevel> level();
}

/// The platform-channel probe registered by `MainActivity`.
///
/// Caching rule: a definitive answer (anything but [unknown]) is kept in this
/// object's memory for the life of the process and nowhere else. Nothing is
/// written to storage, preferences or files, so no earlier install, earlier
/// process or other device can supply a cached level; every new process asks
/// the Keystore again. [unknown] is never cached, so a transient error is
/// retried and never becomes an admission.
class PlatformKeyHardwareProbe implements NativeKeyHardwareProbe {
  PlatformKeyHardwareProbe({
    MethodChannel channel = keyHardwareChannel,
    TargetPlatform? platform,
  })  : _channel = channel,
        _platform = platform;

  static const keyHardwareChannel = MethodChannel(
    'school.brightpath/key_hardware',
  );
  static const method = 'securityLevel';

  final MethodChannel _channel;
  final TargetPlatform? _platform;
  NativeKeyHardwareLevel? _definitive;

  @override
  Future<NativeKeyHardwareLevel> level() async {
    final platform = _platform ?? defaultTargetPlatform;
    if (kIsWeb) return NativeKeyHardwareLevel.unknown;
    if (platform == TargetPlatform.iOS) {
      return NativeKeyHardwareLevel.notApplicable;
    }
    if (platform != TargetPlatform.android) {
      return NativeKeyHardwareLevel.unknown;
    }
    final cached = _definitive;
    if (cached != null) return cached;
    try {
      final level = keyHardwareLevelFromWire(
        await _channel.invokeMethod<Object?>(method),
      );
      if (level != NativeKeyHardwareLevel.unknown) _definitive = level;
      return level;
    } catch (_) {
      return NativeKeyHardwareLevel.unknown;
    }
  }
}

/// A fixed answer, for the authority's test factory and device phases that do
/// not exercise the probe itself. `forStorage`/`instance` never use it: they
/// take [PlatformKeyHardwareProbe].
class FixedKeyHardwareProbe implements NativeKeyHardwareProbe {
  const FixedKeyHardwareProbe(this.answer);

  /// The stand-in for test authorities: a TEE-backed key.
  static const hardwareBacked = FixedKeyHardwareProbe(
    NativeKeyHardwareLevel.trustedEnvironment,
  );

  final NativeKeyHardwareLevel answer;

  @override
  Future<NativeKeyHardwareLevel> level() async => answer;
}
