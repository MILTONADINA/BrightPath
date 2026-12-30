// J177, J178, J179: governed evidence in force. Backend: the three
// alumni-*-evidence controllers. Read only: the server publishes no list of
// verified receipts or pending submissions to pick from.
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
