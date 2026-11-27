import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:sentry_flutter/sentry_flutter.dart';

import 'sentry_scrub_fields.dart';

/// Feature 83 - crash/analytics consent withdrawal for the native app
/// (FR-005, FR-011; BP-ANALYTICS-EVENT-001, BP-CRASH-EVENT-001).
///
/// On withdrawal capture stops immediately, every held crash envelope is
/// purged (never replayed on reconnect), and the SDK is closed. The SDK's
/// native offline cache is switched off (`maxCacheItems = 0`) by
/// [applyCrashOfflinePolicy], so nothing is queued on disk to be replayed
/// later. Withdrawal and provider outage never throw into, or change the
/// outcome of, the business operation that triggered them.
class CrashConsentQueue {
  CrashConsentQueue({
    Future<void> Function()? close,
    void Function(String message)? log,
    this.maxHeld = 30,
  })  : _close = close ?? Sentry.close,
        _log = log ?? debugPrint;

  /// Process-wide queue shared by the transport gate and the sign-out hook.
  static CrashConsentQueue instance = CrashConsentQueue();

  final Future<void> Function() _close;
  final void Function(String message) _log;

  /// Bounded in-memory hold; the oldest envelope drops first when full.
  final int maxHeld;
  final List<SentryEnvelope> _held = [];
  bool _withdrawn = false;
  int _droppedTotal = 0;

  /// True once consent was withdrawn in this process: capture stays off.
  bool get withdrawn => _withdrawn;

  /// Envelopes held after a failed send (provider outage, offline).
  int get heldCount => _held.length;

  /// In-process `telemetry_dropped_total{kind=crash}`.
  int get droppedTotal => _droppedTotal;

  /// Whether a new crash event may still be collected.
  bool get captureAllowed => !_withdrawn;

  /// Holds [envelope] after a failed send. Nothing is held once withdrawn.
  void hold(SentryEnvelope envelope) {
    if (_withdrawn) {
      _droppedTotal++;
      return;
    }
    _held.add(envelope);
    while (_held.length > maxHeld) {
      _held.removeAt(0);
      _droppedTotal++;
    }
  }

  /// Takes the held envelopes for replay. After a withdrawal the queue is
  /// purged and nothing is returned (SC-004: zero replayed).
  List<SentryEnvelope> takeReplay() {
    if (_withdrawn) {
      _droppedTotal += _held.length;
      _held.clear();
      return const [];
    }
    final out = List<SentryEnvelope>.of(_held);
    _held.clear();
    return out;
  }

  /// FR-005 / FR-011: stops capture, purges held envelopes and closes the
  /// SDK. Returns the number purged. Idempotent and never throws.
  Future<int> withdraw() async {
    _withdrawn = true;
    final dropped = _held.length;
    _held.clear();
    _droppedTotal += dropped;
    _log(
      '[CrashConsent] withdrawn: capture stopped, $dropped queued crash '
      'envelope(s) purged, not replayed.',
    );
    try {
      await _close();
    } catch (e) {
      // A failing close must not change the caller's outcome.
      _log('[CrashConsent] SDK close failed: ${sentryLogLabel(e)}');
    }
    return dropped;
  }

  /// Clears state between tests.
  @visibleForTesting
  void resetForTest() {
    _withdrawn = false;
    _held.clear();
    _droppedTotal = 0;
  }
}

/// Transport in front of the SDK's own: refuses every envelope after a
/// withdrawal, replays held envelopes only while consent stands, and holds an
/// envelope whose send throws instead of surfacing the failure.
class ConsentGatedTransport implements Transport {
  ConsentGatedTransport(this.inner, {CrashConsentQueue? queue})
      : queue = queue ?? CrashConsentQueue.instance;

  final Transport inner;
  final CrashConsentQueue queue;

  @override
  Future<SentryId?> send(SentryEnvelope envelope) async {
    if (!queue.captureAllowed) {
      queue.hold(envelope); // counted as dropped, never stored
      return null;
    }
    await replayHeld();
    try {
      return await inner.send(envelope);
    } catch (_) {
      queue.hold(envelope);
      return null;
    }
  }

  /// Replays held envelopes (e.g. on reconnect); zero after withdrawal.
  Future<int> replayHeld() async {
    var sent = 0;
    for (final e in queue.takeReplay()) {
      if (!queue.captureAllowed) break;
      try {
        await inner.send(e);
        sent++;
      } catch (_) {
        queue.hold(e);
      }
    }
    return sent;
  }
}

/// Puts [ConsentGatedTransport] in front of the transport the SDK built.
class CrashConsentIntegration implements Integration<SentryOptions> {
  CrashConsentIntegration({CrashConsentQueue? queue}) : _queue = queue;

  final CrashConsentQueue? _queue;

  @override
  Future<void> call(Hub hub, SentryOptions options) async {
    if (options.transport is ConsentGatedTransport) return;
    options.transport = ConsentGatedTransport(options.transport, queue: _queue);
  }

  @override
  void close() {}
}

/// Disables the native offline envelope cache so a withdrawal never leaves a
/// disk queue the next start could replay, and installs the consent gate.
void applyCrashOfflinePolicy(
  SentryFlutterOptions options, {
  CrashConsentQueue? queue,
}) {
  options.maxCacheItems = 0;
  options.addIntegration(CrashConsentIntegration(queue: queue));
}
