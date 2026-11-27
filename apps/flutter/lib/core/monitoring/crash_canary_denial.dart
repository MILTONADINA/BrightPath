import 'dart:async';

import 'package:sentry_flutter/sentry_flutter.dart';

import 'crash_consent_queue.dart';
import 'sentry_scrub.dart';
import 'sentry_privacy.dart' show clearSentryHintAttachments;
import 'sentry_scrub_trace.dart';

/// Feature 83 - collection-time denial and minimisation of native crash
/// diagnostics (FR-010, FR-011, US-83.4; BP-CRASH-EVENT-001). Mirrors the
/// backend `crash-diagnostic.helper.ts` without importing it.
///
/// An event whose app-supplied payload names a denied data class (grade,
/// health, safeguarding, payment, device fingerprint, root/jailbreak, source
/// map) is DROPPED, not masked. A surviving event keeps only exception class,
/// stack, route template, release and opaque ids: messages, extras, request,
/// breadcrumbs, contexts, threads and user data other than the opaque id are
/// absent by construction (allow-list).

enum CrashDeniedDataClass {
  grade,
  health,
  safeguarding,
  payment,
  deviceFingerprint,
  rootJailbreak,
  sourceMap,
}

/// Field-name markers per denied class (same patterns as the backend).
final Map<CrashDeniedDataClass, RegExp> crashDeniedFieldMarkers = {
  CrashDeniedDataClass.grade: RegExp(
    r'grade|score|mark|result|gpa',
    caseSensitive: false,
  ),
  CrashDeniedDataClass.health: RegExp(
    r'health|medical|clinic|diagnos|allerg|immuni|medication',
    caseSensitive: false,
  ),
  CrashDeniedDataClass.safeguarding: RegExp(
    r'safeguard|incident|disciplin|counsel',
    caseSensitive: false,
  ),
  CrashDeniedDataClass.payment: RegExp(
    r'payment|card|iban|account_?number|mpesa|amount',
    caseSensitive: false,
  ),
  CrashDeniedDataClass.deviceFingerprint: RegExp(
    r'fingerprint|device_?id|imei|android_?id|idfa|advertising',
    caseSensitive: false,
  ),
  CrashDeniedDataClass.rootJailbreak: RegExp(
    r'root(ed)?_?status|jailbr(oken|eak)|is_?rooted',
    caseSensitive: false,
  ),
  CrashDeniedDataClass.sourceMap: RegExp(
    r'source_?map|sourcemap|\.map$',
    caseSensitive: false,
  ),
};

/// Denied classes the given field NAMES reveal (values are never read).
Set<CrashDeniedDataClass> crashDeniedClassesIn(Iterable<String> names) => {
      for (final e in crashDeniedFieldMarkers.entries)
        if (names.any(e.value.hasMatch)) e.key,
    };

Iterable<String> _mapKeys(Object? v) =>
    v is Map ? v.keys.map((k) => '$k') : const <String>[];

/// App-supplied payload field names: extras, tag keys, request data keys and
/// untyped (custom) context keys plus their map keys. SDK-typed contexts
/// (device, os, app, ...) are not app payload; they are removed whole.
List<String> crashPayloadFieldNames(SentryEvent e) {
  final names = <String>[
    // Read through the JSON view: the typed getter is deprecated in the SDK.
    ..._mapKeys(e.toJson()['extra']),
    ...?e.tags?.keys,
    ..._mapKeys(e.request?.data),
  ];
  for (final c in e.contexts.entries) {
    final v = c.value;
    if (v is Map || v is String || v is num || v is bool || v is List) {
      names.add(c.key);
      names.addAll(_mapKeys(v));
    }
  }
  return names;
}

bool _isSourceMapFile(String? f) =>
    f != null && RegExp(r'\.map$', caseSensitive: false).hasMatch(f);

/// A source-map reference in a frame or a debug image is a canary.
bool crashCarriesSourceMap(SentryEvent e) {
  final frames = [
    for (final x in e.exceptions ?? const <SentryException>[])
      ...?x.stackTrace?.frames,
  ];
  if (frames.any(
    (f) => _isSourceMapFile(f.fileName) || _isSourceMapFile(f.absPath),
  )) {
    return true;
  }
  return (e.debugMeta?.images ?? const <DebugImage>[]).any(
    (i) => crashDeniedFieldMarkers[CrashDeniedDataClass.sourceMap]!.hasMatch(
      i.type,
    ),
  );
}

/// FR-011: true when the raw event must be denied at collection.
bool crashEventDenied(SentryEvent raw) =>
    crashCarriesSourceMap(raw) ||
    crashDeniedClassesIn(crashPayloadFieldNames(raw)).isNotEmpty;

/// Tag keys that are route templates or SDK flags, never subject data.
const Set<String> _minimalTags = {'screen', 'handled'};

/// FR-010: rebuilds [e] from the minimal allow-list. Already-scrubbed values
/// are scrubbed again so this is safe on its own.
SentryEvent minimiseCrashEvent(SentryEvent e) {
  final userId = e.user?.id;
  return SentryEvent(
    eventId: e.eventId,
    timestamp: e.timestamp,
    platform: scrubSentryPlatform(e.platform),
    release: scrubSentryRelease(e.release),
    dist: scrubSentryDist(e.dist),
    environment: scrubSentryEnvironment(e.environment),
    exceptions: e.exceptions?.map(scrubException).toList(),
    transaction: scrubSentryName(e.transaction),
    level: e.level,
    tags: {
      for (final t in (scrubSentryTags(e.tags) ?? const {}).entries)
        if (_minimalTags.contains(t.key)) t.key: t.value,
    },
    user: isSentryUuid(userId) ? SentryUser(id: userId!.toLowerCase()) : null,
    sdk: scrubSentrySdk(e.sdk),
    debugMeta: scrubSentryDebugMeta(e.debugMeta),
    type: scrubSentryEventType(e.type),
  );
}

/// beforeSend in front of [inner] (the existing privacy filter): withdrawn
/// consent or a denied canary drops the event; otherwise [inner] runs and
/// its result is minimised. Fails closed.
FutureOr<SentryEvent?> crashCanaryBeforeSend(
  SentryEvent event,
  Hint hint, {
  required BeforeSendCallback inner,
  CrashConsentQueue? queue,
}) {
  try {
    clearSentryHintAttachments(hint);
    if (!(queue ?? CrashConsentQueue.instance).captureAllowed) return null;
    if (event is SentryTransaction) return inner(event, hint);
    if (crashEventDenied(event)) return null;
    final out = inner(event, hint);
    if (out is Future<SentryEvent?>) {
      return out
          .then((r) => r == null ? null : minimiseCrashEvent(r))
          .catchError((Object _) => null);
    }
    return out == null ? null : minimiseCrashEvent(out);
  } catch (_) {
    return null;
  }
}

/// Wraps the configured beforeSend / beforeSendTransaction with the crash
/// gate, disables the offline cache and installs the consent transport.
void applyCrashCollectionPolicy(
  SentryFlutterOptions options, {
  CrashConsentQueue? queue,
}) {
  final inner = options.beforeSend ?? (SentryEvent e, Hint h) => e;
  options.beforeSend = (SentryEvent e, Hint h) =>
      crashCanaryBeforeSend(e, h, inner: inner, queue: queue);
  final innerTx = options.beforeSendTransaction;
  options.beforeSendTransaction = (SentryTransaction t, Hint h) =>
      (queue ?? CrashConsentQueue.instance).captureAllowed
          ? (innerTx == null ? t : innerTx(t, h))
          : null;
  applyCrashOfflinePolicy(options, queue: queue);
}
