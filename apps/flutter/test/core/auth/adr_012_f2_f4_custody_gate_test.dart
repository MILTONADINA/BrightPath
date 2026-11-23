// ADR-012 F4 (INV-SEC-022) and F2 (INV-SEC-025, INV-SEC-077 FR-022).
//
// Real code under test: the kill switch (NativeCustodyActivation.evaluate),
// gatedPrimaryAuthentication, nativeAuthClientOptions, the authority's gated
// adapter, NativeSessionSdkBridge and the one NativeSessionEntryWriter. Faked
// only: the platform secure-storage channel and the provider ceremony closure
// (the SDK's calls into the adapter are made exactly as supabase_flutter
// 2.18.3 makes them: persistSession(jsonEncode(session.toJson())) and
// removePersistedSession()).
import 'dart:convert';

import 'package:brightpath/core/auth/auth_actions.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_session_authority.dart';
import 'package:brightpath/core/auth/native_session_bootstrap.dart';
import 'package:brightpath/core/auth/native_session_generation.dart';
import 'package:brightpath/core/auth/native_session_sdk_bridge.dart';
import 'package:brightpath/core/auth/refresh_only_session.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show EmptyLocalStorage;

import 'native_custody_test_support.dart';

final _releaseNoProfile = NativeCustodyActivation.evaluate(
  profileValue: '',
  debugBuild: false,
);

final _releaseUnapprovedProfile = NativeCustodyActivation.evaluate(
  profileValue: 'device-evidence-pending',
  debugBuild: false,
);

bool _anyProviderSessionAtRest(InspectableSecureStorage storage) =>
    storage.entries.keys.any((k) => RegExp(r'^sb-.*-auth-token$').hasMatch(k));

String _sdkJson(String access, String refresh) =>
    jsonEncode(custodySession(access, refresh).toJson());

void main() {
  late InspectableSecureStorage storage;

  setUp(() => storage = InspectableSecureStorage());

  NativeSessionAuthority authority(NativeCustodyActivation activation) =>
      NativeSessionAuthority(
        storage,
        persistSessionKey: custodyKey,
        activation: activation,
        authClient: () => null,
      );

  group('F4 INV-SEC-022 kill switch gates sign-in and persistence', () {
    test(
      'F4 INV-SEC-022 real beginSignIn guard refuses a disabled ceremony',
      () async {
        final a = authority(_releaseNoProfile);
        Object? refusal;
        var providerCalls = 0;
        try {
          // Exercise the real bridge, without an outer gate or refusing fake.
          a.sdkBridge.beginSignIn();
          providerCalls++;
          await a.localStorage().persistSession(_sdkJson('at-1', 'rt-1'));
        } catch (error) {
          refusal = error;
        }
        expect(
          providerCalls,
          0,
          reason:
              'The real beginSignIn activation guard must stop the ceremony',
        );
        expect(refusal, isA<NativeSignInUnavailable>());
        expect(_anyProviderSessionAtRest(storage), isFalse);
        expect(storage.entries, isEmpty);
      },
    );

    for (final (label, activation) in [
      ('no approved profile', _releaseNoProfile),
      ('an unapproved profile value', _releaseUnapprovedProfile),
    ]) {
      test(
        'F4 INV-SEC-022 release configuration with $label: the provider '
        'ceremony never runs and no sb-*-auth-token value exists',
        () async {
          expect(activation.enabled, isFalse);
          final a = authority(activation);
          var ceremonyRan = false;
          await expectLater(
            gatedPrimaryAuthentication(a, () async => ceremonyRan = true),
            throwsA(isA<NativeSignInUnavailable>()),
          );
          expect(ceremonyRan, isFalse);
          // Defence in depth: even an SDK persist through the authority's
          // adapter (as supabase_flutter would make after a ceremony) and
          // through the storage bootstrap would hand the SDK write nothing.
          await a.localStorage().persistSession(_sdkJson('at-1', 'rt-1'));
          final options = nativeAuthClientOptions(
            activation: activation,
            secureAdapter: a.localStorage(),
          );
          expect(options.localStorage, isA<EmptyLocalStorage>());
          await options.localStorage!.persistSession(_sdkJson('at-2', 'rt-2'));
          expect(_anyProviderSessionAtRest(storage), isFalse);
          expect(storage.entries, isEmpty);
        },
      );
    }

    test(
      'F4 INV-SEC-022 with the switch off an SDK persist is refused even for '
      'the generation already at rest (an entry left by an earlier build)',
      () async {
        final leftover = withSessionGeneration(
          toRefreshOnlyRepresentation(_sdkJson('at-0', 'rt-0')),
          'gen-left',
        );
        storage.entries[custodyKey] = leftover;
        final a = authority(_releaseNoProfile);
        final port = a.localStorage();
        await port.accessToken(); // the SDK restores; generation recorded
        await port.persistSession(_sdkJson('at-1', 'rt-1'));
        expect(storage.entries[custodyKey], leftover);
      },
    );

    test(
      'F4 INV-SEC-022 a release build with no approved profile keeps the '
      'session in SDK memory only; an enabled switch uses the secure adapter',
      () {
        expect(
          nativeSessionPersistence(_releaseNoProfile),
          NativeSessionPersistence.memoryOnly,
        );
        expect(
          nativeSessionPersistence(NativeCustodyActivation.enabledForTesting),
          NativeSessionPersistence.secureAdapter,
        );
      },
    );

    test(
      'F4 INV-SEC-022 positive control: with the switch on the ceremony runs '
      'and its persist opens a new generation, refresh-only at rest',
      () async {
        final a = authority(NativeCustodyActivation.enabledForTesting);
        var ceremonyRan = false;
        await gatedPrimaryAuthentication(a, () async => ceremonyRan = true);
        expect(ceremonyRan, isTrue);
        await a.localStorage().persistSession(_sdkJson('at-1', 'rt-1'));
        final entry = storage.entries[custodyKey];
        expect(persistedRefreshToken(entry), 'rt-1');
        expect(sessionGeneration(entry), isNotNull);
        expect(carriesReusableAccessToken(entry), isFalse);
      },
    );

    test(
      'F4 INV-SEC-022 a failed ceremony closes the generation it opened',
      () async {
        final a = authority(NativeCustodyActivation.enabledForTesting);
        await expectLater(
          gatedPrimaryAuthentication(a, () async => throw StateError('no')),
          throwsA(isA<PrimaryAuthenticationFailure>()),
        );
        await a.localStorage().persistSession(_sdkJson('at-x', 'rt-x'));
        expect(storage.entries, isEmpty);
      },
    );
  });

  group('F2 INV-SEC-025 the SDK neither deletes nor overwrites the entry', () {
    Future<NativeSessionAuthority> signedIn(String refresh) async {
      final a = authority(NativeCustodyActivation.enabledForTesting);
      await gatedPrimaryAuthentication(a, () async {});
      await a.localStorage().persistSession(_sdkJson('at-$refresh', refresh));
      return a;
    }

    test(
      'F2(c) INV-SEC-025 an SDK signedOut remove deletes nothing before the '
      'authority fences the generation; the authority clear does',
      () async {
        final a = await signedIn('rt-1');
        final before = storage.entries[custodyKey];
        await a.localStorage().removePersistedSession();
        expect(storage.entries[custodyKey], before);
        await a.clear();
        expect(storage.entries.containsKey(custodyKey), isFalse);
      },
    );

    test(
      'F2(d) INV-SEC-025 an SDK persist from a stale generation does not '
      'overwrite the entry, and a persist after the fence resurrects nothing',
      () async {
        // Engine A signs in (generation G1); engine B's SDK restores from it.
        final engineA = await signedIn('rt-1');
        final engineB = authority(NativeCustodyActivation.enabledForTesting);
        await engineB.localStorage().accessToken();
        final g1 = sessionGeneration(storage.entries[custodyKey]);
        // A signs out and in again: generation G2.
        await engineA.clear();
        await gatedPrimaryAuthentication(engineA, () async {});
        await engineA.localStorage().persistSession(_sdkJson('at-2', 'rt-2'));
        final g2Entry = storage.entries[custodyKey];
        expect(sessionGeneration(g2Entry), isNot(g1));
        // B's SDK still holds the G1 session and persists a refresh of it.
        await engineB.localStorage().persistSession(
              _sdkJson('at-stale', 'rt-stale'),
            );
        expect(storage.entries[custodyKey], g2Entry);
        // After A's fence (logout), A's own late SDK persist writes nothing.
        await engineA.clear();
        await engineA.localStorage().persistSession(
              _sdkJson('at-late', 'rt-late'),
            );
        expect(storage.entries.containsKey(custodyKey), isFalse);
      },
    );

    test(
      'F2(d) INV-SEC-025 an SDK persist of the current generation is kept '
      'under that generation (an ordinary refresh does not start a new one)',
      () async {
        final a = await signedIn('rt-1');
        final g = sessionGeneration(storage.entries[custodyKey]);
        await a.localStorage().persistSession(_sdkJson('at-2', 'rt-2'));
        final entry = storage.entries[custodyKey];
        expect(persistedRefreshToken(entry), 'rt-2');
        expect(sessionGeneration(entry), g);
      },
    );

    test(
      'F2(d) INV-SEC-025 an entry written before generations existed is '
      'stamped when the SDK restores it, so the SDK session stays persistable',
      () async {
        storage.entries[custodyKey] =
            toRefreshOnlyRepresentation(_sdkJson('at-0', 'rt-0'));
        final a = authority(NativeCustodyActivation.enabledForTesting);
        final port = a.localStorage();
        final restored = await port.accessToken();
        expect(sessionGeneration(restored), isNotNull);
        expect(
          sessionGeneration(storage.entries[custodyKey]),
          sessionGeneration(restored),
        );
        await port.persistSession(_sdkJson('at-1', 'rt-1'));
        expect(persistedRefreshToken(storage.entries[custodyKey]), 'rt-1');
      },
    );

    test(
      'ADR-012 4.3 F2(a) bootstrap disables SDK auto-refresh',
      () {
        final options = nativeAuthClientOptions(
          activation: NativeCustodyActivation.enabledForTesting,
          secureAdapter: authority(NativeCustodyActivation.enabledForTesting)
              .localStorage(),
        );
        expect(options.autoRefreshToken, isFalse);
        expect(
          nativeAuthClientOptions(
            activation: _releaseNoProfile,
            secureAdapter: authority(_releaseNoProfile).localStorage(),
          ).autoRefreshToken,
          isFalse,
        );
      },
    );

    test(
      'ADR-012 4.3 F2(b) bootstrap adapter never offers a restorable session',
      () async {
        final a = await signedIn('rt-1');
        final sdkPort = nativeAuthClientOptions(
          activation: NativeCustodyActivation.enabledForTesting,
          secureAdapter: a.localStorage(),
        ).localStorage!;
        expect(await sdkPort.hasAccessToken(), isFalse);
        final offered = await sdkPort.accessToken();
        expect(offered, isNull);
        expect(carriesReusableAccessToken(offered), isFalse);
        expect(persistedRefreshToken(storage.entries[custodyKey]), 'rt-1');
      },
    );

    test(
      'ADR-012 4.3 F2(b) cold start: a stored refresh-only entry is invisible '
      'to the SDK port; the entry is not removed or changed and no refresh '
      'call is made',
      () async {
        final entry = withSessionGeneration(
          toRefreshOnlyRepresentation(_sdkJson('at-cold', 'rt-cold')),
          'gen-cold',
        );
        storage.entries[custodyKey] = entry;
        final a = authority(NativeCustodyActivation.enabledForTesting);
        final sdkPort = nativeAuthClientOptions(
          activation: NativeCustodyActivation.enabledForTesting,
          secureAdapter: a.localStorage(),
        ).localStorage!;
        expect(await sdkPort.hasAccessToken(), isFalse);
        expect(await sdkPort.accessToken(), isNull);
        expect(storage.entries[custodyKey], entry);
      },
    );

    test(
      'ADR-012 4.3 F2(a) with auto-refresh off the SDK port never restores a '
      'session, so advancing past expiry cannot fire a background refresh',
      () async {
        final a = await signedIn('rt-1');
        final options = nativeAuthClientOptions(
          activation: NativeCustodyActivation.enabledForTesting,
          secureAdapter: a.localStorage(),
        );
        expect(options.autoRefreshToken, isFalse);
        expect(await options.localStorage!.hasAccessToken(), isFalse);
        expect(await options.localStorage!.accessToken(), isNull);
      },
    );
  });
}
