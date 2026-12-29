part of 'sync_queue.dart';

/// Durable payload, failure and attempt transitions kept outside the capped
/// manager source.
extension SyncQueuePayloadOps on SyncQueueManager {
  /// R68: durable replay CHECKPOINT — merge [patch] into a queued op's `data` so
  /// the upload replay resumes from the confirmed fileId instead of re-uploading.
  Future<void> patchData(String id, Map<String, dynamic> patch) async {
    await _mutate((q) => SyncQueueStateMutations.patchData(q, id, patch));
  }

  /// Feature 26 FR-012: drop a legacy record's signed capability, its expiry
  /// and the server-selected object key. A client queue must not retain an
  /// authority-bearing URL, and a merge-only patch can never remove one.
  Future<void> removeDataKeys(String id, Iterable<String> keys) async {
    await _mutate((q) => SyncQueueStateMutations.removeDataKeys(q, id, keys));
  }

  /// Record a failed drain attempt. [permanent] (R4-44) sends a non-retryable op
  /// straight to `failed` so a lost upload surfaces, not drops.
  Future<void> markFailed(
    String id,
    String error, {
    bool permanent = false,
  }) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    await _mutate(
      (q) => SyncQueueStateMutations.markFailed(
        q,
        id,
        error,
        maxRetries: SyncQueueManager.maxRetries,
        permanent: permanent,
        now: now,
      ),
    );
  }

  /// Holds a row for review, with the [server] version it was refused against
  /// (null when the refusal named none).
  Future<void> markConflicted(
    String id,
    String reason, {
    Map<String, dynamic> dataPatch = const {},
    ServerVersion? server,
  }) async {
    await _mutate((q) {
      SyncQueueStateMutations.markConflicted(
        q,
        id,
        reason,
        dataPatch: dataPatch,
      );
      holdAgainst(q, id, server);
    });
  }

  /// F-007: record a connectivity-failure attempt that did NOT consume the retry
  /// budget. Reverts syncing→pending and re-anchors backoff without a retry bump.
  Future<void> touchAttempt(String id, [String? note]) async {
    final now = DateTime.now().millisecondsSinceEpoch;
    await _mutate(
      (q) => SyncQueueStateMutations.touchAttempt(q, id, now, note),
    );
  }
}
