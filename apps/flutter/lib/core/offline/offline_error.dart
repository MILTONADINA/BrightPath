import 'dart:io' show SocketException;
import 'package:dio/dio.dart';

/// True when [error] means the device could not reach the API.
///
/// Only connectivity and timeout failures qualify. Serving cached data for a
/// real HTTP response (for example, 401 or 500) would hide an auth/server
/// problem behind stale content and make Retry appear to succeed.
bool isOfflineDioError(Object error) =>
    error is DioException && isOfflineDioException(error);

/// The single definition of "the request never got an answer from the server",
/// shared by the offline READ fallbacks and by the write/replay policies
/// (`SyncRetryPolicy.isConnectivityError`, `isOfflineSendError`). Read and
/// write must agree: a failure that keeps a write queued must also be allowed
/// to serve the cache.
///
/// `DioExceptionType.unknown` carrying a `SocketException` counts. Dio's IO
/// adapter converts a `SocketException` into a typed `connectionError` only
/// while opening the connection and setting headers; one raised at or after
/// `request.close()` — a mid-response reset, the common 3G handover / carrier
/// RST failure — escapes that handler and is wrapped by
/// `DioMixin.assureDioException` into a bare `DioException` whose `type`
/// defaults to `unknown`.
bool isOfflineDioException(DioException error) {
  // Got an HTTP response → a real result, not an unreachable API.
  if (error.response != null) {
    return false;
  }
  switch (error.type) {
    case DioExceptionType.connectionError:
    case DioExceptionType.connectionTimeout:
    case DioExceptionType.sendTimeout:
    case DioExceptionType.receiveTimeout:
      return true;
    case DioExceptionType.unknown:
      return error.error is SocketException;
    default:
      return false;
  }
}
