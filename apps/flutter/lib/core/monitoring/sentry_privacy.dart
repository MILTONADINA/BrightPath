import 'package:flutter/foundation.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

import 'sentry_scrub.dart';
import 'sentry_scrub_transaction.dart';

export 'sentry_scrub.dart';
export 'sentry_scrub_transaction.dart';
export 'sentry_user.dart';

/// Telemetry privacy for Sentry (INV-SEC-042). The app renders student and
/// child data, so nothing visual or personal may leave the device. The
/// pre-send scrub itself lives in `sentry_scrub.dart` (events, transactions)
/// and `sentry_user.dart` (user).

/// Applies the privacy-critical options: no screenshots, no view hierarchy,
/// no default PII, no sessions/hang/watchdog events, and nothing that reaches Sentry through the native SDK:
/// native crash handling, native scope sync (user, tags, contexts, extras and
/// breadcrumbs mirrored to the native layer) and native breadcrumbs all send
/// events that never pass the Dart scrubbers, so they stay off until a
/// native-side scrub is designed. `attachViewHierarchy` is marked experimental
/// in the SDK, so a typed assignment would need a lint suppression this repo
/// does not allow; it is set through a dynamic reference instead (the tests
/// read it back). If an SDK upgrade removes that member the assignment is
/// skipped (and logged) rather than aborting start-up, and every other member
/// is still pinned; tests flip each starting value and cover the fallback
/// through [looseOptions]. The envelope scrub removes every attachment anyway.
void applySentryPrivacyOptions(
  SentryFlutterOptions options, {
  dynamic looseOptions,
}) {
  options.attachScreenshot = false;
  options.sendDefaultPii = false;
  options.enableScopeSync = false;
  options.enableNdkScopeSync = false;
  options.enableNativeCrashHandling = false;
  options.enableAutoNativeBreadcrumbs = false;
  // Native sessions, iOS app-hang and watchdog-termination events are sent by
  // the native SDK without passing beforeSend or the scrubbing transport; the
  // SDK defaults are all true. Threads, failed-request capture, replay and
  // profiling are likewise pinned off (INV-SEC-042).
  options.enableAutoSessionTracking = false;
  options.enableAppHangTracking = false;
  options.enableWatchdogTerminationTracking = false;
  options.attachThreads = false;
  options.captureFailedRequests = false;
  // One guard per member: a removed member must not skip the others.
  final dynamic loose = looseOptions ?? options;
  _pin('attachViewHierarchy', () => loose.attachViewHierarchy = false);
  _pin('profilesSampleRate', () => loose.profilesSampleRate = null);
  _pin(
    'replay.sessionSampleRate',
    () => loose.experimental.replay.sessionSampleRate = 0.0,
  );
  _pin(
    'replay.onErrorSampleRate',
    () => loose.experimental.replay.onErrorSampleRate = 0.0,
  );
}

void _pin(String member, void Function() assign) {
  try {
    assign();
  } on NoSuchMethodError {
    // Member removed by the SDK: nothing left to switch off, but say so.
    debugPrint('[SentryService] $member missing from the SDK; '
        'privacy options need review (INV-SEC-042)');
  }
}

/// Removes every attachment from [hint] (screenshot, view hierarchy and any
/// other file). Attachments are not part of the event, so the event scrub
/// cannot reach them; the envelope scrub removes the ones that come from the
/// scope instead.
void clearSentryHintAttachments(Hint hint) {
  hint.attachments.clear();
  hint.screenshot = null;
  hint.viewHierarchy = null;
}

/// A failed scrub drops the item; the type (never the text) of the error is
/// logged, so an SDK change that breaks the scrub is not a silent blind spot.
T? _failedClosed<T>(Object error) {
  debugPrint('[SentryService] scrub failed, item dropped: '
      '${sentryLogLabel(error)}');
  return null;
}

/// Pre-send filter: drops everything when [dropAll] (debug/profile builds),
/// drops non-actionable connectivity errors, and scrubs the rest. A
/// [SentryTransaction] keeps its type. Fails closed: if anything in here
/// throws (including a user-defined `toString()` on the throwable), the event
/// is dropped rather than sent unscrubbed.
SentryEvent? filterSentryEvent(
  SentryEvent event, {
  required bool dropAll,
  Hint? hint,
  SentryEvent Function(SentryEvent) scrub = scrubSentryEvent,
}) {
  if (dropAll) return null;
  try {
    // Inside the guard: if clearing throws, the SDK would send the original
    // event, so the failure must drop it instead.
    if (hint != null) clearSentryHintAttachments(hint);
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
  } catch (e) {
    return _failedClosed(e);
  }
}

/// Breadcrumb pre-send hook: drops everything when [dropAll], otherwise keeps
/// only category, type, level and time. Fails closed.
Breadcrumb? filterSentryBreadcrumb(
  Breadcrumb? b, {
  required bool dropAll,
}) {
  if (dropAll || b == null) return null;
  try {
    return scrubSentryBreadcrumb(b);
  } catch (e) {
    return _failedClosed(e);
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
  } catch (e) {
    return _failedClosed(e);
  }
}
