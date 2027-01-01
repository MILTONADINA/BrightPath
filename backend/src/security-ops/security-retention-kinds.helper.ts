import type { SecurityOperationsCapability } from '../common/capabilities/security-operations.capabilities';
import type { RetentionRecordKind } from './security-retention-publish.helper';

/** The capability that already governs each kind of record. */
export const KIND_CAPABILITY: Record<
  RetentionRecordKind,
  SecurityOperationsCapability
> = {
  incident_evidence: 'security.incident.review',
  visitor_entry: 'security.visitor.record',
  round_observation: 'security.round.record',
};
export const ANY_KIND = Object.values(KIND_CAPABILITY);

export interface RetentionPolicyDraftInput {
  intent_id: string;
  reason: string;
  record_kind: RetentionRecordKind;
  retention_class: string;
  period_days: number;
}
