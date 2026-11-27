/// Feature 82 FR-013 (`BP-NATIVE-LOCAL-AUTH-001`): the approved fallback or
/// recovery path MUST name its assurance, online/offline boundary, rate limit,
/// safeguarding and accessibility behaviour.
///
/// Dart twin of `FallbackRecoveryContract` / `fallbackContractGaps` in
/// `backend/src/common/graph-security-principal-threat-policy-helper.ts`.
/// A contract with any gap is not usable.
library;

/// Where the fallback path may run.
enum FallbackOnlineBoundary {
  /// The path needs connectivity (provider ceremony through NestJS).
  onlineOnly,

  /// Offline the path may only re-read already cached data; it never writes.
  offlineReadCachedOnly,
}

/// The named fields of FR-013. Every field is nullable so a draft contract can
/// be described; [fallbackContractGaps] names every missing one.
class FallbackRecoveryContract {
  const FallbackRecoveryContract({
    this.path,
    this.assurance,
    this.onlineOfflineBoundary,
    this.rateLimit,
    this.safeguarding,
    this.accessibility,
  });

  final String? path;
  final String? assurance;
  final FallbackOnlineBoundary? onlineOfflineBoundary;
  final String? rateLimit;
  final String? safeguarding;
  final String? accessibility;
}

/// Field names, in the order FR-013 lists them (with the path first).
enum FallbackContractField {
  path,
  assurance,
  onlineOfflineBoundary,
  rateLimit,
  safeguarding,
  accessibility,
}

bool _present(String? value) => value != null && value.trim().isNotEmpty;

/// Every FR-013 field the [contract] leaves missing or blank.
List<FallbackContractField> fallbackContractGaps(
  FallbackRecoveryContract contract,
) {
  return <FallbackContractField>[
    if (!_present(contract.path)) FallbackContractField.path,
    if (!_present(contract.assurance)) FallbackContractField.assurance,
    if (contract.onlineOfflineBoundary == null)
      FallbackContractField.onlineOfflineBoundary,
    if (!_present(contract.rateLimit)) FallbackContractField.rateLimit,
    if (!_present(contract.safeguarding)) FallbackContractField.safeguarding,
    if (!_present(contract.accessibility)) FallbackContractField.accessibility,
  ];
}

/// A contract is usable only with zero gaps.
bool fallbackContractUsable(FallbackRecoveryContract contract) =>
    fallbackContractGaps(contract).isEmpty;

/// The provider-backed re-authentication fallback as far as the spec names it.
///
/// TODO(feature-82 FR-013 open question): the spec names the path (password
/// plus provider step-up) and that it must be visible and accessible, but
/// neither the spec nor BLUEPRINT.md names its assurance level, its configured
/// rate limit or its safeguarding behaviour. Those fields stay null, so this
/// contract has gaps and is NOT usable until an owner decision fills them.
const FallbackRecoveryContract providerBackedReauthContract =
    FallbackRecoveryContract(
      path: 'PROVIDER_BACKED_REAUTH',
      onlineOfflineBoundary: FallbackOnlineBoundary.onlineOnly,
      accessibility:
          'Visible accessible alternative (password plus provider '
          'step-up) on every non-success local-presence outcome',
    );
