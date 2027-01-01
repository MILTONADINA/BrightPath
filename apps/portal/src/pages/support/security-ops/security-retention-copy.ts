import type { RecordKind } from '@/hooks/useSecurityRetentionPolicies';

export const RECORD_KIND_LABELS: Record<RecordKind, string> = {
  visitor_entry: 'Visitor entries',
  round_observation: 'Round observations',
  incident_evidence: 'Incident evidence',
};
