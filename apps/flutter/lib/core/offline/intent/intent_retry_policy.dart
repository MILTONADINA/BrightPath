import 'intent_catalogue.dart';

/// Catalogue-type-specific retry policy (FR-011, FR-024).
///
/// Each [IntentRetryClass] owns its schedule and its automatic budget. An
/// exhausted budget never deletes or fails the intent: it stays `pending`
/// with `SYNC.RETRY.EXHAUSTED` and waits for the user's explicit retry, which
/// resends the SAME intent under the SAME idempotency key.
///
/// The schedules reuse the drain's existing reviewed backoff steps
/// (`SyncRetryPolicy.backoffDelay`: 0, 30 s, 2 min, 10 min, 30 min). The
/// per-class budgets are a stated, conservative default pending an approved
/// per-journey value in the release profile (open question in the handoff).
final class IntentRetrySchedule {
  final List<int> delaysMs;
  final int automaticBudget;

  const IntentRetrySchedule(this.delaysMs, this.automaticBudget);

  int delayAfter(int attempts) {
    if (attempts <= 0) return delaysMs.first;
    return attempts < delaysMs.length ? delaysMs[attempts] : delaysMs.last;
  }

  bool exhausted(int attempts) => attempts >= automaticBudget;
}

const _standardSteps = [0, 30000, 120000, 600000, 1800000];

class IntentRetryPolicy {
  const IntentRetryPolicy._();

  /// Fixed wait after a connectivity failure that never reached the server.
  /// It does not consume the class budget (the intent was never sent).
  static const connectivityDelayMs = 30000;

  /// Wait before asking the status endpoint again about an INDETERMINATE
  /// intent whose status could not be read.
  static const statusRecheckDelayMs = 60000;

  static IntentRetrySchedule scheduleFor(IntentRetryClass retryClass) =>
      switch (retryClass) {
        // A whole-roster record: a teacher expects it to land within the day.
        IntentRetryClass.attendanceRoster =>
          const IntentRetrySchedule(_standardSteps, 12),
        IntentRetryClass.academicRecord =>
          const IntentRetrySchedule(_standardSteps, 12),
        IntentRetryClass.fieldRecord =>
          const IntentRetrySchedule(_standardSteps, 12),
        // Removals are destructive: few automatic attempts, then a person.
        IntentRetryClass.removal =>
          const IntentRetrySchedule(_standardSteps, 3),
      };
}
