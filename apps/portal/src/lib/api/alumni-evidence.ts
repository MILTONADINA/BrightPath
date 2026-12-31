// J177, J178, J179: governed evidence in force. Backend: the three
// alumni-*-evidence controllers, and alumni-evidence-queue.controller.ts for
// what submit and publish pick from.
import { backendApi } from './backendApi';
import type { AlumniMutationIdentity } from './alumni-onboarding';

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

export interface PendingSubmission {
  submission_id: string;
  subject_key: string;
  reason: string;
  submitted_by: string;
  expires_at: string;
}

export interface VerifiedReceipt {
  receipt_id: string;
  reason: string;
  snapshot_at: string;
  expires_at: string;
  submitted: boolean;
}

interface QueuePage<T> {
  data: T[];
  next_cursor: string | null;
}

async function queuePage<T>(
  kind: 'receipts' | 'submissions',
  family: EvidenceFamilyKey,
  organizationId: string,
  after?: string,
): Promise<QueuePage<T>> {
  const { data } = await backendApi.get<QueuePage<T>>(
    `/alumni/outcomes/schools/${encodeURIComponent(organizationId)}/evidence-${kind}/${family}`,
    { params: { limit: 25, ...(after ? { after } : {}) } },
  );
  return data;
}

export const listVerifiedReceipts = (family: EvidenceFamilyKey, organizationId: string, after?: string) =>
  queuePage<VerifiedReceipt>('receipts', family, organizationId, after);

export const listPendingSubmissions = (family: EvidenceFamilyKey, organizationId: string, after?: string) =>
  queuePage<PendingSubmission>('submissions', family, organizationId, after);

const keyed = (identity: AlumniMutationIdentity) => ({
  headers: { 'Idempotency-Key': identity.idempotencyKey },
});

export async function submitEvidenceReceipt(
  family: EvidenceFamilyKey,
  organizationId: string,
  receiptId: string,
  identity: AlumniMutationIdentity,
): Promise<void> {
  await backendApi.post(
    `/alumni/outcomes/evidence/${family}`,
    { organization_id: organizationId, receipt_id: receiptId },
    keyed(identity),
  );
}

export async function publishEvidenceSubmission(
  family: EvidenceFamilyKey,
  organizationId: string,
  submissionId: string,
  identity: AlumniMutationIdentity,
): Promise<void> {
  await backendApi.post(
    `/alumni/outcomes/evidence/${family}/${encodeURIComponent(submissionId)}/publish`,
    { organization_id: organizationId },
    keyed(identity),
  );
}
