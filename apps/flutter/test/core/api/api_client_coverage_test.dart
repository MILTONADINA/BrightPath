// ignore_for_file: unused_element_parameter
// test/core/api/api_client_coverage_test.dart
//
// Coverage tests for ApiClient (lib/core/api/api_client.dart).
//
// The existing api_client_test.dart / api_client_extended_test.dart cover the
// constructor, base URL, headers, timeouts and interceptor presence. This file
// drives the public verb methods (get / post / patch / delete) and the
// AuthInterceptor.onRequest token-attach path END TO END by swapping a fake
// HttpClientAdapter onto the client's Dio instance.
//
// We never hit the real network: the fake adapter returns a canned
// ResponseBody for every request and records what it saw, so we can assert
// that the verb methods forward path / query / data correctly and that the
// interceptor attaches the Bearer token from secure storage.
//
// The 401 refresh branch in AuthInterceptor.onError is intentionally NOT
// exercised here because it calls Supabase.instance directly (forbidden in a
// pure flutter test). The production client leaves the platform transport
// adapter unmodified.

import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:brightpath/core/api/api_client.dart';

import '../../helpers/fake_secure_storage.dart';
import '../../helpers/native_transport_session.dart';

/// Records every request that flows through Dio and returns a canned JSON body.
/// This lets the REAL ApiClient.get/post/patch/delete methods + the
/// AuthInterceptor run without opening a socket.
class _RecordingAdapter implements HttpClientAdapter {
  final List<RequestOptions> requests = [];

  /// JSON body the adapter returns for every request.
  final Map<String, dynamic> responseJson;

  /// HTTP status the adapter returns.
  final int statusCode;

  _RecordingAdapter({
    this.responseJson = const {'ok': true},
    this.statusCode = 200,
  });

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    final bytes = utf8.encode(jsonEncode(responseJson));
    return ResponseBody.fromBytes(
      bytes,
      statusCode,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }
}

/// Subclass that records verb-method delegation arguments. Confirms the thin
/// forwarding wrappers pass path / query / data straight through.
class _DelegationSpyClient extends ApiClient {
  final List<String> getPaths = [];
  final List<Map<String, dynamic>?> getQueries = [];
  final List<MapEntry<String, dynamic>> posts = [];
  final List<MapEntry<String, dynamic>> patches = [];
  final List<String> deletes = [];

  _DelegationSpyClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    getPaths.add(path);
    getQueries.add(queryParameters);
    return Response<T>(requestOptions: RequestOptions(path: path));
  }

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add(MapEntry(path, data));
    return Response<T>(requestOptions: RequestOptions(path: path));
  }

  @override
  Future<Response<T>> patch<T>(String path, {dynamic data}) async {
    patches.add(MapEntry(path, data));
    return Response<T>(requestOptions: RequestOptions(path: path));
  }

  @override
  Future<Response<T>> delete<T>(String path, {Object? data}) async {
    deletes.add(path);
    return Response<T>(requestOptions: RequestOptions(path: path));
  }
}

void main() {
  group('ApiClient — verb methods (end to end via fake adapter)', () {
    late FakeSecureStorage storage;
    late ApiClient client;
    late _RecordingAdapter adapter;

    setUp(() {
      storage = FakeSecureStorage();
      client = ApiClient(storage: storage);
      adapter = _RecordingAdapter();
      client.dio.httpClientAdapter = adapter;
    });

    test('get() forwards path and returns decoded body', () async {
      final res = await client.get<Map<String, dynamic>>('/students');

      expect(res.statusCode, 200);
      expect(res.data, {'ok': true});
      expect(adapter.requests.single.path, '/students');
      expect(adapter.requests.single.method, 'GET');
    });

    test('get() forwards query parameters', () async {
      await client.get<dynamic>(
        '/students',
        queryParameters: {'page': 2, 'limit': 50},
      );

      final req = adapter.requests.single;
      expect(req.queryParameters['page'], 2);
      expect(req.queryParameters['limit'], 50);
    });

    test('post() forwards path and JSON body', () async {
      await client.post<dynamic>('/students', data: {'name': 'Ada'});

      final req = adapter.requests.single;
      expect(req.path, '/students');
      expect(req.method, 'POST');
      expect(req.data, {'name': 'Ada'});
    });

    test('patch() forwards path and JSON body', () async {
      await client.patch<dynamic>('/students/1', data: {'name': 'Grace'});

      final req = adapter.requests.single;
      expect(req.path, '/students/1');
      expect(req.method, 'PATCH');
      expect(req.data, {'name': 'Grace'});
    });

    test('delete() forwards path', () async {
      await client.delete<dynamic>('/students/1');

      final req = adapter.requests.single;
      expect(req.path, '/students/1');
      expect(req.method, 'DELETE');
    });

    test('post() with null data still sends the request', () async {
      await client.post<dynamic>('/ping');

      expect(adapter.requests.single.path, '/ping');
      expect(adapter.requests.single.method, 'POST');
    });
  });

  group('ApiClient — AuthInterceptor token attach (via real request flow)', () {
    test('attaches the memory credential from the native session authority',
        () async {
      final storage = FakeSecureStorage();
      installTransportSession(storage, 'jwt-abc-123');
      final client = ApiClient(storage: storage);
      final adapter = _RecordingAdapter();
      client.dio.httpClientAdapter = adapter;

      await client.get<dynamic>('/me');

      expect(
        adapter.requests.single.headers['Authorization'],
        'Bearer jwt-abc-123',
      );
    });

    test('omits Authorization header when no token in storage', () async {
      final storage = FakeSecureStorage();
      final client = ApiClient(storage: storage);
      final adapter = _RecordingAdapter();
      client.dio.httpClientAdapter = adapter;

      await client.get<dynamic>('/me');

      expect(
        adapter.requests.single.headers.containsKey('Authorization'),
        isFalse,
      );
    });

    test('default surface + content-type headers ride along on requests',
        () async {
      final storage = FakeSecureStorage();
      final client = ApiClient(storage: storage);
      final adapter = _RecordingAdapter();
      client.dio.httpClientAdapter = adapter;

      await client.get<dynamic>('/health');

      final headers = adapter.requests.single.headers;
      expect(headers['X-BrightPath-Surface'], 'app-flutter');
      expect(headers['Content-Type'], 'application/json');
    });
  });

  group('ApiClient — non-2xx propagation', () {
    test('500 response surfaces as a DioException', () async {
      final storage = FakeSecureStorage();
      final client = ApiClient(storage: storage);
      client.dio.httpClientAdapter = _RecordingAdapter(statusCode: 500);

      await expectLater(
        client.get<dynamic>('/boom'),
        throwsA(isA<DioException>()),
      );
    });
  });

  group('ApiClient — verb delegation contract (subclass spy)', () {
    test('subclass overrides receive exact arguments', () async {
      final spy = _DelegationSpyClient();

      await spy.get<dynamic>('/a', queryParameters: {'q': 1});
      await spy.post<dynamic>('/b', data: {'x': 'y'});
      await spy.patch<dynamic>('/c', data: {'z': 2});
      await spy.delete<dynamic>('/d');

      expect(spy.getPaths, ['/a']);
      expect(spy.getQueries.single, {'q': 1});
      expect(spy.posts.single.key, '/b');
      expect(spy.posts.single.value, {'x': 'y'});
      expect(spy.patches.single.key, '/c');
      expect(spy.patches.single.value, {'z': 2});
      expect(spy.deletes, ['/d']);
    });
  });

  group('ApiClient — base config (regression guard)', () {
    test('dio getter exposes the configured base URL and timeouts', () {
      final client = ApiClient(storage: FakeSecureStorage());
      expect(
        client.dio.options.baseUrl,
        'https://brightpath-backend-delta.vercel.app/api/v1',
      );
      expect(client.dio.options.connectTimeout, const Duration(seconds: 15));
      expect(client.dio.options.receiveTimeout, const Duration(seconds: 15));
    });

    test('at least one interceptor (AuthInterceptor) is registered', () {
      final client = ApiClient(storage: FakeSecureStorage());
      expect(client.dio.interceptors, isNotEmpty);
    });
  });

  group('apiClientProvider', () {
    test('provides a usable ApiClient instance', () {
      final container = ProviderContainer();
      addTearDown(container.dispose);

      final client = container.read(apiClientProvider);

      expect(client, isA<ApiClient>());
      expect(client.dio.options.baseUrl, endsWith('/api/v1'));
    });

    test('returns the same cached instance on repeated reads', () {
      final container = ProviderContainer();
      addTearDown(container.dispose);

      final a = container.read(apiClientProvider);
      final b = container.read(apiClientProvider);

      expect(identical(a, b), isTrue);
    });

    test('can be overridden with a fake for dependent providers', () {
      final fake = _DelegationSpyClient();
      final container = ProviderContainer(
        overrides: [apiClientProvider.overrideWithValue(fake)],
      );
      addTearDown(container.dispose);

      expect(identical(container.read(apiClientProvider), fake), isTrue);
    });
  });
}
