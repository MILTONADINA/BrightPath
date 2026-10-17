import 'dart:io' show SocketException;

import 'package:brightpath/core/offline/offline_error.dart';
import 'package:brightpath/core/offline/sync_retry_policy.dart';
import 'package:brightpath/features/messaging/data/message_offline_queue.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

DioException _dio(
  DioExceptionType type, {
  Object? error,
  Response<dynamic>? response,
}) =>
    DioException(
      requestOptions: RequestOptions(path: '/students'),
      type: type,
      error: error,
      response: response,
    );

void main() {
  test('a mid-response socket drop counts as offline, not as an answer', () {
    // Dio types a SocketException only while opening the connection; one raised
    // at or after request.close() arrives as a bare `unknown`.
    final reset = _dio(
      DioExceptionType.unknown,
      error: const SocketException('Connection reset by peer'),
    );

    expect(isOfflineDioError(reset), isTrue);
    expect(isOfflineDioException(reset), isTrue);
  });

  test('unknown failures that are not socket drops are real failures', () {
    expect(
      isOfflineDioError(
        _dio(DioExceptionType.unknown, error: const FormatException('bad')),
      ),
      isFalse,
    );
    expect(isOfflineDioError(_dio(DioExceptionType.unknown)), isFalse);
    expect(isOfflineDioError(Exception('other')), isFalse);
  });

  test('connectivity and timeout types qualify, a server answer does not', () {
    for (final type in [
      DioExceptionType.connectionError,
      DioExceptionType.connectionTimeout,
      DioExceptionType.sendTimeout,
      DioExceptionType.receiveTimeout,
    ]) {
      expect(isOfflineDioError(_dio(type)), isTrue, reason: '$type');
    }
    expect(isOfflineDioError(_dio(DioExceptionType.badResponse)), isFalse);
    expect(isOfflineDioError(_dio(DioExceptionType.cancel)), isFalse);
  });

  test('an HTTP response present means the server answered', () {
    // Cached content must never mask a 401/500 — Retry would appear to succeed.
    expect(
      isOfflineDioError(
        _dio(
          DioExceptionType.connectionError,
          response: Response<dynamic>(
            requestOptions: RequestOptions(path: '/students'),
            statusCode: 500,
          ),
        ),
      ),
      isFalse,
    );
  });

  test('read fallback and write replay agree on what "unreachable" means', () {
    final cases = [
      _dio(
        DioExceptionType.unknown,
        error: const SocketException('Connection reset by peer'),
      ),
      _dio(DioExceptionType.connectionError),
      _dio(DioExceptionType.sendTimeout),
      _dio(DioExceptionType.receiveTimeout),
      _dio(DioExceptionType.unknown, error: const FormatException('bad')),
      _dio(DioExceptionType.badResponse),
    ];
    for (final e in cases) {
      final read = isOfflineDioError(e);
      expect(SyncRetryPolicy.isConnectivityError(e), read, reason: '${e.type}');
      expect(isOfflineSendError(e), read, reason: '${e.type}');
    }
  });
}
