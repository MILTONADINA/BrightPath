import 'package:flutter/foundation.dart';

import '../core/offline/native_offline_boundary.dart';
import 'envelope_admission.dart';
import 'offline_envelope_contract.dart';

/// Feature 39 FR-001 / US-39.1: runs envelope admission once at bootstrap.
///
/// The release profile compiled into this build may carry offline envelopes;
/// only those that pass [envelopeRejections] (every part present, device-loss
/// RPO stated) reach [NativeOfflineBoundary]. A rejected envelope is reported
/// by journey and named parts and is never used, so an incomplete promise can
/// never make an operation offline-capable.
///
/// FIRST_SCHOOL_PORTAL_V1 does not include native (LB-18): the compiled
/// boundary carries no envelope and no operation, so the admitted boundary is
/// empty and every journey stays online-only.

/// The profile boundary compiled into this build. Overridden only by a signed
/// release profile; never by install, role or build flag.
const NativeOfflineBoundary kCompiledProfileBoundary =
    NativeOfflineBoundary.firstSchoolPortalV1;

NativeOfflineBoundary _admitted = kCompiledProfileBoundary;
Map<String, List<String>> _rejections = const {};

/// The boundary with only admitted envelopes; read by
/// `nativeOfflineBoundaryProvider`.
NativeOfflineBoundary admittedOfflineBoundary() => _admitted;

/// Journey id -> missing parts from the last bootstrap admission.
Map<String, List<String>> lastEnvelopeRejections() => _rejections;

/// Pure step: drops every envelope [envelopeRejections] names, plus any
/// envelope whose journey id repeats (ambiguous, deny by default).
NativeOfflineBoundary admitBoundaryEnvelopes(NativeOfflineBoundary profile) {
  final rejected = envelopeRejections(profile.envelopes);
  final seen = <String>{};
  final duplicated = <String>{};
  for (final e in profile.envelopes) {
    if (!seen.add(e.journeyId)) duplicated.add(e.journeyId);
  }
  final admitted = <OfflineEnvelope>[
    for (final e in profile.envelopes)
      if (!rejected.containsKey(e.journeyId) &&
          !duplicated.contains(e.journeyId))
        e,
  ];
  return NativeOfflineBoundary(
    profileId: profile.profileId,
    operations: profile.operations,
    envelopes: List.unmodifiable(admitted),
  );
}

/// Called once from `initCritical` before the first frame.
void bootstrapOfflineEnvelopes([
  NativeOfflineBoundary profile = kCompiledProfileBoundary,
]) {
  _rejections = Map.unmodifiable(envelopeRejections(profile.envelopes));
  _admitted = admitBoundaryEnvelopes(profile);
  for (final entry in _rejections.entries) {
    // Journey id and part names only; never partition or custody values.
    debugPrint(
      '[Startup] offline envelope rejected: ${entry.key} '
      'missing ${entry.value.join(', ')}',
    );
  }
}
