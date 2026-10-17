/// Returns genuine cached/outbox rows after a read failure, or preserves the
/// failure when no local evidence exists.
///
/// An empty local list means "unknown", not "the server has no rows". Turning
/// that ambiguity into `[]` made medical and security outages render as valid
/// empty logs.
List<T> offlineRowsOrThrow<T>(
  List<T> rows,
  Object error,
  StackTrace stackTrace,
) {
  if (rows.isNotEmpty) return rows;
  Error.throwWithStackTrace(error, stackTrace);
}
