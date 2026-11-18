// test/helpers/fake_api_clients.dart
//
// Fake ApiClient subclasses backed by FakeSecureStorage so no platform
// channel, network socket, or Supabase call is ever touched in tests.

import 'dart:async';

import 'package:dio/dio.dart';

import 'package:brightpath/core/api/api_client.dart';

import 'fake_secure_storage.dart';

/// Fake ApiClient with a canned GET response. Records every call so tests can
/// assert on path + query parameters; optionally throws instead.
class CannedGetApiClient extends ApiClient {
  /// The raw body handed back as `Response.data` (envelope map, bare list, …).
  dynamic responseData;

  /// When non-null, `get()` throws this instead of answering.
  Object? throwOnGet;

  final List<({String path, Map<String, dynamic>? query})> getCalls = [];

  CannedGetApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> get<T>(
    String path, {
    Map<String, dynamic>? queryParameters,
  }) async {
    getCalls.add((path: path, query: queryParameters));
    final t = throwOnGet;
    if (t != null) throw t;
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
      data: responseData as T?,
    );
  }
}

/// Fake ApiClient that records every POST and optionally throws or waits on a
/// [gate] (to observe in-flight UI states like a "Saving..." spinner).
class RecordingPostApiClient extends ApiClient {
  final List<({String path, dynamic data})> posts = [];
  bool shouldThrow = false;

  /// When set, `post()` awaits this before returning so tests can observe the
  /// in-flight state, then complete it to let the save finish.
  Completer<void>? gate;

  RecordingPostApiClient() : super(storage: FakeSecureStorage());

  @override
  Future<Response<T>> post<T>(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    posts.add((path: path, data: data));
    final g = gate;
    if (g != null) await g.future;
    if (shouldThrow) {
      // R9-22: the save services fall back to the offline queue ONLY on a
      // genuine connectivity drop (a 4xx/5xx badResponse now surfaces as a real
      // error instead of being poison-queued). Model a connectivity error so
      // `shouldThrow` exercises the queue-offline path its consumers assert.
      throw DioException(
        requestOptions: RequestOptions(path: path),
        type: DioExceptionType.connectionError,
        message: 'network error',
      );
    }
    return Response<T>(
      requestOptions: RequestOptions(path: path),
      statusCode: 200,
    );
  }
}
