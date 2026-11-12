/// The caller's capability projection on the native surface (feature 41
/// FR-009, FR-010; `GET /me/capabilities`, `UxJourneysCapabilityProjectionDto`).
///
/// The projection is the ONLY input that makes a native destination or
/// operation discoverable. Role labels, route tables, generated types and
/// component existence are deliberately not inputs. Every doubt fails closed:
/// a projection that is not ADMITTED, not for the native surface, incomplete,
/// for another principal, or older than the bounded max age admits nothing.
///
/// It is held in memory only (never Drift or SharedPreferences): the spec
/// allows caching only as a signed bounded projection, which does not exist
/// yet. Hiding a control is presentation; NestJS still decides every call.
library;

/// The principal a projection was computed for (server-derived on the API;
/// mirrored here only to discard a projection after a user or school change).
class CapabilityPrincipal {
  final String userId;
  final String tenantId;
  final String? organizationId;

  const CapabilityPrincipal({
    required this.userId,
    required this.tenantId,
    this.organizationId,
  });

  @override
  bool operator ==(Object other) =>
      other is CapabilityPrincipal &&
      other.userId == userId &&
      other.tenantId == tenantId &&
      other.organizationId == organizationId;

  @override
  int get hashCode => Object.hash(userId, tenantId, organizationId);
}

/// Release state of the projection. [unavailable] is client-side: the
/// projection could not be obtained or parsed at all.
enum CapabilityReleaseState { admitted, authorityUnavailable, unavailable }

/// Why a projection can or cannot admit anything right now.
enum CapabilityUsability {
  usable,
  loading,
  unavailable,
  authorityUnavailable,
  incomplete,
  stale,
  otherPrincipal,
}

/// Evaluation context: who is asking, when, and how old a projection may be.
class CapabilityContext {
  final CapabilityPrincipal? principal;
  final int nowMs;
  final int maxAgeMs;

  const CapabilityContext({
    required this.principal,
    required this.nowMs,
    required this.maxAgeMs,
  });
}

/// Reason codes the client itself assigns (server codes pass through).
abstract final class CapabilityReasonCodes {
  static const loading = 'projection_loading';
  static const notSignedIn = 'not_signed_in';
  static const loadFailed = 'projection_load_failed';
  static const malformed = 'projection_malformed';
  static const clientContractUnavailable = 'client_contract_unavailable';
  static const authorityUnavailable = 'release_authority_unavailable';
}

class CapabilityProjection {
  final CapabilityReleaseState releaseState;
  final String reasonCode;
  final Set<String> admittedOperationIds;
  final bool complete;
  final CapabilityPrincipal? principal;

  /// Client clock at receipt; null for a projection never fetched.
  final int? fetchedAtMs;

  const CapabilityProjection._({
    required this.releaseState,
    required this.reasonCode,
    required this.admittedOperationIds,
    required this.complete,
    required this.principal,
    required this.fetchedAtMs,
  });

  /// Nothing admitted, for [reasonCode] (loading, failure, signed out, ...).
  const CapabilityProjection.unavailable(String reasonCode)
      : this._(
          releaseState: CapabilityReleaseState.unavailable,
          reasonCode: reasonCode,
          admittedOperationIds: const <String>{},
          complete: false,
          principal: null,
          fetchedAtMs: null,
        );

  /// A fetched projection. Use [CapabilityProjectionParser] for wire data.
  factory CapabilityProjection.fetched({
    required CapabilityReleaseState releaseState,
    required String reasonCode,
    required Iterable<String> admittedOperationIds,
    required bool complete,
    required CapabilityPrincipal principal,
    required int fetchedAtMs,
  }) {
    final admitted = releaseState == CapabilityReleaseState.admitted;
    return CapabilityProjection._(
      releaseState: releaseState,
      reasonCode: reasonCode,
      // A non-ADMITTED release never carries admitted ids, whatever it lists.
      admittedOperationIds:
          admitted ? Set.unmodifiable(admittedOperationIds) : const <String>{},
      complete: complete,
      principal: principal,
      fetchedAtMs: fetchedAtMs,
    );
  }

  CapabilityUsability usability(CapabilityContext context) {
    if (releaseState == CapabilityReleaseState.unavailable) {
      return reasonCode == CapabilityReasonCodes.loading
          ? CapabilityUsability.loading
          : CapabilityUsability.unavailable;
    }
    if (releaseState == CapabilityReleaseState.authorityUnavailable) {
      return CapabilityUsability.authorityUnavailable;
    }
    if (context.principal == null || context.principal != principal) {
      return CapabilityUsability.otherPrincipal;
    }
    if (!complete) return CapabilityUsability.incomplete;
    final fetched = fetchedAtMs;
    if (fetched == null ||
        context.nowMs < fetched ||
        context.nowMs - fetched > context.maxAgeMs) {
      // A clock that moved backwards is treated as stale, not as fresh.
      return CapabilityUsability.stale;
    }
    return CapabilityUsability.usable;
  }

  /// True only for a usable projection that lists [operationId]. A null id
  /// (no catalogue operation mapped yet) is never admitted.
  bool admits(String? operationId, CapabilityContext context) {
    if (operationId == null || operationId.isEmpty) return false;
    if (usability(context) != CapabilityUsability.usable) return false;
    return admittedOperationIds.contains(operationId);
  }
}
