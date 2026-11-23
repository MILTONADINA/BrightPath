/**
 * Client-side checks for the relationship create form (P3 step 6, US-21.8).
 * UX only: they mirror IdentityLearnerRelationshipEstablishDto so a person
 * sees a plain inline message; the backend remains authoritative.
 */
import type {
  IdentityRelationshipPartyType,
  IdentityRelationshipPurpose,
} from "@/lib/api/identity/identity-api-types";
import { IDENTITY_COPY } from "./identity-copy";

/** Same order as RELATIONSHIP_PURPOSES in learner-relationship.rules.ts. */
export const RELATIONSHIP_CREATE_PURPOSES: readonly IdentityRelationshipPurpose[] = [
  "guardian",
  "payer",
  "sponsor",
  "pickup",
  "emergency_contact",
  "communication",
];

export interface RelationshipCreateValues {
  partyType: IdentityRelationshipPartyType;
  partyId: string;
  purpose: IdentityRelationshipPurpose;
  /** School-local calendar date, YYYY-MM-DD. */
  startDate: string;
  /** School-local calendar date, YYYY-MM-DD, or "" for no end. */
  endDate: string;
  proofRef: string;
}

export interface RelationshipCreateDraft extends Omit<RelationshipCreateValues, "purpose"> {
  purpose: IdentityRelationshipPurpose | "";
}

export type RelationshipCreateErrors = Partial<
  Record<"purpose" | "partyId" | "startDate" | "endDate" | "proofRef", string>
>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Same pattern as OPAQUE_REF in identity-learner-relationship.dto.ts. */
const OPAQUE_REF = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const C = IDENTITY_COPY.createRelationship;

export function trimDraft(draft: RelationshipCreateDraft): RelationshipCreateDraft {
  return { ...draft, partyId: draft.partyId.trim(), proofRef: draft.proofRef.trim() };
}

export function validateRelationshipDraft(draft: RelationshipCreateDraft): RelationshipCreateErrors {
  const d = trimDraft(draft);
  const errors: RelationshipCreateErrors = {};
  if (d.purpose === "") errors.purpose = C.purposeRequired;
  if (!UUID.test(d.partyId)) errors.partyId = C.partyIdInvalid;
  if (!DATE.test(d.startDate)) errors.startDate = C.startDateRequired;
  if (d.endDate !== "" && (!DATE.test(d.endDate) || (DATE.test(d.startDate) && d.endDate <= d.startDate))) {
    errors.endDate = C.endDateInvalid;
  }
  if (!OPAQUE_REF.test(d.proofRef)) errors.proofRef = C.proofRefInvalid;
  return errors;
}
