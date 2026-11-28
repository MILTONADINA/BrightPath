// ADR-012 section 3 (Android), device tier D4 and owner decision O4: the
// Keystore key-hardware probe and the fail-closed persistence rule, CI tier.
//
// Real code under test: PlatformKeyHardwareProbe over a mocked method channel
// (the Kotlin side is proved only by the D4 device phase), the authority's
// NativeSessionSdkBridge, gatedPrimaryAuthentication and the bootstrap
// decision. Faked only: the platform channel reply and secure storage.
import 'dart:io';
import 'dart:convert';

import 'package:supabase_flutter/supabase_flutter.dart' show EmptyLocalStorage;
import 'package:brightpath/core/auth/auth_actions.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_key_hardware.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/native_session_bootstrap.dart';
import 'package:brightpath/core/auth/native_session_sdk_bridge.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

import 'native_custody_test_support.dart';

const _channel = PlatformKeyHardwareProbe.keyHardwareChannel;

/// Answer every channel call with [reply] (or throw it).
void _mockChannel(Object? Function() reply) {
  TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
      .setMockMethodCallHandler(_channel, (call) async {
    expect(call.method, PlatformKeyHardwareProbe.method);
    expect(call.arguments, isNull, reason: 'the probe sends nothing');
    final value = reply();
    if (value is Exception) throw value;
    return value;
  });
}

String _sdkJson(String access, String refresh) =>
    jsonEncode(custodySession(access, refresh).toJson());

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  tearDown(
    () => TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(_channel, null),
  );

  group('D4 ADR-012 key-hardware probe vocabulary', () {
    for (final (wire, level) in [
      ('strongbox', NativeKeyHardwareLevel.strongbox),
      ('trusted_environment', NativeKeyHardwareLevel.trustedEnvironment),
      (
        'secure_hardware_unspecified',
        NativeKeyHardwareLevel.secureHardwareUnspecified,
      ),
      ('software', NativeKeyHardwareLevel.software),
      ('unknown', NativeKeyHardwareLevel.unknown),
    ]) {
      test('D4 ADR-012 channel value "$wire" is ${level.name}', () async {
        _mockChannel(() => wire);
        final probe = PlatformKeyHardwareProbe(
          platform: TargetPlatform.android,
        );
        expect(await probe.level(), level);
        expect(level.wire, wire);
      });
    }

    for (final unexpected in <Object?>[
      'not_applicable',
      'TEE',
      'StrongBox',
      '',
      null,
      2,
      true,
      {'level': 'strongbox'},
    ]) {
      test('D4 ADR-012 unexpected channel value $unexpected is unknown',
          () async {
        _mockChannel(() => unexpected);
        final probe = PlatformKeyHardwareProbe(
          platform: TargetPlatform.android,
        );
        expect(await probe.level(), NativeKeyHardwareLevel.unknown);
      });
    }

    test('D4 ADR-012 a throwing channel is unknown', () async {
      _mockChannel(() => PlatformException(code: 'keystore'));
      final probe = PlatformKeyHardwareProbe(platform: TargetPlatform.android);
      expect(await probe.level(), NativeKeyHardwareLevel.unknown);
    });

    test('D4 ADR-012 a missing channel (no MainActivity handler) is unknown',
        () async {
      final probe = PlatformKeyHardwareProbe(platform: TargetPlatform.android);
      expect(await probe.level(), NativeKeyHardwareLevel.unknown);
    });

    test(
        'D4 ADR-012 iOS answers not_applicable without a channel call; other '
        'platforms answer unknown', () async {
      var calls = 0;
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(_channel, (_) async {
        calls++;
        return 'software';
      });
      expect(
        await PlatformKeyHardwareProbe(platform: TargetPlatform.iOS).level(),
        NativeKeyHardwareLevel.notApplicable,
      );
      for (final other in [TargetPlatform.macOS, TargetPlatform.linux]) {
        expect(
          await PlatformKeyHardwareProbe(platform: other).level(),
          NativeKeyHardwareLevel.unknown,
        );
      }
      expect(calls, 0);
    });

    test('D4 ADR-012 O4 admission table: only hardware levels (and iOS) admit',
        () {
      expect(
        {
          for (final l in NativeKeyHardwareLevel.values) l: l.admitsPersistence,
        },
        {
          NativeKeyHardwareLevel.strongbox: true,
          NativeKeyHardwareLevel.trustedEnvironment: true,
          NativeKeyHardwareLevel.secureHardwareUnspecified: true,
          NativeKeyHardwareLevel.software: false,
          NativeKeyHardwareLevel.unknown: false,
          NativeKeyHardwareLevel.notApplicable: true,
        },
      );
    });
  });

  group('D4 ADR-012 O4 a refresh token is persisted only on hardware', () {
    late InspectableSecureStorage storage;
    setUp(() => storage = InspectableSecureStorage());

    NativeSessionAuthority authority(NativeKeyHardwareProbe probe) =>
        NativeSessionAuthority(
          storage,
          persistSessionKey: custodyKey,
          activation: NativeCustodyActivation.enabledForTesting,
          authClient: () => null,
          keyHardware: probe,
        )..sdkBridge.sdkStartedOnSecureStore(value: true);

    test(
        'D4 ADR-012 a probe that was unknown at bootstrap and answers '
        'hardware later does not admit a sign-in: the SDK holds a memory-only '
        'store, so the session would be lost at the next start', () async {
      final a = NativeSessionAuthority(
        storage,
        persistSessionKey: custodyKey,
        activation: NativeCustodyActivation.enabledForTesting,
        authClient: () => null,
        keyHardware: const FixedKeyHardwareProbe(
          NativeKeyHardwareLevel.trustedEnvironment,
        ),
      );
      // Bootstrap decided memory only (it never reported the secure adapter).
      expect(
        await a.sdkBridge.keyHardwareLevel(),
        NativeKeyHardwareLevel.trustedEnvironment,
      );
      await expectLater(
        a.sdkBridge.admitSignIn(),
        throwsA(
          isA<NativeSignInUnavailable>().having(
            (e) => e.reason,
            'reason',
            NativeSignInRefusal.keyHardwareNotAdmitted,
          ),
        ),
      );
      a.sdkBridge.sdkStartedOnSecureStore(value: true);
      await a.sdkBridge.admitSignIn();
      a.sdkBridge.sdkStartedOnSecureStore(value: false);
      await expectLater(
        a.sdkBridge.admitSignIn(),
        throwsA(isA<NativeSignInUnavailable>()),
      );
    });

    for (final (level, admitted) in [
      (NativeKeyHardwareLevel.trustedEnvironment, true),
      (NativeKeyHardwareLevel.unknown, false),
      (NativeKeyHardwareLevel.software, false),
    ]) {
      test(
          'D4 ADR-012 the SDK options built at bootstrap for a $level key '
          'report the store to the bridge: a later hardware answer '
          '${admitted ? 'admits' : 'does not admit'} a sign-in', () async {
        final a = NativeSessionAuthority(
          storage,
          persistSessionKey: custodyKey,
          activation: NativeCustodyActivation.enabledForTesting,
          authClient: () => null,
          keyHardware: const FixedKeyHardwareProbe(
            NativeKeyHardwareLevel.trustedEnvironment,
          ),
        );
        nativeAuthClientOptions(
          activation: NativeCustodyActivation.enabledForTesting,
          keyHardware: level,
          secureAdapter: const EmptyLocalStorage(),
          reportStore: a.sdkBridge.sdkStartedOnSecureStore,
        );
        if (admitted) {
          await a.sdkBridge.admitSignIn();
        } else {
          await expectLater(
            a.sdkBridge.admitSignIn(),
            throwsA(isA<NativeSignInUnavailable>()),
          );
        }
      });
    }

    for (final level in [
      NativeKeyHardwareLevel.software,
      NativeKeyHardwareLevel.unknown,
    ]) {
      test(
          'D4 ADR-012 ${level.wire}: sign-in refused before the provider '
          'call with a routable reason, and a direct SDK persist writes nothing',
          () async {
        final a = authority(FixedKeyHardwareProbe(level));
        var ceremonyRan = false;
        await expectLater(
          gatedPrimaryAuthentication(a, () async => ceremonyRan = true),
          throwsA(
            isA<NativeSignInUnavailable>().having(
              (e) => e.reason,
              'reason',
              NativeSignInRefusal.keyHardwareNotAdmitted,
            ),
          ),
        );
        expect(ceremonyRan, isFalse);
        // Hard gate: bypass the awaited admission and drive the bridge
        // exactly as a ceremony would.
        a.sdkBridge.beginSignIn();
        await a.localStorage().persistSession(_sdkJson('at-1', 'rt-1'));
        expect(storage.entries, isEmpty);
        expect(
          nativeSessionPersistence(
            NativeCustodyActivation.enabledForTesting,
            keyHardware: level,
          ),
          NativeSessionPersistence.memoryOnly,
        );
      });

      test('D4 ADR-012 ${level.wire}: an entry already stored is not deleted',
          () async {
        const left = '{"refresh_token":"rt-left","bp_generation":"g-left"}';
        storage.entries[custodyKey] = left;
        final a = authority(FixedKeyHardwareProbe(level));
        expect(await a.sdkBridge.restoreForSdk(), left);
        await a.localStorage().persistSession(_sdkJson('at-2', 'rt-2'));
        await a.localStorage().removePersistedSession();
        expect(storage.entries[custodyKey], left);
      });
    }

    test('D4 ADR-012 a throwing probe counts as unknown and persists nothing',
        () async {
      final a = authority(_ThrowingProbe());
      await expectLater(
        gatedPrimaryAuthentication(a, () async {}),
        throwsA(isA<NativeSignInUnavailable>()),
      );
      a.sdkBridge.beginSignIn();
      await a.localStorage().persistSession(_sdkJson('at-1', 'rt-1'));
      expect(storage.entries, isEmpty);
    });

    for (final level in [
      NativeKeyHardwareLevel.strongbox,
      NativeKeyHardwareLevel.trustedEnvironment,
      NativeKeyHardwareLevel.secureHardwareUnspecified,
    ]) {
      test('D4 ADR-012 ${level.wire}: the sign-in persist proceeds', () async {
        final a = authority(FixedKeyHardwareProbe(level));
        await gatedPrimaryAuthentication(a, () async {
          await a.localStorage().persistSession(_sdkJson('at-1', 'rt-1'));
        });
        expect(persistedRefreshToken(storage.entries[custodyKey]), 'rt-1');
        expect(
          nativeSessionPersistence(
            NativeCustodyActivation.enabledForTesting,
            keyHardware: level,
          ),
          NativeSessionPersistence.secureAdapter,
        );
      });
    }

    test('D4 ADR-012 a disabled build makes no probe call at boot', () async {
      var probed = 0;
      final level = await bootKeyHardwareLevel(
        NativeCustodyActivation.disabled,
        () async {
          probed++;
          return NativeKeyHardwareLevel.strongbox;
        },
      );
      expect(probed, 0);
      expect(level.admitsPersistence, isFalse);
    });
  });

  group('D4 ADR-012 production wiring, restore stamp and iOS', () {
    test(
        'D4 ADR-012 forStorage (production) authorities ask the platform '
        'channel, not a fixed stand-in', () async {
      _mockChannel(() => 'software');
      final production = NativeSessionAuthority.forStorage(
        InspectableSecureStorage(),
      );
      expect(
        await production.sdkBridge.keyHardwareLevel(),
        NativeKeyHardwareLevel.software,
      );
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(_channel, null);
      final noHandler = NativeSessionAuthority.forStorage(
        InspectableSecureStorage(),
      );
      expect(
        await noHandler.sdkBridge.keyHardwareLevel(),
        NativeKeyHardwareLevel.unknown,
      );
    });

    for (final level in [
      NativeKeyHardwareLevel.software,
      NativeKeyHardwareLevel.unknown,
    ]) {
      test(
          'D4 ADR-012 ${level.wire}: a generation-less entry is not '
          're-stamped (no write) and stays byte-identical', () async {
        const legacy = '{"refresh_token":"rt-old"}';
        final storage = InspectableSecureStorage()
          ..entries[custodyKey] = legacy;
        final a = NativeSessionAuthority(
          storage,
          persistSessionKey: custodyKey,
          activation: NativeCustodyActivation.enabledForTesting,
          authClient: () => null,
          keyHardware: FixedKeyHardwareProbe(level),
        );
        expect(await a.sdkBridge.restoreForSdk(), legacy);
        expect(storage.entries, {custodyKey: legacy});
      });
    }

    test('D4 ADR-012 a hardware level does re-stamp the same entry (control)',
        () async {
      const legacy = '{"refresh_token":"rt-old"}';
      final storage = InspectableSecureStorage()..entries[custodyKey] = legacy;
      final a = NativeSessionAuthority(
        storage,
        persistSessionKey: custodyKey,
        activation: NativeCustodyActivation.enabledForTesting,
        authClient: () => null,
      );
      await a.sdkBridge.restoreForSdk();
      expect(storage.entries[custodyKey], isNot(legacy));
      expect(persistedRefreshToken(storage.entries[custodyKey]), 'rt-old');
    });

    test(
        'D4 ADR-012 iOS: not_applicable with no storage read and no channel '
        'call, even when the Keychain read would fail', () async {
      final storage = _ThrowingReadStorage();
      final a = NativeSessionAuthority(
        storage,
        persistSessionKey: custodyKey,
        activation: NativeCustodyActivation.enabledForTesting,
        authClient: () => null,
        keyHardware: PlatformKeyHardwareProbe(platform: TargetPlatform.iOS),
      )..sdkBridge.sdkStartedOnSecureStore(value: true);
      expect(
        await a.sdkBridge.keyHardwareLevel(),
        NativeKeyHardwareLevel.notApplicable,
      );
      await a.sdkBridge.admitSignIn();
      expect(storage.reads, 0);
    });
  });

  group('D4 ADR-012 caching: memory only, per process, unknown never cached',
      () {
    test(
        'D4 ADR-012 a new process (new probe) re-asks the Keystore: an '
        'earlier hardware answer does not admit a software device', () async {
      var answer = 'trusted_environment';
      _mockChannel(() => answer);
      final earlier = PlatformKeyHardwareProbe(
        platform: TargetPlatform.android,
      );
      expect(await earlier.level(), NativeKeyHardwareLevel.trustedEnvironment);
      answer = 'software';
      // Same process, same probe: the definitive answer is kept in memory.
      expect(await earlier.level(), NativeKeyHardwareLevel.trustedEnvironment);
      // Another install / process: a fresh probe object, nothing inherited.
      final storage = InspectableSecureStorage()
        // A planted "cached" level from another install has no effect: the
        // probe reads no storage at all.
        ..entries['bp_key_hardware_level'] = 'strongbox';
      final a = NativeSessionAuthority(
        storage,
        persistSessionKey: custodyKey,
        activation: NativeCustodyActivation.enabledForTesting,
        authClient: () => null,
        keyHardware: PlatformKeyHardwareProbe(platform: TargetPlatform.android),
      );
      await expectLater(
        gatedPrimaryAuthentication(a, () async {}),
        throwsA(isA<NativeSignInUnavailable>()),
      );
      a.sdkBridge.beginSignIn();
      await a.localStorage().persistSession(_sdkJson('at-1', 'rt-1'));
      expect(storage.entries.keys, ['bp_key_hardware_level']);
    });

    test('D4 ADR-012 an unknown answer is not cached', () async {
      final replies = <Object?>[
        PlatformException(code: 'busy'),
        'unknown',
        'strongbox',
      ];
      _mockChannel(() => replies.removeAt(0));
      final probe = PlatformKeyHardwareProbe(platform: TargetPlatform.android);
      expect(await probe.level(), NativeKeyHardwareLevel.unknown);
      expect(await probe.level(), NativeKeyHardwareLevel.unknown);
      expect(await probe.level(), NativeKeyHardwareLevel.strongbox);
    });

    test('D4 ADR-012 the probe source touches no storage or file API', () {
      final source =
          File('lib/core/auth/native_key_hardware.dart').readAsStringSync();
      final imports = RegExp(r"^import '([^']+)';", multiLine: true)
          .allMatches(source)
          .map((m) => m.group(1))
          .toSet();
      expect(imports, {
        'package:flutter/foundation.dart',
        'package:flutter/services.dart',
      });
      expect(source, isNot(contains('SharedPreferences')));
      expect(source, isNot(contains('FlutterSecureStorage')));
    });
  });
}

class _ThrowingProbe implements NativeKeyHardwareProbe {
  @override
  Future<NativeKeyHardwareLevel> level() async =>
      throw const FormatException('probe failed');
}

class _ThrowingReadStorage extends InspectableSecureStorage {
  int reads = 0;

  @override
  Future<String?> read({
    required String key,
    AppleOptions? iOptions,
    AndroidOptions? aOptions,
    LinuxOptions? lOptions,
    WebOptions? webOptions,
    AppleOptions? mOptions,
    WindowsOptions? wOptions,
  }) async {
    reads++;
    throw PlatformException(code: 'keychain-locked');
  }
}
