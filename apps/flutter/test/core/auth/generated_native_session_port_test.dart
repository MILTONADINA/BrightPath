// The generated-client native session port (ADR-012 7.1). Each claim the
// retired hand-written HttpNativeLogoutPort proved is kept here against the
// port that replaced it: the real authority and interceptor, fake transport.
import 'dart:convert';
import 'dart:io';

import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/generated_native_session_port.dart';
import 'package:brightpath/core/auth/native_logout_port.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'adr012_native_session_support.dart';

void main() {
  late Directory dir;
  late Rig rig;

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    dir = await Directory.systemTemp.createTemp('adr012-port-');
    rig = Rig.create(lockDir: dir)..signedIn();
  });

  tearDown(() async => dir.delete(recursive: true));

  test(
      'ADR-012 7.1 F10 bind persists backend id and capability in secure adapter',
      () async {
    rig.api.body = bindReply();
    expect(await rig.port().bindCurrentSession(), isTrue);
    expect(rig.keychain[revocationCapabilityKey(providerId)], boundRecord);
    final request = rig.api.requests.single;
    expect(request.path, '/auth/native/session/bind');
    expect(request.headers['Authorization'], 'Bearer $accessToken');
    expect(request.data, {'protocolVersion': 1});
  });

  test(
      'ADR-012 7.1 bind sends protocolVersion as the JSON number 1 on the '
      'wire, never the string', () async {
    rig.api.body = bindReply();
    expect(await rig.port().bindCurrentSession(), isTrue);
    final wire = rig.api.bodies.single;
    expect(wire, '{"protocolVersion":1}');
    final decoded = jsonDecode(wire!) as Map<String, dynamic>;
    expect(decoded['protocolVersion'], isA<int>());
    expect(decoded['protocolVersion'], 1);
  });

  test('ADR-012 F12 bind sends the generation and hands the response to the '
      'lease observer; an observer failure never fails the bind', () async {
    rig.api.body = bindReply();
    Map<String, dynamic>? observed;
    final port = rig.port(
      generation: () async => 'gen-A',
      onBound: (data) async => observed = data,
    );
    expect(await port.bindCurrentSession(), isTrue);
    expect(
      rig.api.requests.single.data,
      {'protocolVersion': 1, 'generation': 'gen-A'},
    );
    expect(
      rig.api.bodies.single,
      '{"protocolVersion":1,"generation":"gen-A"}',
    );
    expect(
      observed?['captureLease'],
      (bindReply()['data']! as Map)['captureLease'],
    );
    final failing = rig.port(
      onBound: (_) async => throw StateError('observer down'),
    );
    expect(await failing.bindCurrentSession(), isTrue);
  });

  test('NATIVE-SESSION-AC-002 ADR-012 7.1 logout uses Bearer and backend id',
      () async {
    rig.keychain[revocationCapabilityKey(providerId)] = binding;
    expect(
      await rig.port().logoutCurrentSession(),
      RevocationAck.acknowledged,
    );
    final request = rig.api.requests.single;
    expect(request.path, '/auth/native/session/logout');
    expect(request.method, 'POST');
    expect(request.headers['Authorization'], 'Bearer $accessToken');
    expect(request.data, {'sessionId': backendId});
    // Only the coordinator may delete custody after acknowledgement.
    expect(rig.keychain[revocationCapabilityKey(providerId)], binding);
  });

  test('ADR-012 7.1 F8 F10 INV-SEC-012 deferred revoke never reads credentials',
      () async {
    expect(
      await rig.port().revokeWithCapability(binding),
      RevocationAck.acknowledged,
    );
    expect(rig.refresher.calls, 0);
    final request = rig.api.requests.single;
    expect(request.path, '/auth/native/session/revoke');
    expect(request.method, 'POST');
    expect(request.data, {'sessionId': backendId, 'capability': capability});
    expect(request.followRedirects, isFalse);
    expect(hasCredentialHeader(request), isFalse);
    expect(carriesToken(request, accessToken), isFalse);
  });

  for (final response in <Object?>[
    revokedReply(provider: 'PENDING'),
    {
      'success': true,
      'data': {'status': 'REVOKED'},
    },
    {
      'success': true,
      'data': {'status': 'PENDING', 'providerRevocation': 'REVOKED'},
    },
    {
      'success': false,
      'data': {'status': 'REVOKED', 'providerRevocation': 'REVOKED'},
    },
    {'status': 'REVOKED', 'providerRevocation': 'REVOKED'},
    'malformed',
  ]) {
    test('ADR-012 7.1 F8 incomplete acknowledgement stays pending: $response',
        () async {
      rig.api.body = response;
      expect(
        await rig.port().revokeWithCapability(binding),
        RevocationAck.indeterminate,
      );
    });
  }

  for (final answer in [Answer.unauthorized, Answer.serverError]) {
    test('ADR-012 7.1 F8 HTTP ${answer.name} never acknowledges revocation',
        () async {
      rig.api.answer = answer;
      expect(
        await rig.port().revokeWithCapability(binding),
        RevocationAck.indeterminate,
      );
    });
  }

  test('ADR-012 7.1 F8 timeout and malformed binding preserve secure entry',
      () async {
    rig.keychain[revocationCapabilityKey(providerId)] = binding;
    rig.api.answer = Answer.timeout;
    final port = rig.port();
    expect(await port.logoutCurrentSession(), RevocationAck.indeterminate);
    expect(
      await port.revokeWithCapability(binding),
      RevocationAck.indeterminate,
    );
    expect(
      await port.revokeWithCapability('not-json'),
      RevocationAck.indeterminate,
    );
    expect(rig.keychain[revocationCapabilityKey(providerId)], binding);
  });

  test('ADR-012 7.1 F10 malformed bind cannot overwrite existing capability',
      () async {
    rig.keychain[revocationCapabilityKey(providerId)] = binding;
    rig.api.body = {
      'success': true,
      'data': {'sessionId': 'invalid', 'revocationCapability': 'new'},
    };
    expect(await rig.port().bindCurrentSession(), isFalse);
    expect(rig.keychain[revocationCapabilityKey(providerId)], binding);
  });

  for (final baseUrl in [
    '$apiBase\n',
    '$apiBase\r\n',
    'http://$apiHost/api/v1',
  ]) {
    test('INV-SEC-012 ADR-012 7.1 an untrusted capability origin '
        '${Uri.encodeComponent(baseUrl)} sends nothing', () async {
      // requireTrustedHttpsEndpoint (core/api/api_endpoint.dart) refuses the
      // value; a weaker parser would resolve a host literal and send the
      // revocation capability to it.
      final port = rig.port(capabilityBase: baseUrl);
      expect(
        await port.revokeWithCapability(binding),
        RevocationAck.indeterminate,
      );
      expect(rig.api.requests, isEmpty);
    });
  }

  test('ADR-012 7.1 F10 the port contract exposes bind so the approved '
      'composition can issue a capability', () async {
    // nativeLogoutPortProvider is typed Provider<NativeLogoutPort>; a bind
    // that exists only on the concrete class could never run through it.
    final NativeLogoutPort port = rig.port();
    rig.api.body = bindReply();
    expect(await port.bindCurrentSession(), isTrue);
    expect(rig.keychain[revocationCapabilityKey(providerId)], boundRecord);
    expect(await const UnbuiltNativeLogoutPort().bindCurrentSession(), isFalse);
  });

  test('ADR-012 section 2 rejects a second secure-storage policy at the '
      'credential boundary', () {
    // A capability written through a default (migratable) adapter would be
    // invisible to the coordinator's acknowledged delete and the deferred
    // flush, so it would survive the custody purge. Fail closed instead.
    expect(
      () => GeneratedNativeSessionPort(
        authenticated: rig.dio,
        authority: rig.authority,
        isOnline: () => true,
        storage: const FlutterSecureStorage(),
      ),
      throwsArgumentError,
    );
  });

  test('ADR-012 section 2 capability custody uses the shared appSecureStorage',
      () async {
    final port = rig.port();
    expect(port.storage, same(appSecureStorage));
    rig.api.body = bindReply();
    expect(await port.bindCurrentSession(), isTrue);
    expect(
      await appSecureStorage.read(key: revocationCapabilityKey(providerId)),
      boundRecord,
    );
  });
}
