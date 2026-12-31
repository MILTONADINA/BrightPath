import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:brightpath/core/api/api_client.dart';
import 'package:brightpath/core/auth/auth_service.dart';
import 'package:dio/dio.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show User;

/// The bodies the server really sends, shared with the backend spec that
/// produces them through the response interceptor.
Map<String, Object?> wireFixture() => jsonDecode(
      File('../../backend/src/notifications/notification-inbox.wire.json')
          .readAsStringSync(),
    ) as Map<String, Object?>;

ResponseBody jsonBody(Object? body, [int status = 200]) =>
    ResponseBody.fromString(
      jsonEncode(body),
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );

/// Records each request and answers it from [answer].
class StubTransport implements HttpClientAdapter {
  StubTransport(this.answer);

  Future<ResponseBody> Function(RequestOptions request) answer;
  final requests = <RequestOptions>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) {
    requests.add(options);
    return answer(options);
  }

  @override
  void close({bool force = false}) {}
}

Dio stubDio(StubTransport transport) =>
    Dio(BaseOptions(baseUrl: 'https://api.test/api/v1'))
      ..httpClientAdapter = transport;

/// The app's client over the stub, without the credential interceptor.
class StubApiClient extends ApiClient {
  StubApiClient(this.stub);

  final Dio stub;

  @override
  Dio get dio => stub;
}

AuthState signedIn(String userId, String tenantId, {String? organizationId}) =>
    AuthState(
      status: AuthStatus.authenticated,
      tenantId: tenantId,
      organizationId: organizationId,
      user: User(
        id: userId,
        appMetadata: const {},
        userMetadata: const {},
        aud: 'authenticated',
        createdAt: '2026-01-01T00:00:00Z',
      ),
    );

const signedOut = AuthState(status: AuthStatus.unauthenticated);

/// An auth notifier the test drives directly.
class TestSession extends AuthNotifier {
  TestSession(this.initial);

  final AuthState initial;

  @override
  AuthState build() => initial;

  set session(AuthState next) => state = next;
}
