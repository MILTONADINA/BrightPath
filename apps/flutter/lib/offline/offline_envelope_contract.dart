/// Feature 39 (FR-001, FR-002; US-39.1): the native offline envelope
/// contract. Pure Dart, no I/O. An envelope missing any part is rejected at
/// admission with the missing part named; only the envelope's named
/// operations work after disconnect and their outcome is labelled
/// local/pending, never server-committed. Envelope values are profile
/// inputs; none is defaulted here (spec open question 3).
library;

enum EnvelopePart {
  preloadAuthority,
  partition,
  versions,
  limits,
  staleState,
  custody,
  logoutRecovery,
}

class OfflinePartition {
  const OfflinePartition({
    required this.principalId,
    required this.tenantId,
    required this.schoolId,
    required this.schemaProfileVersion,
  });
  final String principalId;
  final String tenantId;
  final String schoolId;
  final String schemaProfileVersion;
}

class OfflineEnvelope {
  const OfflineEnvelope({
    required this.journeyId,
    this.preloadAuthorityOperationId,
    this.partition,
    this.datasetVersion,
    this.maxItems,
    this.maxBytes,
    this.maxAgeSeconds,
    this.custodyKeyRef,
    this.logoutRecovery,
    this.deviceLossRpoStatement,
    this.offlineOperations = const <String>[],
  });

  final String journeyId;
  final String? preloadAuthorityOperationId;
  final OfflinePartition? partition;
  final String? datasetVersion;
  final int? maxItems;
  final int? maxBytes;
  final int? maxAgeSeconds;
  final String? custodyKeyRef;

  /// 'purge' or 'export_then_purge'.
  final String? logoutRecovery;
  final String? deviceLossRpoStatement;
  final List<String> offlineOperations;
}

class EnvelopeVerdict {
  const EnvelopeVerdict(this.missing);
  final List<EnvelopePart> missing;
  bool get admitted => missing.isEmpty;
}

bool _blank(String? s) => s == null || s.trim().isEmpty;

/// FR-001: rejects an envelope missing any part, naming each one.
EnvelopeVerdict validateEnvelope(OfflineEnvelope e) {
  final missing = <EnvelopePart>[];
  if (_blank(e.preloadAuthorityOperationId)) {
    missing.add(EnvelopePart.preloadAuthority);
  }
  final p = e.partition;
  if (p == null ||
      _blank(p.principalId) ||
      _blank(p.tenantId) ||
      _blank(p.schoolId) ||
      _blank(p.schemaProfileVersion)) {
    missing.add(EnvelopePart.partition);
  }
  if (_blank(e.datasetVersion)) missing.add(EnvelopePart.versions);
  if ((e.maxItems ?? 0) <= 0 || (e.maxBytes ?? 0) <= 0) {
    missing.add(EnvelopePart.limits);
  }
  if ((e.maxAgeSeconds ?? 0) <= 0) missing.add(EnvelopePart.staleState);
  if (_blank(e.custodyKeyRef)) missing.add(EnvelopePart.custody);
  if (e.logoutRecovery != 'purge' && e.logoutRecovery != 'export_then_purge') {
    missing.add(EnvelopePart.logoutRecovery);
  }
  return EnvelopeVerdict(missing);
}

enum OfflineAvailability { localPending, explicitOffline, locked }

/// FR-002: only the named portion works after disconnect.
OfflineAvailability availabilityAfterDisconnect(
  OfflineEnvelope? envelope,
  String catalogueOperationId, {
  required DateTime now,
  required DateTime preloadedAt,
  required bool revoked,
}) {
  if (envelope == null || !validateEnvelope(envelope).admitted) {
    return OfflineAvailability.explicitOffline;
  }
  if (_blank(envelope.deviceLossRpoStatement)) {
    return OfflineAvailability.explicitOffline;
  }
  if (revoked) return OfflineAvailability.locked;
  if (now.difference(preloadedAt).inSeconds > envelope.maxAgeSeconds!) {
    return OfflineAvailability.locked;
  }
  if (!envelope.offlineOperations.contains(catalogueOperationId)) {
    return OfflineAvailability.explicitOffline;
  }
  return OfflineAvailability.localPending;
}

/// FR-002: interface connectivity is a hint; only a bounded authenticated
/// request that answered 2xx in time proves reachability.
bool isReachable({
  required int? authenticatedStatus,
  required Duration elapsed,
  required Duration timeout,
}) {
  if (authenticatedStatus == null || elapsed > timeout) return false;
  return authenticatedStatus >= 200 && authenticatedStatus < 300;
}
