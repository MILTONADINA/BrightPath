import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'pull_partition.dart';
import 'retained_report.dart';
import 'sync_api_error.dart';

/// Result of opening a retained report (FR-005).
class RetainedReportResult {
  const RetainedReportResult.visible(RetainedReportCopy this.copy, this.offline)
      : lockReason = null;
  const RetainedReportResult.locked(String this.lockReason)
      : copy = null,
        offline = false;

  final RetainedReportCopy? copy;
  final String? lockReason;

  /// Shown from the local copy without a server read in this call.
  final bool offline;
  bool get isVisible => copy != null;
}

/// Reads GET /sync/retained-reports/:reportId and keeps the metadata copy in
/// platform secure storage, keyed by the active partition so another
/// principal, tenant, school or profile can never read it. It never calls any
/// renewal endpoint; a revoked, expired or unknown report purges the copy.
class RetainedReportClient {
  RetainedReportClient({
    required this.get,
    required this.storage,
    required this.fence,
    required this.profileEnabled,
    DateTime Function()? wallClock,
  }) : _wall = wallClock ?? DateTime.now;

  final Future<Response<dynamic>> Function(String path) get;
  final FlutterSecureStorage storage;
  final PartitionFence fence;
  final bool profileEnabled;
  final DateTime Function() _wall;

  static const _prefix = 'bp_retained_report_v1';
  static final _uuid = RegExp(
    r'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$',
  );

  String _key(PullPartition p, String reportId) =>
      '$_prefix|${base64Url.encode(utf8.encode(p.key))}|$reportId';

  Future<RetainedReportResult> open(
    PullPartition partition,
    String reportId, {
    required bool online,
  }) async {
    if (!profileEnabled) {
      return const RetainedReportResult.locked('PROFILE_DISABLED');
    }
    if (!_uuid.hasMatch(reportId)) {
      return const RetainedReportResult.locked('INVALID_REPORT_ID');
    }
    if (!fence.isActive(partition)) {
      return const RetainedReportResult.locked('PARTITION_FENCED');
    }
    final key = _key(partition, reportId);
    final local = await _readLocal(key);
    if (online) {
      final generation = fence.generation;
      try {
        final res = await get('/sync/retained-reports/$reportId');
        if (!fence.isActive(partition, atGeneration: generation)) {
          return const RetainedReportResult.locked('PARTITION_FENCED');
        }
        final fresh =
            RetainedReportCopy.fromServer(unwrapSuccess(res.data), _wall());
        if (fresh == null || fresh.reportId != reportId) {
          await storage.delete(key: key);
          return const RetainedReportResult.locked('REPORT_UNREADABLE');
        }
        final merged = local == null ? fresh : local.mergeNarrowing(fresh);
        return await _showOrPurge(key, merged, offline: false);
      } on DioException catch (e) {
        final error = SyncApiError.fromDio(e);
        if (!error.isConnectivity) {
          // Authenticated observation: revoked (403), expired (410) or gone
          // (404) all purge the local copy now.
          await storage.delete(key: key);
          return RetainedReportResult.locked(error.code ?? 'REPORT_LOCKED');
        }
      }
    }
    if (local == null) {
      return const RetainedReportResult.locked('NOT_RETAINED');
    }
    return _showOrPurge(key, local, offline: true);
  }

  Future<RetainedReportResult> _showOrPurge(
    String key,
    RetainedReportCopy copy, {
    required bool offline,
  }) async {
    final reason = retainedReportLockReason(copy, _wall());
    if (reason != null) {
      await storage.delete(key: key);
      return RetainedReportResult.locked(reason);
    }
    final seen = copy.seen(_wall());
    await storage.write(key: key, value: jsonEncode(seen.toJson()));
    return RetainedReportResult.visible(seen, offline);
  }

  Future<RetainedReportCopy?> _readLocal(String key) async {
    final raw = await storage.read(key: key);
    if (raw == null) return null;
    try {
      return RetainedReportCopy.fromStored(jsonDecode(raw));
    } on FormatException {
      await storage.delete(key: key);
      return null;
    }
  }
}
