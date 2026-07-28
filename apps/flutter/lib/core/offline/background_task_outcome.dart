/// Runs one background action and reports whether it actually completed.
///
/// The callback must never convert an exception into success. Android retries
/// a `false` result, and the pinned iOS Workmanager maps it to
/// `UIBackgroundFetchResult.failed` with retrying task status. In both cases the
/// queue remains intact for the next run.
Future<bool> reportBackgroundTaskOutcome(
  Future<void> Function() action, {
  void Function(Object error)? onError,
}) async {
  try {
    await action();
    return true;
  } catch (error) {
    onError?.call(error);
    return false;
  }
}
