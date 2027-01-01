/** Feature 17: partition writes and the two-person link of two staff records. */
import { backendApi } from './backendApi';
import type { StaffDataPartition } from './hr-employments';

export const LINK_PROOF_CLASSES = [
  'identity_document_seen',
  'school_records_compared',
  'person_confirmed',
] as const;
export type LinkProofClass = (typeof LINK_PROOF_CLASSES)[number];

export interface HrLinkProposal {
  id: string;
  left_staff_id: string;
  right_staff_id: string;
  left_name: string;
  right_name: string;
  proof_class: LinkProofClass;
  version: number;
  state: 'proposed' | 'confirmed';
  can_confirm: boolean;
}

export interface HrLinkProposalPage {
  data: HrLinkProposal[];
  next_cursor: string | null;
}

const enc = encodeURIComponent;
const intent = (id: string) => ({ headers: { 'Idempotency-Key': id } });

export async function writeStaffPartition(
  employmentId: string,
  partition: StaffDataPartition,
  intentId: string,
  values: Record<string, string | number>,
): Promise<void> {
  await backendApi.post(
    `/hr/employments/${enc(employmentId)}/partitions/${enc(partition)}`,
    { intent_id: intentId, ...values },
    intent(intentId),
  );
}

export async function listLinkProposals(organizationId: string, cursor?: string): Promise<HrLinkProposalPage> {
  const { data } = await backendApi.get<HrLinkProposalPage>(
    `/hr/schools/${enc(organizationId)}/linkage-proposals`,
    { params: cursor ? { cursor } : {} },
  );
  return data;
}

export async function proposeLink(
  organizationId: string,
  intentId: string,
  input: { left_staff_id: string; right_staff_id: string; proof_class: LinkProofClass },
): Promise<void> {
  await backendApi.post(
    `/hr/schools/${enc(organizationId)}/linkage-proposals`,
    { intent_id: intentId, ...input },
    intent(intentId),
  );
}

export async function confirmLink(proposalId: string, intentId: string, expectedVersion: number): Promise<void> {
  await backendApi.post(
    `/hr/linkage-proposals/${enc(proposalId)}/confirm`,
    { intent_id: intentId, expected_version: expectedVersion },
    intent(intentId),
  );
}
