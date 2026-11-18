/// Feature 39 FR-001/FR-002 (US-39.1): joins the release-profile envelopes to
/// the native offline boundary. A journey operation is offline-capable only
/// when an ADMITTED, COMPLETE envelope names it and carries its device-loss
/// RPO statement. No envelope means the explicit offline state: nothing is
/// promised and nothing is queued.
library;

import 'offline_envelope_contract.dart';

bool _hasText(String? s) => s != null && s.trim().isNotEmpty;

/// True when [envelope] passes admission and states its device-loss RPO.
bool envelopeAdmitted(OfflineEnvelope envelope) =>
    validateEnvelope(envelope).admitted &&
    _hasText(envelope.deviceLossRpoStatement);

/// The admitted envelope naming [catalogueOperationId], or null. When two
/// admitted envelopes name the same operation the profile is ambiguous and
/// the operation is treated as not offline-capable (deny by default).
OfflineEnvelope? admittedEnvelopeFor(
  List<OfflineEnvelope> envelopes,
  String catalogueOperationId,
) {
  OfflineEnvelope? found;
  for (final e in envelopes) {
    if (!envelopeAdmitted(e)) continue;
    if (!e.offlineOperations.contains(catalogueOperationId)) continue;
    if (found != null) return null;
    found = e;
  }
  return found;
}

/// Rejections for the admission report: journey id -> named missing parts.
/// A missing device-loss RPO statement is reported by its own name.
Map<String, List<String>> envelopeRejections(List<OfflineEnvelope> envelopes) {
  final out = <String, List<String>>{};
  for (final e in envelopes) {
    final missing = [
      for (final part in validateEnvelope(e).missing) part.name,
      if (!_hasText(e.deviceLossRpoStatement)) 'deviceLossRpoStatement',
    ];
    if (missing.isNotEmpty) out[e.journeyId] = missing;
  }
  return out;
}
