import { SetMetadata } from '@nestjs/common';

/**
 * Feature 21 FR-012/FR-021 and US-21.9 (BP-PAYER-LINK-001,
 * BP-PAYER-LINK-AC-001): a finance read route opts in, on the server, to
 * admission by a live learner relationship purpose rather than by a legacy
 * `student_guardians` row alone.
 *
 * - `guardian` admits the learner summary the guardian read already returns.
 * - `payer` admits only the payer's delegated obligations
 *   (`parentPayerObligationView`); it grants no grade, attendance or family
 *   record (RBAC.md:51-52, rule R4 of the P3 matrix).
 *
 * The metadata is a code declaration on the handler/class. No header, query,
 * body, token claim or route visibility is an input to it (FR-009), and a
 * route without it keeps the legacy guardian-link behaviour byte-for-byte.
 */
export const RELATIONSHIP_READ_PURPOSES_KEY = 'relationship.read.purposes';

/** A relationship purpose that may admit a finance read route. */
export type RelationshipReadPurpose = 'guardian' | 'payer';

/**
 * What admitted the request: the two relationship purposes plus the learner
 * reading their own record (unchanged self branch).
 */
export type RelationshipReadAudience = RelationshipReadPurpose | 'self';

/**
 * Declare which live relationship purposes may admit this read route.
 * Emergency-contact, pickup, sponsor and communication purposes are refused by
 * construction because they are not in this closed vocabulary.
 */
export const RelationshipReadPurposes = (
  ...purposes: RelationshipReadPurpose[]
) => SetMetadata(RELATIONSHIP_READ_PURPOSES_KEY, purposes);
