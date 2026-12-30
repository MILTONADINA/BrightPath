// ADR-012 D4 / owner decision O4, independent verification: the legacy
// plaintext migration (ADR-012 3 "Legacy data") is a writer that can CREATE
// the session entry. On first start after an upgrade it adopted a plaintext
// SharedPreferences session into secure storage with no key-hardware check,
// so a software-only (or unknown) device ended up with a persisted refresh
// token that the authority then restored and rotated. The plaintext copy must
// still be scrubbed; it just may not be adopted.
//
// Real code under test: the authority's gated adapter (initialize, as
// app_bootstrap.dart runs it), migrateLegacyPlaintextSession and the
// authority's restore/refresh. Faked only: secure storage, SharedPreferences
// and the key-hardware answer.
import 'dart:convert';

import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_key_hardware.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'native_custody_test_support.dart';

/// A pre-secure-adapter release's plaintext session (full SDK JSON).
final _plaintext =
    jsonEncode(custodySession('at-legacy', 'rt-legacy').toJson());

class _CountingProbe implements NativeKeyHardwareProbe {
  _CountingProbe(this.answer);
  final NativeKeyHardwareLevel answer;
  int calls = 0;

  @override
  Future<NativeKeyHardwareLevel> level() async {
    calls++;
    return answer;
  }
}

void main() {
  late InspectableSecureStorage storage;

  setUp(() {
    SharedPreferences.setMockInitialValues({custodyKey: _plaintext});
    storage = InspectableSecureStorage();
  });

  NativeSessionAuthority authority(
    NativeKeyHardwareProbe probe, {
    NativeCustodyActivation activation =
        NativeCustodyActivation.enabledForTesting,
  }) =>
      NativeSessionAuthority(
        storage,
        persistSessionKey: custodyKey,
        activation: activation,
        authClient: () => null,
        keyHardware: probe,
      );

  Future<void> expectPlaintextScrubbed() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.reload();
    expect(prefs.containsKey(custodyKey), isFalse);
  }

  for (final level in [
    NativeKeyHardwareLevel.software,
    NativeKeyHardwareLevel.unknown,
  ]) {
    test(
        'D4 ADR-012 O4 ${level.wire}: a legacy plaintext session is scrubbed '
        'and NOT adopted, so no refresh token is persisted or restored',
        () async {
      final a = authority(FixedKeyHardwareProbe(level));
      await a.localStorage().initialize();

      expect(persistedRefreshToken(storage.entries[custodyKey]), isNull);
      expect(storage.entries.containsKey(custodyKey), isFalse);
      await expectPlaintextScrubbed();
      // Nothing left for the authority to restore or rotate.
      expect(await a.restoredSession(), isNull);
      expect(await a.refresh(), isNull);
      expect(storage.entries.containsKey(custodyKey), isFalse);
    });
  }

  test('D4 ADR-012 O4 a disabled build adopts nothing and makes no probe call',
      () async {
    final probe = _CountingProbe(NativeKeyHardwareLevel.strongbox);
    final a = authority(probe, activation: NativeCustodyActivation.disabled);
    await a.localStorage().initialize();

    expect(probe.calls, 0);
    expect(storage.entries.containsKey(custodyKey), isFalse);
    await expectPlaintextScrubbed();
  });

  test('D4 ADR-012 O4 no plaintext session: no probe call at all', () async {
    SharedPreferences.setMockInitialValues({});
    final probe = _CountingProbe(NativeKeyHardwareLevel.software);
    await authority(probe).localStorage().initialize();
    expect(probe.calls, 0);
    expect(storage.entries, isEmpty);
  });

  for (final level in [
    NativeKeyHardwareLevel.strongbox,
    NativeKeyHardwareLevel.trustedEnvironment,
    NativeKeyHardwareLevel.secureHardwareUnspecified,
    NativeKeyHardwareLevel.notApplicable,
  ]) {
    test(
        'D4 ADR-012 O4 ${level.wire} (control): the legacy session is adopted '
        'refresh-only and the plaintext is scrubbed', () async {
      await authority(FixedKeyHardwareProbe(level)).localStorage().initialize();

      final adopted = storage.entries[custodyKey];
      expect(persistedRefreshToken(adopted), 'rt-legacy');
      expect(carriesReusableAccessToken(adopted), isFalse);
      await expectPlaintextScrubbed();
    });
  }
}
