/**
 * Feature 21 wire types, mirrored from backend/src/identity/dto/*.dto.ts.
 *
 * These mirror the backend DTOs until the shared OpenAPI projection is
 * regenerated (CLAUDE.md rule 10); the backend remains authoritative and every
 * field here is read as the server sends it. Optional display fields are not
 * yet emitted by the backend (FR-007 open questions) and render a neutral
 * fallback when absent.
 */

export type IdentityRelationshipPurpose =
  | "guardian"
  | "payer"
  | "sponsor"
  | "pickup"
  | "emergency_contact"
  | "communication";

export type IdentityRelationshipPartyType = "guardian" | "principal";

export type IdentityRelationshipState =
  | "active"
  | "narrowed"
  | "disputed"
  | "superseded"
  | "revoked";

export type IdentityPatchTransition = "narrow" | "dispute" | "supersede";

export type IdentityContactChannel = "email" | "phone";

/** IdentityInvitationIssueDto (POST /identity/invitations). */
export interface IdentityInvitationIssueBody {
  intent_id: string;
  organization_id: string;
  contact_email: string;
  capability_ceiling_ref: string;
}

/**
 * IdentityInvitationIssuedWithLinkDto. `expires_at` is server-issued, never a
 * client constant. `setup_link` is the one-time link (INV-SEC-218): present only
 * on the first issue of an intent, held in component state, never persisted.
 */
export interface IdentityInvitationIssued {
  id: string;
  state: string;
  expires_at: string;
  version: number;
  setup_link?: string;
  link_shown?: boolean;
}

/** IdentityInvitationAcceptDto. The token never enters a query key or storage. */
export interface IdentityInvitationAcceptBody {
  intent_id: string;
  token: string;
}

export interface IdentityInvitationRevokeBody {
  intent_id: string;
  expected_version: number;
}

/** IdentityInvitationReissueDto (POST /identity/invitations/:id/reissue, INV-SEC-221). */
export interface IdentityInvitationReissueBody {
  intent_id: string;
  expected_version: number;
}

/** IdentityRecoveryLinkIssueDto (POST /identity/users/:userId/recovery-link, INV-SEC-220). */
export interface IdentityRecoveryLinkBody {
  intent_id: string;
}

/**
 * IdentityRecoveryLinkIssuedDto. `recovery_link` is the one-time reset link:
 * present only on the first call of an intent, held in component state, never
 * persisted.
 */
export interface IdentityRecoveryLinkIssued {
  user_id: string;
  recovery_link?: string;
  link_shown: boolean;
}

/** IdentityContextDto: ids only today; `display_name` is not yet emitted. */
export interface IdentityContext {
  tenant_id: string;
  organization_id: string | null;
  display_name?: string | null;
}

export interface IdentityContextList {
  items: IdentityContext[];
  /** False when the server holds more contexts than this page (at most 100). */
  complete: boolean;
  /** School id to pass as the next cursor; null on the last page. */
  next_cursor: string | null;
}

export interface IdentityContextSelectBody {
  intent_id: string;
  organization_id?: string;
}

/** IdentityContactChangeStartDto (POST /identity/contact-changes, 202). */
export interface IdentityContactChangeBody {
  intent_id: string;
  channel: IdentityContactChannel;
  /** Email for channel email, E.164 for phone; never stored by the server. */
  new_contact: string;
  /** The current contact is lost: the school confirms it out of band. */
  old_channel_lost?: boolean;
}

export type IdentityContactChangeState =
  | "open"
  | "old_proven"
  | "new_proven"
  | "completed"
  | "disputed"
  | "cancelled"
  | "expired";

/** IdentityContactChangeViewDto: never carries a contact value. */
export interface IdentityContactChange {
  id: string;
  state: IdentityContactChangeState;
  channel: IdentityContactChannel;
  old_proof_method: "code" | "operator_assisted";
  awaiting_second_administrator: boolean;
  expires_at: string;
  version: number;
}

/** IdentityContactChangeCurrentDto (GET /identity/contact-changes/current). */
export interface IdentityContactChangeCurrent {
  item: IdentityContactChange | null;
}

export interface IdentityContactChangeProveOldBody {
  code: string;
}

export interface IdentityContactChangeProveNewBody {
  code: string;
  new_contact: string;
}

/** The screen-level summary of a change (proof pending, disputed, completed). */
export interface IdentityContactChangeResult {
  state?: "proof_pending" | "disputed" | "completed" | "ended";
}

/** IdentityLearnerRelationshipDto. Proof and party name are not yet emitted. */
export interface IdentityLearnerRelationship {
  id: string;
  learner_id: string;
  party_type: IdentityRelationshipPartyType;
  party_id: string;
  purpose: IdentityRelationshipPurpose;
  state: IdentityRelationshipState;
  effective_from: string;
  effective_to: string | null;
  version: number;
  party_display_name?: string | null;
  proof_recorded?: boolean | null;
}

/** IdentityLearnerRelationshipPageDto (GET /learners/:id/relationships). */
export interface IdentityLearnerRelationshipPage {
  items: IdentityLearnerRelationship[];
  next_cursor: string | null;
  complete: boolean;
}

/**
 * IdentityGuardianSelfViewLearnerDto (GET /relationships/me/learners,
 * `backend/src/identity/dto/identity-guardian-self-view.dto.ts`). The response
 * names no guardian and no tenant: the server derives both from the session
 * (FR-009), so the client never chooses whose learners it reads.
 */
export interface IdentitySelfViewLearner {
  learner_id: string;
  /** The leaf school the live relationships are held at (ADR-006). */
  organization_id: string;
  /** Present only where the guardian purpose is live. */
  learner_name?: string;
  /** Live, admitted purposes at that school; never a role label. */
  purposes: IdentityRelationshipPurpose[];
}

export interface IdentitySelfViewPage {
  items: IdentitySelfViewLearner[];
  next_cursor: string | null;
  complete: boolean;
}

export interface IdentityRelationshipListQuery {
  cursor?: string;
  limit?: number;
  purpose?: IdentityRelationshipPurpose;
}

/** IdentityLearnerRelationshipEstablishDto (POST /relationships, 201). */
export interface IdentityRelationshipEstablishBody {
  intent_id: string;
  learner_id: string;
  party_type: IdentityRelationshipPartyType;
  party_id: string;
  purpose: IdentityRelationshipPurpose;
  effective_from: string;
  effective_to?: string;
  proof_ref: string;
  consent_basis_ref?: string;
  custody_restriction_ref?: string;
}

export interface IdentityRelationshipTransitionBody {
  intent_id: string;
  transition: IdentityPatchTransition;
  expected_version: number;
  effective_to?: string;
  evidence_ref?: string;
}

export interface IdentityRelationshipRevokeBody {
  intent_id: string;
  expected_version: number;
  evidence_ref?: string;
}
