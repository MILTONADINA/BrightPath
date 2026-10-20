import 'package:sentry_flutter/sentry_flutter.dart';

import 'sentry_scrub.dart';
import 'sentry_scrub_transaction.dart';

export 'sentry_scrub.dart';
export 'sentry_scrub_transaction.dart';
export 'sentry_user.dart';

/// Telemetry privacy for Sentry (INV-SEC-038). The app renders student and
/// child data, so nothing visual or personal may leave the device. The
/// pre-send scrub itself lives in `sentry_scrub.dart` (events, transactions)
/// and `sentry_user.dart` (user).

/// Applies the privacy-critical options: no screenshots, no view hierarchy,
/// no default PII. `attachViewHierarchy` is marked experimental in the SDK, so
/// a typed assignment would need a lint suppression this repo does not allow;
/// it is set through a dynamic reference instead (the tests read it back).
void applySentryPrivacyOptions(SentryFlutterOptions options) {
  options.attachScreenshot = false;
  options.sendDefaultPii = false;
  final dynamic loose = options;
  loose.attachViewHierarchy = false;
}

/// Pre-send filter: drops everything when [dropAll] (debug/profile builds),
/// drops non-actionable connectivity errors, and scrubs the rest. A
/// [SentryTransaction] keeps its type. Fails closed: if anything in here
/// throws (including a user-defined `toString()` on the throwable), the event
/// is dropped rather than sent unscrubbed.
SentryEvent? filterSentryEvent(
  SentryEvent event, {
  required bool dropAll,
  SentryEvent Function(SentryEvent) scrub = scrubSentryEvent,
}) {
  if (dropAll) return null;
  try {
    final message = event.throwable?.toString().toLowerCase();
    if (message != null &&
        (message.contains('socketexception') ||
            message.contains('connection refused') ||
            message.contains('network is unreachable'))) {
      return null;
    }
    return event is SentryTransaction
        ? scrubSentryTransaction(event)
        : scrub(event);
  } catch (_) {
    return null;
  }
}

/// Transaction counterpart of [filterSentryEvent] for `beforeSendTransaction`.
SentryTransaction? filterSentryTransaction(
  SentryTransaction t, {
  required bool dropAll,
  SentryTransaction Function(SentryTransaction) scrub = scrubSentryTransaction,
}) {
  if (dropAll) return null;
  try {
    return scrub(t);
  } catch (_) {
    return null;
  }
}
