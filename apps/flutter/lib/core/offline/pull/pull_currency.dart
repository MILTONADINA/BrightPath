import 'pull_partition.dart';
import 'pull_stores.dart';
import 'sync_api_error.dart';

/// The cursor a pull resumes from; null means a full (bootstrap) pull.
String? resumeCursor(PullCheckpoint? checkpoint) =>
    checkpoint == null || checkpoint.resyncRequired ? null : checkpoint.cursor;

/// The reason given when another writer changed the copy under a preload.
const reasonCopyChanged = 'CURSOR_GAP';

/// An answer was asked for a copy that has since changed; nothing of it applies.
class PullOvertaken implements Exception {
  const PullOvertaken({this.revokedReason});

  /// Why access is gone, when authority was lost meanwhile; null when the copy
  /// was only written by someone else.
  final String? revokedReason;
}

/// Lost authority observed, or a page or purge committed, between two stamps.
/// Between a run's own pages this is the whole test: a page may lock its own
/// copy (a stale dataset), and that is not someone else's change.
PullOvertaken? changedSince(CopyStamp before, CopyStamp now) {
  if (now.revocations != before.revocations) {
    return PullOvertaken(revokedReason: now.lockReason ?? codeScopeRevoked);
  }
  return now.writes == before.writes ? null : const PullOvertaken();
}

/// The one ordering rule (FR-003, FR-016, FR-031): an answer applies only to the
/// copy it was asked from. Whatever was committed or observed after the request
/// was sent wins, whichever writer it was: lost authority, a new lock, or a page
/// or purge. Returns null when [now] is still the copy of [sent].
PullOvertaken? overtaken(CopyStamp sent, CopyStamp now) {
  if (sent.lockReason == null && now.lockReason != null) {
    return PullOvertaken(revokedReason: now.lockReason);
  }
  return changedSince(sent, now);
}

/// The copy as a run's own committed page leaves it.
CopyStamp afterOwnWrite(CopyStamp sent) => CopyStamp(
      writes: sent.writes + 1,
      revocations: sent.revocations,
      lockReason: sent.lockReason,
    );

/// Throws [PullOvertaken] unless the copy is still the one [sent] saw. Call
/// inside the transaction that writes, before its first write.
Future<void> requireSameCopy({
  required DatasetDescriptorStore descriptors,
  required PullPartition partition,
  required CopyStamp sent,
}) async {
  final stale = overtaken(sent, await descriptors.stamp(partition));
  if (stale != null) throw stale;
}
