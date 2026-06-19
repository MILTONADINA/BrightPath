import 'dart:io' show SocketException;
import 'package:dio/dio.dart';

/// Retry/backoff policy for the offline sync drain. Extracted from SyncService
/// so the service stays under the file-size budget and the policy is unit-
/// testable in isolation.
class SyncRetryPolicy {
  const SyncRetryPolicy._();

  /// Exponential backoff delay in milliseconds.
  /// Attempt 0: immediate, 1: 30s, 2: 2min, 3: 10min, 4+: 30min cap.
  static int backoffDelay(int retries) {
    const delays = [0, 30000, 120000, 600000, 1800000];
    return retries < delays.length ? delays[retries] : delays.last;
  }

  /// True for Dio errors caused by lack of connectivity (no server response).
  /// F-007: these are NOT per-op failures — the op never reached the server —
  /// so they must not consume the op's retry budget.
  static bool isConnectivityError(DioException e) {
    if (e.response != null) return false; // got an HTTP response → real result
    switch (e.type) {
      case DioExceptionType.connectionError:
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
        return true;
      case DioExceptionType.unknown:
        return e.error is SocketException;
      default:
        return false;
    }
  }
}
