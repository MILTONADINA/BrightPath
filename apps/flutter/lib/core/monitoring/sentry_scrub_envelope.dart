import 'package:flutter/foundation.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

import 'sentry_scrub.dart';
import 'sentry_scrub_trace.dart';

/// Envelope-header scrubbing (INV-SEC-045). The SDK writes the trace header
/// (`trace.transaction`, `release`, `environment`) from the live tracer and
/// options after `beforeSend*` ran, so it carries the raw transaction name.
/// Only the transport sees the finished envelope, so it is reduced there.

/// Item types written by the SDK (`SentryItemType` is not exported).
const Set<String> _sentTypes = {'event', 'transaction'};

/// Returns [e] with a header rebuilt from an allow-list: event id, DSN and SDK
/// name/version; the trace header keeps only validated values. Only `event`
/// and `transaction` items are kept, and those are reused as they are (they
/// were scrubbed by `beforeSend*`). Every other item, above all an attachment
/// (a screenshot, a view hierarchy or a scope attachment, none of which any
/// hook sees), is removed.
///
/// The header class is not part of the SDK's public API, so the new header is
/// obtained from the public [SentryEnvelope.fromEvent] factory, which builds
/// exactly these header fields.
SentryEnvelope scrubSentryEnvelope(SentryEnvelope e) {
  final h = e.header;
  final t = h.traceContext;
  final header = SentryEnvelope.fromEvent(
    SentryEvent(eventId: h.eventId),
    scrubSentrySdk(h.sdkVersion) ??
        SdkVersion(name: 'sentry.dart', version: 'unknown'),
    dsn: h.dsn,
    traceContext: t == null
        ? null
        : SentryTraceContextHeader(
            t.traceId,
            t.publicKey,
            release: scrubSentryRelease(t.release),
            environment: scrubSentryEnvironment(t.environment),
            transaction: scrubSentryName(t.transaction),
            sampleRate: t.sampleRate,
            sampleRand: t.sampleRand,
            sampled: t.sampled,
          ),
  ).header
    ..sentAt = h.sentAt;
  return SentryEnvelope(
    header,
    e.items.where((i) => _sentTypes.contains(i.header.type)).toList(),
    containsUnhandledException: e.containsUnhandledException,
  );
}

/// Wraps [inner] and sends every envelope with a scrubbed header. Fails
/// closed: an envelope whose header cannot be scrubbed is not sent.
class ScrubbingTransport implements Transport {
  ScrubbingTransport(
    this.inner, {
    this.scrub = scrubSentryEnvelope,
  });

  final Transport inner;
  final SentryEnvelope Function(SentryEnvelope) scrub;

  @override
  Future<SentryId?> send(SentryEnvelope envelope) async {
    final SentryEnvelope scrubbed;
    try {
      scrubbed = scrub(envelope);
    } catch (e) {
      // Type only, never the text: an SDK change that breaks the scrub must
      // be visible, not a silent blind spot.
      debugPrint('[SentryService] envelope scrub failed, envelope dropped: '
          '${sentryLogLabel(e)}');
      return null;
    }
    if (scrubbed.items.isEmpty) return null;
    return inner.send(scrubbed);
  }
}

/// Integration that puts [ScrubbingTransport] in front of the transport the
/// SDK built. Integrations run after the client exists, which is the only
/// point at which that transport can be reached.
class EnvelopeScrubIntegration implements Integration<SentryOptions> {
  @override
  Future<void> call(Hub hub, SentryOptions options) async {
    if (options.transport is ScrubbingTransport) return;
    options.transport = ScrubbingTransport(options.transport);
  }

  @override
  void close() {}
}
