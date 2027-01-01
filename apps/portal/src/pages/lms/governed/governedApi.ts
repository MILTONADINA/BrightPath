/** Same-origin calls of the governed records page; paths come from the generated operations. */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/backend-api';
import { unwrapEnvelope } from '@/lib/api/academic-versions';
import type { Family } from './governedCopy';

export interface GovernedRow {
  id: string;
  chainId: string;
  version: number;
  stage: 'draft' | 'published';
  action: string;
  reason: string;
  policyRef?: string;
  proofKind?: string;
  receiptRef?: string;
  items?: { kind: string; contributionId: string }[];
  createdAt: string;
  inForce: boolean;
  publishable: boolean;
  subjects: string[];
}

export interface Page<T> {
  items: T[];
  nextAfter: string | null;
}

const DRAFTS = {
  'discussion-holds': API_OPERATIONS.LmsGovernedRecordsController_draftHold,
  'discussion-retention': API_OPERATIONS.LmsGovernedRecordsController_draftPlan,
  'offline-quiz-proofs': API_OPERATIONS.LmsGovernedRecordsController_draftProof,
};

async function call<T>(
  operation: { method: string; path: string },
  path: Record<string, string>,
  options: { params?: object; data?: object } = {}
): Promise<T> {
  const url = operation.path
    .replace('/api/v1', '')
    .replace(/\{(\w+)\}/g, (_match, name: string) => encodeURIComponent(path[name] ?? ''));
  const { data } = await backendApi.request({ method: operation.method, url, ...options });
  return unwrapEnvelope<T>(data);
}

export const listRecords = (family: Family, schoolId: string, after?: string, chainId?: string) =>
  call<Page<GovernedRow>>(
    API_OPERATIONS.LmsGovernedRecordsReadsController_records,
    { family },
    { params: { schoolId, after, chainId } }
  );

export const listPosts = (family: Family, schoolId: string, after?: string) =>
  call<Page<{ id: string; label: string }>>(
    API_OPERATIONS.LmsGovernedRecordsReadsController_contributions,
    { family },
    { params: { schoolId, after } }
  );

export const draftRecord = (family: Family, data: object) => call<GovernedRow>(DRAFTS[family], {}, { data });

export const publishRecord = (family: Family, draftId: string, data: object) =>
  call<GovernedRow>(API_OPERATIONS.LmsGovernedRecordsController_publish, { family, draftId }, { data });
