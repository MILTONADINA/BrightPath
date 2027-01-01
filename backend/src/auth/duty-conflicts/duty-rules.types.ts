/** Feature 82 FR-015..FR-017: versioned, append-only duty-conflict rules. */
export type DutyRuleScope =
  | { kind: 'PLATFORM' }
  | { kind: 'SCHOOL'; tenantId: string; organizationId: string };

export interface DutyPair {
  operation_a: string;
  operation_b: string;
}

export interface DutyRuleActor {
  principalId: string;
  sessionId: string | null;
  impersonated: boolean;
}

export interface DraftRecord {
  id: string;
  base_version: number;
  pairs: DutyPair[];
  reason: string;
  drafted_by: string;
  drafted_at: Date;
  intent_id: string;
  request_digest: string;
}

export interface ApprovalRecord {
  draft_id: string;
  approved_by: string;
  approved_at: Date;
  intent_id: string;
  request_digest: string;
}

export interface PublicationRecord {
  draft_id: string;
  version_no: number;
  published_by: string;
  published_at: Date;
  effective_from: Date;
  intent_id: string;
  request_digest: string;
}

export type NewDraft = Omit<DraftRecord, 'id' | 'drafted_at'>;
export type NewApproval = Omit<ApprovalRecord, 'approved_at'> & {
  drafted_by: string;
};
export type NewPublication = Omit<
  PublicationRecord,
  'published_at' | 'effective_from'
> & {
  drafted_by: string;
  /** Kept on the platform publication, whose publisher must differ from it. */
  approved_by: string;
  effective_from: Date | null;
};

/**
 * One scope's rule facts. Every method is bound to that scope, so a caller
 * cannot name another tenant or school. Inserts return null when a unique key
 * already holds the row; nothing is updated or deleted.
 */
export interface DutyRuleRepository {
  /** The school is a school of this tenant; always true for the platform. */
  scopeExists(): Promise<boolean>;
  findDraft(id: string): Promise<DraftRecord | null>;
  findDraftByIntent(
    intentId: string,
    equivalent?: { author: string; digest: string },
  ): Promise<DraftRecord | null>;
  findApproval(draftId: string): Promise<ApprovalRecord | null>;
  findApprovalByIntent(intentId: string): Promise<ApprovalRecord | null>;
  findPublication(draftId: string): Promise<PublicationRecord | null>;
  findPublicationByIntent(intentId: string): Promise<PublicationRecord | null>;
  latestVersionNo(): Promise<number>;
  insertDraft(input: NewDraft): Promise<DraftRecord | null>;
  insertApproval(input: NewApproval): Promise<ApprovalRecord | null>;
  insertPublication(input: NewPublication): Promise<PublicationRecord | null>;
  /** Newest draft first, with id as tie-breaker. */
  listDrafts(input: { take: number; cursor?: string }): Promise<DraftRecord[]>;
}
