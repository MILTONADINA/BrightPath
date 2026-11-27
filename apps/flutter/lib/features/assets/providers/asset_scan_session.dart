import 'package:flutter/foundation.dart';

import '../data/asset_custody_snapshot.dart';
import '../data/asset_journeys_repository.dart';
import '../data/asset_scan_batch_bounds.dart';
import '../domain/asset_release_admission.dart' show assetNotYetApplied;
import '../models/asset_scan_intent.dart';
import 'asset_providers.dart';

/// One capture on the scanner screen.
class CapturedScan {
  CapturedScan({
    required this.identityHint,
    required this.sequence,
    this.intent,
  });

  final String identityHint;
  final int sequence;

  /// Null when the device knows no custody version for this identity: the
  /// capture is an identity hint only and is never sent.
  final AssetScanIntent? intent;
  AssetScanItemResult? result;

  bool get isSendable => intent != null && result == null;
}

enum AssetCaptureRejection { empty, tooLong, badQuantity, full }

/// Screen-scoped scan session. Captures live in memory only: the durable
/// encrypted queue is owned by the native offline features (FR-014), so this
/// class is not a generic queue and replays nothing on its own.
class AssetScanSession extends ChangeNotifier {
  AssetScanSession({
    required this.scope,
    required this.deviceId,
    required this.snapshot,
    required this.repository,
    required this.newId,
    required this.clock,
  });

  final AssetActorScope scope;
  final String deviceId;
  final AssetCustodySnapshot snapshot;
  final AssetJourneysRepository repository;
  final String Function() newId;
  final DateTime Function() clock;

  final List<CapturedScan> _captures = <CapturedScan>[];
  int _nextSequence = 0;
  bool _submitting = false;
  String _announcement = '';
  String? _batchKey;
  List<int> _batchSequences = const <int>[];

  List<CapturedScan> get captures => List.unmodifiable(_captures);
  bool get submitting => _submitting;
  String get announcement => _announcement;
  int get sendableCount => _captures.where((c) => c.isSendable).length;

  /// Records a capture. Returns a rejection, or null when captured.
  AssetCaptureRejection? capture(String rawHint, {String quantity = '1'}) {
    final hint = rawHint.trim();
    if (hint.isEmpty) return AssetCaptureRejection.empty;
    if (hint.length > 255) return AssetCaptureRejection.tooLong;
    if (!assetQuantityPattern.hasMatch(quantity)) {
      return AssetCaptureRejection.badQuantity;
    }
    if (_captures.length >= assetScanBatchMaxItems) {
      return AssetCaptureRejection.full;
    }
    final known = snapshot.lookup(hint);
    final sequence = _nextSequence++;
    final intent = known == null
        ? null
        : AssetScanIntent(
            principalId: scope.principalId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            deviceId: deviceId,
            deviceSequence: sequence,
            assetId: known.assetId,
            identityHint: hint,
            baseVersion: known.custodyVersion,
            quantity: quantity,
            unit: known.unit,
            capturedAt: clock(),
          );
    _captures.add(
      CapturedScan(identityHint: hint, sequence: sequence, intent: intent),
    );
    _announcement = intent == null
        ? 'Captured $hint. Unknown on this device - not sent.'
        : 'Captured $hint. $assetNotYetApplied.';
    notifyListeners();
    return null;
  }

  /// Sends every unsent capture as one bounded batch. The idempotency key is
  /// reused while the same captures are resent after a lost response.
  Future<void> submit() async {
    if (_submitting) return;
    final pending = _captures.where((c) => c.isSendable).toList();
    if (pending.isEmpty) return;
    final sequences = pending.map((c) => c.sequence).toList();
    if (_batchKey == null || !listEquals(sequences, _batchSequences)) {
      _batchKey = newId();
      _batchSequences = sequences;
    }
    _submitting = true;
    _announcement = 'Sending ${pending.length} scans';
    notifyListeners();
    AssetScanSubmitOutcome outcome;
    try {
      outcome = await repository.submitScanBatch(
        organizationId: scope.organizationId,
        intents: pending.map((c) => c.intent!).toList(),
        idempotencyKey: _batchKey!,
      );
    } on AssetScanBatchTooLarge {
      outcome = const AssetScanRefused('ASSET.SCAN.BATCH_TOO_LARGE');
    }
    _submitting = false;
    _announcement = _apply(outcome);
    notifyListeners();
  }

  String _apply(AssetScanSubmitOutcome outcome) {
    switch (outcome) {
      case AssetScanSubmitted(:final results):
        final bySeq = {for (final r in results) r.deviceSequence: r};
        for (final capture in _captures) {
          final r = bySeq[capture.sequence];
          if (r != null && capture.isSendable) capture.result = r;
        }
        _batchKey = null;
        final applied = results
            .where((r) => r.code == AssetScanResultCode.applied)
            .length;
        return '$applied of ${results.length} applied. '
            '${results.length - applied} not applied.';
      case AssetScanIndeterminate():
        return 'No answer from the server. Nothing is assumed applied; '
            'sending again is safe.';
      case AssetScanRefused(:final code):
        return isAssetOperationDisabledCode(code)
            ? 'Not available in this release. Nothing was applied.'
            : 'The server refused the scans. Nothing was applied.';
    }
  }
}
