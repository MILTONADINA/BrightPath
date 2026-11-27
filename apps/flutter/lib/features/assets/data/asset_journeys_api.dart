import 'package:dio/dio.dart';

import '../../../core/api/api_client.dart';
import '../models/asset_handover_ack.dart';
import '../models/asset_scan_intent.dart';
import 'asset_journeys_repository.dart';
import 'asset_scan_batch_bounds.dart';

/// [AssetJourneysRepository] over the app's authenticated [ApiClient] Dio
/// (auth interceptor, TLS policy, timeouts). All business data goes through
/// NestJS; Supabase is never called directly.
class AssetJourneysApi implements AssetJourneysRepository {
  const AssetJourneysApi(this._api);

  final ApiClient _api;

  @override
  Future<AssetScanSubmitOutcome> submitScanBatch({
    required String organizationId,
    required List<AssetScanIntent> intents,
    required String idempotencyKey,
  }) async {
    final body = buildAssetScanBatchBody(organizationId, intents);
    try {
      final response = await _api.dio.post<dynamic>(
        '/assets/scan-intents',
        data: body,
        options: Options(headers: {'Idempotency-Key': idempotencyKey}),
      );
      final data = response.data;
      final raw = data is Map ? data['results'] : null;
      if (raw is! List) return const AssetScanIndeterminate();
      final results = <AssetScanItemResult>[];
      for (final entry in raw) {
        final parsed = AssetScanItemResult.fromJson(entry);
        if (parsed != null) results.add(parsed);
      }
      return AssetScanSubmitted(results);
    } on DioException catch (error) {
      if (error.response == null) return const AssetScanIndeterminate();
      return AssetScanRefused(assetErrorCode(error));
    }
  }

  @override
  Future<HandoverAckOutcome> acknowledgeHandover({
    required String handoverId,
    required String organizationId,
    required String intentId,
  }) async {
    try {
      await _api.dio.post<dynamic>(
        '/assets/handovers/${Uri.encodeComponent(handoverId)}/acknowledgement',
        data: <String, Object>{
          'organizationId': organizationId,
          'intent_id': intentId,
        },
        options: Options(headers: {'Idempotency-Key': intentId}),
      );
      return const HandoverAckOutcome(HandoverAckStatus.acknowledged);
    } on DioException catch (error) {
      if (error.response == null) {
        return const HandoverAckOutcome(HandoverAckStatus.indeterminate);
      }
      final code = assetErrorCode(error);
      return HandoverAckOutcome(handoverStatusForCode(code), code: code);
    }
  }
}

/// Maps a server error code to an acknowledgement state. Clients discriminate
/// by `code`, never by HTTP status; an unknown code is a plain failure.
HandoverAckStatus handoverStatusForCode(String? code) {
  if (isAssetOperationDisabledCode(code)) return HandoverAckStatus.disabled;
  switch (code) {
    case 'ASSET.HANDOVER.EXPIRED':
      return HandoverAckStatus.expired;
    case 'ASSET.HANDOVER.CONFLICT':
      return HandoverAckStatus.conflict;
    case 'ASSET.HANDOVER.NOT_RECIPIENT':
      return HandoverAckStatus.notRecipient;
    default:
      return HandoverAckStatus.failed;
  }
}

/// Reads `error.code` or top-level `code` from a DomainException body.
String? assetErrorCode(DioException error) {
  final data = error.response?.data;
  if (data is! Map) return null;
  final nested = data['error'];
  if (nested is Map && nested['code'] is String) {
    return nested['code'] as String;
  }
  return data['code'] is String ? data['code'] as String : null;
}
