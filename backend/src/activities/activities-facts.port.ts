import type {
  ConsentState,
  CustodyState,
  ScanState,
} from '../common/graph-activities-policy-helper';

/**
 * Read-only facts owned by other graph features (BPA-IDENTITY-RELATIONSHIPS
 * consent and custody, BPB-API-FILE-ISSUANCE scan state, LB-07 corrector). This
 * feature consumes them at commit time through this port and never stores a
 * second copy of their truth. Every method is scoped to one school leaf.
 */
export const ACTIVITY_FACTS_PORT = Symbol('ACTIVITY_FACTS_PORT');

export interface LeafScope {
  tenantId: string;
  organizationId: string;
}

export type ConsentPurpose =
  'activity_participation' | 'activity_recognition' | 'activity_media';

export interface ConsentFact {
  state: ConsentState;
  consentRef: string | null;
  checkedAt: Date;
  /** Audience the consent covers; null when no audience is on record (fails closed). */
  grantedAudience: string | null;
}

export interface CustodyFact {
  state: CustodyState;
  custodyRef: string | null;
  checkedAt: Date;
}

export interface ActivityFactsPort {
  /** Learner exists in the leaf (including soft-deleted rows); false answers 404. */
  learnerExistsInLeaf(scope: LeafScope, learnerId: string): Promise<boolean>;
  /** Learner is active in the leaf: not soft-deleted and current_status 'active'. */
  learnerEligibleInLeaf(scope: LeafScope, learnerId: string): Promise<boolean>;
  readConsent(
    scope: LeafScope,
    learnerId: string,
    purpose: ConsentPurpose,
  ): Promise<ConsentFact>;
  readCustody(scope: LeafScope, learnerId: string): Promise<CustodyFact>;
  readMediaScan(scope: LeafScope, mediaObjectId: string): Promise<ScanState>;
  /** LB-07: the configured corrector for a school is a school policy value; none is defaulted. */
  readConfiguredCorrector(scope: LeafScope): Promise<string | null>;
}
