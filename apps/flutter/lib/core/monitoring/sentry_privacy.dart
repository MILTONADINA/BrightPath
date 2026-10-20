import 'package:sentry_flutter/sentry_flutter.dart';

import 'sentry_scrub.dart';

export 'sentry_scrub.dart';
export 'sentry_user.dart';

/// Telemetry privacy for Sentry (INV-SEC-038). The app renders student and
/// child data, so nothing visual or personal may leave the device. The
/// pre-send scrub itself lives in `sentry_scrub.dart` (events, transactions)
/// and `sentry_user.dart` (user).

/// Applies the privacy-critical options: no screenshots, no default PII.
/// `attachViewHierarchy` is experimental, so assigning it needs a lint
/// suppression this repo does not allow; it stays at the SDK default (false,
/// sentry_flutter 8.14.2) and the tests read it dynamically to pin that.
void applySentryPrivacyOptions(SentryFlutterOptions options) {
  options.attachScreenshot = false;
  options.sendDefaultPii = false;
}

/// Pre-send filter: drops everything when [dropAll] (debug/profile builds),
/// drops non-actionable connectivity errors, and scrubs the rest. A
/// [SentryTransaction] keeps its type. Fails closed: if scrubbing throws, the
/// event is dropped rather than sent unscrubbed.
SentryEvent? filterSentryEvent(
  SentryEvent event, {
  required bool dropAll,
  SentryEvent Function(SentryEvent) scrub = scrubSentryEvent,
}) {
  if (dropAll) return null;
  final message = event.throwable?.toString().toLowerCase();
  if (message != null &&
      (message.contains('socketexception') ||
          message.contains('connection refused') ||
          message.contains('network is unreachable'))) {
    return null;
  }
  try {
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
