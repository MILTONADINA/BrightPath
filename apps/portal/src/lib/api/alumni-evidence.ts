// J177, J178, J179: governed evidence in force. Backend: the three
// alumni-*-evidence controllers. No submit call: the server has no store of
// verified receipts to pick one from.
import { backendApi } from './backendApi';

export const EVIDENCE_FAMILIES = [
  { key: 'metric-values', label: 'Metric values' },
  { key: 'geography', label: 'Geography' },
  { key: 'journeys', label: 'Journeys' },
] as const;
export type EvidenceFamilyKey = (typeof EVIDENCE_FAMILIES)[number]['key'];

export interface EvidenceVersion {
  subject_key: string;
  version: number;
  as_of: string;
  expires_at: string;
  state: string;
}

export interface EvidencePage {
  data: EvidenceVersion[];
  next_cursor: string | null;
}

export async function listEvidenceInForce(
  family: EvidenceFamilyKey,
  organizationId: string,
  after?: string,
): Promise<EvidencePage> {
  const { data } = await backendApi.get<EvidencePage>(`/alumni/outcomes/evidence/${family}`, {
    params: { organization_id: organizationId, limit: 25, ...(after ? { after } : {}) },
  });
  return data;
}

export interface PendingEvidence {
  submission_id: string;
  subject_key: string;
  reason: string;
  snapshot_at: string;
  expires_at: string;
  submitted_by_me: boolean;
}

export async function listPendingEvidence(
  family: EvidenceFamilyKey,
  organizationId: string,
  after?: string,
): Promise<{ data: PendingEvidence[]; next_cursor: string | null }> {
  const { data } = await backendApi.get<{ data: PendingEvidence[]; next_cursor: string | null }>(
    `/alumni/outcomes/evidence/${family}/pending/submissions`,
    { params: { organization_id: organizationId, limit: 25, ...(after ? { after } : {}) } },
  );
  return data;
}

export async function publishEvidence(
  family: EvidenceFamilyKey,
  submissionId: string,
  organizationId: string,
): Promise<void> {
  await backendApi.post(`/alumni/outcomes/evidence/${family}/${submissionId}/publish`, {
    organization_id: organizationId,
  });
}
