import 'package:dio/dio.dart';

import '../sync_retry_policy.dart';
import 'intent_partition.dart';
import 'intent_record.dart';
import 'intent_store.dart' show intentBatchRefusedCode;
import 'intent_wire_results.dart';

/// Reply to one batch send.
sealed class IntentBatchReply {
  const IntentBatchReply();
}

/// The request reached the server (or may have): one typed outcome per item.
final class IntentBatchDelivered extends IntentBatchReply {
  final List<IntentItemOutcome> outcomes;
  const IntentBatchDelivered(this.outcomes);
}

/// Provably no effect (no connection, refused before the handler, 401, 429):
/// the intents return to their prior dispatchable state untouched.
final class IntentBatchNotDelivered extends IntentBatchReply {
  final int? retryNotBeforeAt;
  const IntentBatchNotDelivered([this.retryNotBeforeAt]);
}

/// Wire boundary for the per-operation send contract.
abstract interface class IntentTransport {
  Future<IntentBatchReply> submitBatch(
    IntentPartition partition,
    List<OperationIntent> intents,
  );

  Future<IntentStatusAnswer> status(IntentPartition partition, String intentId);
}

/// Dio implementation of `POST /sync/operations/batch` and
/// `GET /sync/operations/:intentId/status`.
///
/// Stopgap until the mobile OpenAPI projection (`brightpath_mobile_api`)
/// carries the sync operations: it is the only hand-written wire adapter for
/// them and must be replaced by the generated client when it exists. The
/// session scope travels in the replay headers only; the body never names a
/// tenant, school or principal. No request id is generated or read here, so
/// a transport request id can never become an intent's identity.
final class DioIntentTransport implements IntentTransport {
  final Dio _dio;
  final DateTime Function() _clock;

  DioIntentTransport(this._dio, {DateTime Function()? clock})
      : _clock = clock ?? DateTime.now;

  Options _scoped(IntentPartition partition) => Options(
        headers: {
          'X-Tenant-ID': partition.tenantId,
          'X-Sync-User-ID': partition.principalId,
        },
      );

  @override
  Future<IntentBatchReply> submitBatch(
    IntentPartition partition,
    List<OperationIntent> intents,
  ) async {
    final ids = [for (final intent in intents) intent.intentId];
    try {
      final response = await _dio.post<Object?>(
        '/sync/operations/batch',
        data: {
          'items': [for (final intent in intents) intent.toWire()],
        },
        options: _scoped(partition),
      );
      return IntentBatchDelivered(parseBatchOutcomes(response.data, ids));
    } on DioException catch (error) {
      return _classify(error, ids);
    }
  }

  IntentBatchReply _classify(DioException error, List<String> ids) {
    switch (error.type) {
      case DioExceptionType.connectionError:
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.badCertificate:
        return IntentBatchNotDelivered(
          _clock().millisecondsSinceEpoch + 30000,
        );
      case DioExceptionType.badResponse:
        return _classifyStatus(error.response, ids);
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.transformTimeout:
      case DioExceptionType.cancel:
      case DioExceptionType.unknown:
        // The request may have been applied: resolve by status only.
        return IntentBatchDelivered(_all(ids, IntentState.indeterminate));
    }
  }

  IntentBatchReply _classifyStatus(
    Response<dynamic>? response,
    List<String> ids,
  ) {
    final status = response?.statusCode ?? 0;
    if (status == 401) return const IntentBatchNotDelivered();
    if (status == 429) {
      final retryAt = response == null
          ? null
          : SyncRetryPolicy.retryAfterAt(response.headers, now: _clock());
      return IntentBatchNotDelivered(
        retryAt ?? _clock().millisecondsSinceEpoch + 60000,
      );
    }
    // Guards and the validation pipe run before the handler: no effect.
    if (status == 403) {
      return IntentBatchDelivered(_all(ids, IntentState.unauthorized));
    }
    if (status == 404 || status == 405 || status == 410) {
      return IntentBatchDelivered(_all(ids, IntentState.unsupportedVersion));
    }
    if (status == 400 || status == 413 || status == 422) {
      return IntentBatchDelivered(
        _all(ids, IntentState.rejected, intentBatchRefusedCode),
      );
    }
    return IntentBatchDelivered(_all(ids, IntentState.indeterminate));
  }

  List<IntentItemOutcome> _all(
    List<String> ids,
    IntentState state, [
    String? code,
  ]) =>
      [for (final id in ids) IntentItemOutcome(id, state, code)];

  @override
  Future<IntentStatusAnswer> status(
    IntentPartition partition,
    String intentId,
  ) async {
    try {
      final response = await _dio.get<Object?>(
        '/sync/operations/$intentId/status',
        options: _scoped(partition),
      );
      return parseStatusAnswer(response.data, intentId);
    } on DioException catch (error) {
      if (error.type == DioExceptionType.badResponse &&
          error.response?.statusCode == 404) {
        return const IntentStatusNotFound();
      }
      return const IntentStatusUnreadable();
    }
  }
}
