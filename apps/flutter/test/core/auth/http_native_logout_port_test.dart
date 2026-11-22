import 'dart:convert';
import 'dart:typed_data';

import 'package:brightpath/core/auth/app_secure_storage.dart';
import 'package:brightpath/core/auth/http_native_logout_port.dart';
import 'package:brightpath/core/auth/native_logout_port.dart';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

class RecordingAdapter implements HttpClientAdapter {
  final requests = <RequestOptions>[];
  dynamic body = {'status': 'REVOKED', 'providerRevocation': 'REVOKED'};
  int status = 200;
  bool fail = false;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    if (fail) {
      throw DioException.connectionTimeout(
        timeout: const Duration(seconds: 10),
        requestOptions: options,
      );
    }
    return ResponseBody.fromString(
      jsonEncode(body),
      status,
      headers: {
        Headers.contentTypeHeader: ['application/json'],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

const providerId = '11111111-2222-3333-4444-555555555555';
const backendId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
final token = 'header.${base64Url.encode(
  utf8.encode(
    jsonEncode({
      'session_id': providerId,
    }),
  ),
)}.signature';
final binding = jsonEncode({'sessionId': backendId, 'capability': 'opaque'});

void main() {
  late RecordingAdapter adapter;
  late HttpNativeLogoutPort port;
  late Map<String, String> secure;
  var tokenReads = 0;

  setUp(() {
    secure = {};
    FlutterSecureStorage.setMockInitialValues(secure);
    adapter = RecordingAdapter();
    tokenReads = 0;
    port = HttpNativeLogoutPort(
      baseUrl: 'https://api.example.test',
      storage: appSecureStorage,
      accessToken: () async {
        tokenReads++;
        return token;
      },
      adapterFactory: () => adapter,
    );
  });

  test(
      'ADR-012 7.1 F10 bind persists backend id and capability in secure adapter',
      () async {
    adapter.body = {
      'success': true,
      'data': {
        'sessionId': backendId,
        'revocationCapability': 'opaque',
      },
    };
    expect(await port.bindCurrentSession(), isTrue);
    expect(secure[revocationCapabilityKey(providerId)], binding);
    expect(adapter.requests.single.path, '/auth/native/session/bind');
    expect(adapter.requests.single.headers['Authorization'], 'Bearer $token');
    expect(adapter.requests.single.data, {'protocolVersion': 1});
  });

  test('NATIVE-SESSION-AC-002 ADR-012 7.1 logout uses Bearer and backend id',
      () async {
    secure[revocationCapabilityKey(providerId)] = binding;
    expect(await port.logoutCurrentSession(), RevocationAck.acknowledged);
    final request = adapter.requests.single;
    expect(request.path, '/auth/native/session/logout');
    expect(request.method, 'POST');
    expect(request.headers['Authorization'], 'Bearer $token');
    expect(request.data, {'sessionId': backendId});
    // Only the coordinator may delete custody after acknowledgement.
    expect(secure[revocationCapabilityKey(providerId)], binding);
  });

  test('ADR-012 7.1 F8 F10 INV-SEC-012 deferred revoke never reads credentials',
      () async {
    expect(
      await port.revokeWithCapability(binding),
      RevocationAck.acknowledged,
    );
    expect(tokenReads, 0);
    final request = adapter.requests.single;
    expect(request.path, '/auth/native/session/revoke');
    expect(request.method, 'POST');
    expect(request.data, {'sessionId': backendId, 'capability': 'opaque'});
    expect(request.followRedirects, isFalse);
    expect(
      request.headers.keys.map((key) => key.toLowerCase()),
      isNot(anyOf(contains('authorization'), contains('cookie'))),
    );
  });

  for (final response in [
    {'status': 'REVOKED', 'providerRevocation': 'PENDING'},
    {'status': 'REVOKED'},
    {'status': 'PENDING', 'providerRevocation': 'REVOKED'},
    {
      'success': false,
      'data': {'status': 'REVOKED'},
    },
    {'success': false, 'status': 'REVOKED', 'providerRevocation': 'REVOKED'},
    'malformed',
  ]) {
    test('ADR-012 7.1 F8 incomplete acknowledgement stays pending: $response',
        () async {
      adapter.body = response;
      expect(
        await port.revokeWithCapability(binding),
        RevocationAck.indeterminate,
      );
    });
  }

  for (final status in [204, 302, 400, 401, 429, 500, 503]) {
    test('ADR-012 7.1 F8 HTTP $status never acknowledges revocation', () async {
      adapter.status = status;
      expect(
        await port.revokeWithCapability(binding),
        RevocationAck.indeterminate,
      );
    });
  }

  test('ADR-012 7.1 F8 timeout and malformed binding preserve secure entry',
      () async {
    secure[revocationCapabilityKey(providerId)] = binding;
    adapter.fail = true;
    expect(await port.logoutCurrentSession(), RevocationAck.indeterminate);
    expect(
      await port.revokeWithCapability(binding),
      RevocationAck.indeterminate,
    );
    expect(
      await port.revokeWithCapability('not-json'),
      RevocationAck.indeterminate,
    );
    expect(secure[revocationCapabilityKey(providerId)], binding);
  });

  test('ADR-012 7.1 F10 malformed bind cannot overwrite existing capability',
      () async {
    secure[revocationCapabilityKey(providerId)] = binding;
    adapter.body = {'sessionId': 'invalid', 'revocationCapability': 'new'};
    expect(await port.bindCurrentSession(), isFalse);
    expect(secure[revocationCapabilityKey(providerId)], binding);
  });

  for (final baseUrl in [
    'https://api.example.test\n',
    'https://api.example.test\r\n',
  ]) {
    test('INV-SEC-012 ADR-012 7.1 a base URL with trailing whitespace sends '
        'nothing and never reaches the port as trusted', () async {
      // requireTrustedHttpsEndpoint (core/api/api_endpoint.dart) refuses the
      // value at startup; a second, weaker parser at the credential boundary
      // would instead resolve a host literal `api.example.test%0A` and send the
      // Bearer token or the revocation capability to it.
      final padded = HttpNativeLogoutPort(
        baseUrl: baseUrl,
        storage: appSecureStorage,
        accessToken: () async => token,
        adapterFactory: () => adapter,
      );
      expect(await padded.bindCurrentSession(), isFalse);
      expect(
        await padded.revokeWithCapability(binding),
        RevocationAck.indeterminate,
      );
      expect(adapter.requests, isEmpty);
    });
  }

  test('ADR-012 7.1 F10 the port contract exposes bind so the approved '
      'composition can issue a capability', () async {
    // nativeLogoutPortProvider is typed Provider<NativeLogoutPort>
    // (core/auth/auth_sign_out.dart:30-31); a bind ceremony that exists only on
    // the concrete class can never run through that override, so no capability
    // is issued and every logout stays indeterminate.
    final NativeLogoutPort port = HttpNativeLogoutPort(
      baseUrl: 'https://api.example.test',
      accessToken: () async => token,
      adapterFactory: () => adapter,
    );
    adapter.body = {
      'success': true,
      'data': {
        'sessionId': backendId,
        'revocationCapability': 'opaque',
      },
    };
    expect(await port.bindCurrentSession(), isTrue);
    expect(secure[revocationCapabilityKey(providerId)], binding);
    expect(await const UnbuiltNativeLogoutPort().bindCurrentSession(), isFalse);
  });

  test('ADR-012 section 2 rejects a second secure-storage policy at the '
      'credential boundary', () {
    // Keychain accessibility is part of the item query: a capability written
    // through a default (migratable, unlocked) adapter is invisible to the
    // coordinator's acknowledged delete and to the deferred flush, so it would
    // survive the custody purge. Fail closed instead of composing it.
    expect(
      () => HttpNativeLogoutPort(
        baseUrl: 'https://api.example.test',
        storage: const FlutterSecureStorage(),
        accessToken: () async => token,
        adapterFactory: () => adapter,
      ),
      throwsArgumentError,
    );
  });

  test('ADR-012 section 2 capability custody uses the shared appSecureStorage',
      () async {
    final port = HttpNativeLogoutPort(
      baseUrl: 'https://api.example.test',
      accessToken: () async => token,
      adapterFactory: () => adapter,
    );
    expect(port.storage, same(appSecureStorage));
    adapter.body = {
      'success': true,
      'data': {
        'sessionId': backendId,
        'revocationCapability': 'opaque',
      },
    };
    expect(await port.bindCurrentSession(), isTrue);
    expect(
      await appSecureStorage.read(key: revocationCapabilityKey(providerId)),
      binding,
    );
  });

  test(
      'INV-SEC-012 ADR-012 7.1 refuses insecure origin without sending capability',
      () async {
    final insecure = HttpNativeLogoutPort(
      baseUrl: 'http://api.example.test',
      storage: appSecureStorage,
      accessToken: () async => token,
      adapterFactory: () => adapter,
    );
    expect(
      await insecure.revokeWithCapability(binding),
      RevocationAck.indeterminate,
    );
    expect(adapter.requests, isEmpty);
  });
}
