/// A legacy queued table envelope that predates typed intents. It is kept as
/// visible attention with its work preserved; it is never re-authored with a
/// guessed school scope (FR-007 schema migration: refuse explicitly).
final class RetiredSyncEnvelope implements Exception {
  final String table;
  const RetiredSyncEnvelope(this.table);
  String get message =>
      'This change was saved by an older app version and cannot be sent. '
      'It is kept on this device; please re-enter it.';
}
