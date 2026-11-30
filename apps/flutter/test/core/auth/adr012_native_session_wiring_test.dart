// ADR-012 4.5, 4.6 and 7.1 (F8, F10 client half, F16): native bind, logout
// and revoke wired through the generated brightpath_mobile_api client.
//
// Behaviour, not source text: the real NativeSessionAuthority, the real
// AuthInterceptor on the app's authenticated Dio, the real port and the real
// NativeLogout coordinator; only the HTTP adapter (recording what reached the
// transport), the platform keychain and the provider refresh are fakes. The
// kill switch is forced on only where a case says so. This is CI logic
// evidence, not device custody evidence.
import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/auth_actions.dart';
import 'package:brightpath/core/auth/native_custody_activation.dart';
import 'package:brightpath/core/auth/native_logout.dart';
import 'package:brightpath/core/auth/native_logout_port.dart';
import 'package:brightpath/core/auth/native_session_binding.dart';
import 'package:brightpath/core/auth/native_session_sdk_bridge.dart';
import 'package:brightpath/core/auth/revocation_tombstone.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'adr012_native_session_support.dart';

void main() {
  late Directory dir;
  late Rig rig;

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    dir = await Directory.systemTemp.createTemp('adr012-wiring-');
    rig = Rig.create(lockDir: dir);
  });

  tearDown(() async => dir.delete(recursive: true));

  Future<LogoutResult> logout(NativeLogoutPort port) => NativeLogout(
        storage: appSecureStorage,
        port: port,
        tombstones: RevocationTombstoneStore(() async => dir),
        clock: () => DateTime.utc(2026, 11, 28, 9),
      ).run(
        userId: 'u1',
        tenantId: 't1',
        sessionId: providerId,
        loadIntents: () async => const [],
        confirmDiscard: null,
        beforeRevocation: () async {},
        providerSignOut: () async {},
        wipeLocal: ({required bool purgeOwnerQueue}) async {},
      );

  test(
      'ADR-012 7.1 bind runs once after a successful sign-in ceremony: one '
      'bind with the Bearer to the API origin, capability in the secure '
      'adapter only', () async {
    rig.authority.sdkBridge.sdkStartedOnSecureStore(value: true);
    rig.api.body = bindReply();
    var ceremonies = 0;
    await gatedPrimaryAuthentication(
      rig.authority,
      () async {
        ceremonies++;
        rig.signedIn();
      },
      sessionPort: rig.port(),
    );
    expect(ceremonies, 1);
    final bind = rig.api.requests.single;
    expect(bind.method, 'POST');
    expect(bind.uri.toString(), '$apiBase/auth/native/session/bind');
    expect(bind.uri.host, apiHost);
    expect(bind.headers['Authorization'], 'Bearer $accessToken');
    // No generation resolver here; protocolVersion is the JSON number 1
    // (the only value the backend's @Equals(1) accepts).
    expect(bind.data, {'protocolVersion': 1});
    expect(
      jsonDecode(rig.keychain[revocationCapabilityKey(providerId)]!),
      {
        'sessionId': backendId,
        'capability': capability,
        'generation': entryGeneration,
      },
    );
    // The only new custody entry is the capability; nothing reached prefs.
    expect(
      rig.keychain.keys.toSet(),
      {rig.authority.persistSessionKey, revocationCapabilityKey(providerId)},
    );
    expect((await SharedPreferences.getInstance()).getKeys(), isEmpty);
  });

  test('ADR-012 7.1 a failed ceremony binds nothing', () async {
    rig.authority.sdkBridge.sdkStartedOnSecureStore(value: true);
    await expectLater(
      gatedPrimaryAuthentication(
        rig.authority,
        () async => throw StateError('bad password'),
        sessionPort: rig.port(),
      ),
      throwsA(isA<PrimaryAuthenticationFailure>()),
    );
    expect(rig.api.requests, isEmpty);
  });

  test(
      'ADR-012 7.1 online logout: one logout with the still-valid Bearer, '
      'sent before the purge, then no credential is held', () async {
    rig.signedIn();
    rig.keychain[revocationCapabilityKey(providerId)] = binding;
    final result = await logout(rig.port());
    final sent = rig.api.requests.single;
    expect(sent.uri.toString(), '$apiBase/auth/native/session/logout');
    expect(sent.headers['Authorization'], 'Bearer $accessToken');
    expect(sent.data, {'sessionId': backendId});
    expect(rig.atSend, [true], reason: 'logout must precede the purge');
    expect(result.status, LogoutStatus.revoked);
    expect(
      rig.keychain.containsKey(revocationCapabilityKey(providerId)),
      isFalse,
    );
    expect(await rig.holdsNoCredential(), isTrue);
    expect(rig.api.requests, hasLength(1));
  });

  for (final answer in [
    Answer.unauthorized,
    Answer.serverError,
    Answer.timeout,
    Answer.dropped,
  ]) {
    test(
        'ADR-012 7.1 logout answered ${answer.name}: exactly one attempt, no '
        'refresh or retry, full purge, revocation pending', () async {
      rig.signedIn();
      rig.keychain[revocationCapabilityKey(providerId)] = binding;
      rig.api.answer = answer;
      final result = await logout(rig.port());
      expect(rig.api.requests, hasLength(1));
      expect(
        rig.api.requests.single.headers['Authorization'],
        'Bearer $accessToken',
      );
      expect(rig.refresher.calls, 0, reason: 'no provider refresh at logout');
      expect(result.status, LogoutStatus.revocationPending);
      expect(result.tombstoneRecorded, isTrue);
      // The capability survives for the deferred, capability-only revoke.
      expect(rig.keychain[revocationCapabilityKey(providerId)], binding);
      expect(await rig.holdsNoCredential(), isTrue);
      // Nothing was re-sent with (or without) the purged credential.
      expect(rig.api.requests, hasLength(1));
    });
  }

  test('ADR-012 7.1 offline logout purges at once and sends nothing',
      () async {
    rig.signedIn();
    rig.keychain[revocationCapabilityKey(providerId)] = binding;
    rig.online = false;
    final result = await logout(rig.port());
    expect(rig.api.requests, isEmpty);
    expect(result.status, LogoutStatus.revocationPending);
    expect(
      (await RevocationTombstoneStore(() async => dir).list()).single.sessionId,
      providerId,
    );
    expect(rig.keychain[revocationCapabilityKey(providerId)], binding);
    expect(await rig.holdsNoCredential(), isTrue);
  });

  test(
      'ADR-012 7.1 F8 the deferred revoke never carries a Bearer or cookie, '
      'even while the authority holds a live credential', () async {
    rig.signedIn();
    final isolated = RecordingAdapter();
    final port = rig.port(capabilityAdapter: isolated);
    expect(
      await port.revokeWithCapability(binding),
      RevocationAck.acknowledged,
    );
    final sent = isolated.requests.single;
    expect(sent.uri.toString(), '$apiBase/auth/native/session/revoke');
    expect(sent.data, {'sessionId': backendId, 'capability': capability});
    expect(sent.followRedirects, isFalse);
    expect(hasCredentialHeader(sent), isFalse);
    expect(carriesToken(sent, accessToken), isFalse);
    expect(rig.api.requests, isEmpty, reason: 'never the authenticated Dio');
  });

  test(
      'ADR-012 7.1 the capability transport has no path to a Bearer: any '
      'request it sends goes out bare', () async {
    rig.signedIn();
    final isolated = RecordingAdapter();
    final dio = capabilityOnlyTransport(baseUrl: apiBase, adapter: isolated);
    await dio.post<dynamic>('/auth/native/session/logout', data: const {});
    expect(hasCredentialHeader(isolated.requests.single), isFalse);
    // Control: the authenticated transport does attach it for the same call.
    await rig.dio.post<dynamic>('/auth/native/session/logout', data: const {});
    expect(
      rig.api.requests.single.headers['Authorization'],
      'Bearer $accessToken',
    );
  });

  test(
      'ADR-012 4.5 kill switch off (the real default): no ceremony, bind, '
      'logout or provider call', () async {
    expect(NativeCustodyActivation.current.enabled, isFalse);
    rig = Rig.create(
      activation: NativeCustodyActivation.current,
      lockDir: dir,
    );
    rig.signedIn();
    rig.keychain[revocationCapabilityKey(providerId)] = binding;
    var ceremonies = 0;
    await expectLater(
      gatedPrimaryAuthentication(
        rig.authority,
        () async => ceremonies++,
        sessionPort: rig.port(),
      ),
      throwsA(isA<NativeSignInUnavailable>()),
    );
    final port = rig.port();
    expect(await rig.authority.bindAfterSignIn(port), isFalse);
    expect(await port.bindCurrentSession(), isFalse);
    expect(await port.logoutCurrentSession(), RevocationAck.indeterminate);
    expect(ceremonies, 0);
    expect(rig.refresher.calls, 0);
    expect(rig.api.requests, isEmpty);
  });
}
