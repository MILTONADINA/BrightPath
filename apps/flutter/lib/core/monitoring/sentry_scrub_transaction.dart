import 'package:sentry_flutter/sentry_flutter.dart';

import 'sentry_scrub.dart';
import 'sentry_scrub_trace.dart';
import 'sentry_user.dart';

/// Transaction-level pre-send scrub (INV-SEC-038).
///
/// The SDK builds a transaction's `spans`, `extra` (the tracer's own data),
/// `request` and `serverName` from the live tracer, and `copyWith` can only
/// replace them, never remove them. So the result is a subclass whose
/// serialised form omits them. It reads the tracer's list without mutating it.
class ScrubbedTransaction extends SentryTransaction {
  ScrubbedTransaction._(
    super.tracer, {
    required super.eventId,
    required super.timestamp,
    required super.platform,
    required super.release,
    required super.dist,
    required super.environment,
    required super.transaction,
    required super.tags,
    required super.user,
    required super.contexts,
    required super.breadcrumbs,
    required super.sdk,
    required super.measurements,
    required super.transactionInfo,
  });

  @override
  List<SentrySpan> get spans => const <SentrySpan>[];

  @override
  Map<String, dynamic> toJson() => super.toJson()
    ..remove('spans')
    ..remove('extra')
    ..remove('request')
    ..remove('server_name');
}

/// Scrubs a performance [SentryTransaction] and keeps its type, so the SDK's
/// transaction pipeline never receives a plain event. Child spans, the
/// tracer's `extra` data, request and server name are absent from the result;
/// it keeps its sanitised name, timing and measurements.
SentryTransaction scrubSentryTransaction(SentryTransaction t) {
  // `tracer` is an SDK-internal member with no public accessor; it is only
  // handed back to the SDK's own constructor.
  final dynamic loose = t;
  final scrubbed = ScrubbedTransaction._(
    _cast(loose.tracer),
    eventId: t.eventId,
    timestamp: t.timestamp,
    platform: scrubSentryPlatform(t.platform),
    release: scrubSentryRelease(t.release),
    dist: scrubSentryDist(t.dist),
    environment: scrubSentryEnvironment(t.environment),
    transaction: scrubSentryName(t.transaction),
    tags: scrubSentryTags(t.tags),
    user: scrubSentryUser(t.user),
    contexts: scrubSentryContexts(t.contexts),
    breadcrumbs: t.breadcrumbs?.map(scrubSentryBreadcrumb).toList(),
    sdk: scrubSentrySdk(t.sdk),
    measurements: scrubSentryMeasurements(t.measurements),
    transactionInfo: scrubSentryTransactionInfo(t.transactionInfo),
  );
  // The constructor re-attaches the tracer's data to the trace context.
  final trace = t.contexts.trace;
  scrubbed.contexts.trace = trace == null ? null : scrubSentryTrace(trace);
  return scrubbed;
}

/// Explicit cast whose target type is inferred from the call site, so the
/// SDK-internal tracer type never has to be named.
T _cast<T>(dynamic v) => v as T;
