import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../core/api/api_client.dart';
import 'sync_conflict_models.dart';

/// One resolution decision. Reused unchanged across retries of the same
/// decision so a timeout replay is idempotent on the server.
class SyncConflictResolutionIntent {
  const SyncConflictResolutionIntent({
    required this.conflictId,
    required this.resolutionVersion,
    required this.action,
    required this.intentId,
    required this.idempotencyKey,
  });

  factory SyncConflictResolutionIntent.create({
    required String conflictId,
    required int resolutionVersion,
    required SyncConflictAction action,
  }) {
    const uuid = Uuid();
    return SyncConflictResolutionIntent(
      conflictId: conflictId,
      resolutionVersion: resolutionVersion,
      action: action,
      intentId: uuid.v4(),
      idempotencyKey: 'sync-conflict:${uuid.v4()}',
    );
  }

  final String conflictId;
  final int resolutionVersion;
  final SyncConflictAction action;
  final String intentId;
  final String idempotencyKey;

  bool matches(String id, int version, SyncConflictAction a) =>
      conflictId == id && resolutionVersion == version && action == a;

  Map<String, Object> toJson() => {
        'resolution_version': resolutionVersion,
        'intent_id': intentId,
        'idempotency_key': idempotencyKey,
        'action': action.wire,
      };
}

/// NestJS client for the FR-021 conflict routes. The server re-authorizes the
/// resolver for the underlying operation now; this client only carries the
/// decision and the compare-and-set version.
class SyncConflictApi {
  SyncConflictApi(this._client);

  final ApiClient _client;

  Future<SyncConflictView?> fetch(String conflictId) async {
    final response = await _client.get<Object?>(
      '/sync/conflicts/${Uri.encodeComponent(conflictId)}',
    );
    return SyncConflictView.tryParse(response.data);
  }

  Future<SyncConflictResolveOutcome> resolve(
    SyncConflictResolutionIntent intent,
  ) async {
    try {
      final response = await _client.dio.post<Object?>(
        '/sync/conflicts/${Uri.encodeComponent(intent.conflictId)}/resolution',
        data: intent.toJson(),
        options: Options(headers: {'Idempotency-Key': intent.idempotencyKey}),
      );
      final body = response.data;
      // The server states a resolution never publishes; anything else is not
      // accepted as a success the UI may report.
      if (body is Map && body['published'] == false) {
        return SyncConflictResolveOutcome.resolved;
      }
      return SyncConflictResolveOutcome.notRecorded;
    } on DioException catch (error) {
      return switch (error.response?.statusCode) {
        409 => SyncConflictResolveOutcome.stale,
        403 => SyncConflictResolveOutcome.forbidden,
        404 => SyncConflictResolveOutcome.notFound,
        _ => SyncConflictResolveOutcome.notRecorded,
      };
    }
  }
}

final syncConflictApiProvider = Provider<SyncConflictApi>(
  (ref) => SyncConflictApi(ref.watch(apiClientProvider)),
);

final syncConflictProvider =
    FutureProvider.autoDispose.family<SyncConflictView?, String>(
  (ref, conflictId) => ref.watch(syncConflictApiProvider).fetch(conflictId),
);
