import 'package:dio/dio.dart';

/// True when [error] means the device could not reach the API.
///
/// Only connectivity and timeout failures qualify. Serving cached data for a
/// real HTTP response (for example, 401 or 500) would hide an auth/server
/// problem behind stale content and make Retry appear to succeed.
bool isOfflineDioError(Object error) =>
    error is DioException &&
    (error.type == DioExceptionType.connectionError ||
        error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.receiveTimeout);
