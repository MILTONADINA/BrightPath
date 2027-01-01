/** Feature 49 FR-021: journey evidence records, entered by one person and verified by another. */
import { unwrapEnvelope } from './academic-versions';
import { backendApi } from './backendApi';

export const JOURNEYS = [
  'DIRECTORY',
  'CONTACT',
  'COMMUNICATION',
  'PAYMENT',
  'CONTRIBUTION',
  'EMPLOYER_IMPORT',
  'APPLICATION',
  'SHORTLIST',
  'EVENT',
  'CAPACITY',
] as const;
export const JOURNEY_EVIDENCE_KINDS = ['CONSENT', 'PRIVACY', 'RECOVERY'] as const;
export type Journey = (typeof JOURNEYS)[number];
export type JourneyEvidenceKind = (typeof JOURNEY_EVIDENCE_KINDS)[number];
export type JourneyEndReason = 'ENDED' | 'WITHDRAWN';

export interface JourneyRecord {
  id: string;
  journey: Journey;
  consent_statement: string | null;
  privacy_statement: string | null;
  recovery_statement: string | null;
  valid_until: string;
  record_digest: string;
  status: 'ENTERED' | 'VERIFIED' | 'SUBMITTED' | 'PUBLISHED';
  ended: { evidence: JourneyEvidenceKind; reason: JourneyEndReason }[];
}

export interface JourneyRecordPage {
  data: JourneyRecord[];
  next_cursor: string | null;
}

export interface JourneyRecordInput {
  journey: Journey;
  consent_statement?: string;
  privacy_statement?: string;
  recovery_statement?: string;
  valid_until: string;
}

const BASE = '/alumni/outcomes/journey-records';
const EVIDENCE = '/alumni/outcomes/evidence/journeys';

async function send(url: string, school: string, intentId: string, body: object): Promise<void> {
  await backendApi.post(
    url,
    { ...body, organization_id: school, intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } }
  );
}

export async function listJourneyRecords(
  school: string,
  after?: string
): Promise<JourneyRecordPage> {
  const { data } = await backendApi.get(BASE, {
    params: { organization_id: school, limit: 25, ...(after ? { after } : {}) },
  });
  return unwrapEnvelope<JourneyRecordPage>(data);
}

export const enterJourneyRecord = (school: string, input: JourneyRecordInput, intentId: string) =>
  send(BASE, school, intentId, input);

export const verifyJourneyRecord = (school: string, record: JourneyRecord, intentId: string) =>
  send(`${BASE}/${encodeURIComponent(record.id)}/verify`, school, intentId, {
    reviewed_digest: record.record_digest,
  });

export const submitJourneyRecord = (school: string, record: JourneyRecord, intentId: string) =>
  send(EVIDENCE, school, intentId, { receipt_id: record.id });

export const publishJourneyRecord = (school: string, record: JourneyRecord, intentId: string) =>
  send(`${EVIDENCE}/${encodeURIComponent(record.id)}/publish`, school, intentId, {
    reviewed_digest: record.record_digest,
  });

export const endJourneyEvidence = (
  school: string,
  recordId: string,
  evidence: JourneyEvidenceKind,
  reason: JourneyEndReason,
  intentId: string
) => send(`${BASE}/${encodeURIComponent(recordId)}/end`, school, intentId, { evidence, reason });
