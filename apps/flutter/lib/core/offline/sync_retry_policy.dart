import 'dart:io' show HttpDate, SocketException;
import 'package:dio/dio.dart';

import 'sync_operation.dart';

/// Retry/backoff policy for the offline sync drain. Extracted from SyncService
/// so the service stays under the file-size budget and the policy is unit-
/// testable in isolation.
class SyncRetryPolicy {
  const SyncRetryPolicy._();

  static const connectivityBackoff = Duration(seconds: 30);

  /// Exponential backoff delay in milliseconds.
  /// Attempt 0: immediate, 1: 30s, 2: 2min, 3: 10min, 4+: 30min cap.
  static int backoffDelay(int retries) {
    const delays = [0, 30000, 120000, 600000, 1800000];
    return retries < delays.length ? delays[retries] : delays.last;
  }

  /// Resolve the latest standard or named Retry-After value. Nest throttler
  /// emits one header per configured tier (for example Retry-After-long), and
  /// all active tiers must have expired before this owner resumes replay.
  static int? retryAfterAt(Headers headers, {DateTime? now}) {
    final base = now ?? DateTime.now();
    int? latest;
    for (final entry in headers.map.entries) {
      final name = entry.key.toLowerCase();
      if (name != 'retry-after' && !name.startsWith('retry-after-')) continue;
      for (final value in entry.value) {
        final candidate = _parseRetryAfter(value, base);
        if (candidate != null && (latest == null || candidate > latest)) {
          latest = candidate;
        }
      }
    }
    return latest;
  }

  static int? _parseRetryAfter(String raw, DateTime base) {
    final value = raw.trim();
    final seconds =
        RegExp(r'^\d+$').hasMatch(value) ? int.tryParse(value) : null;
    if (seconds != null) {
      const maxDurationSeconds =
          0x7fffffffffffffff ~/ Duration.microsecondsPerSecond;
      if (seconds > maxDurationSeconds) return null;
      try {
        return base.add(Duration(seconds: seconds)).millisecondsSinceEpoch;
      } catch (_) {
        return null; // Untrusted header exceeded DateTime's supported range.
      }
    }
    try {
      return HttpDate.parse(value).millisecondsSinceEpoch;
    } catch (_) {
      return null;
    }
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

  /// A corrected backward wall clock must release a short connectivity delay,
  /// not wedge the queue behind a now-implausible future timestamp.
  static bool connectivityBackoffActive(SyncOperation operation, int now) {
    final deadline = operation.connectivityRetryNotBeforeAt;
    if (deadline == null || deadline <= now) return false;
    final observedAt = operation.lastAttemptAt;
    return observedAt == null || observedAt <= now;
  }
}
