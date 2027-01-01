/**
 * features/feature-09 FR-023 (BP-COMMS-PROVIDER-CHANNEL-001). Client for POST
 * /communication/dispatches. The backend answers 202 with the accepted message and one
 * operation ref per recipient; nothing is sent in the request. Route:
 * backend/src/communication/outbox/comm-dispatch-accept.controller.ts.
 */

import { backendApi } from './backendApi';

export const COMM_DISPATCH_PURPOSES = [
  'guardian_messaging',
  'payer_notices',
  'pickup_coordination',
  'emergency_contact',
] as const;
export type CommDispatchPurpose = (typeof COMM_DISPATCH_PURPOSES)[number];

export const COMM_DISPATCH_BODY_LIMIT = 1600;

export interface CommDispatchInput {
  intent_id: string;
  message_ref: string;
  audience_ref: string;
  channels: ['sms'];
  /** The digest of the previewed words; changed words are refused 409. */
  reviewed_digest: string;
}

export interface CommDispatchAccepted {
  message_id: string;
  intent_id: string;
  replayed: boolean;
  audience: {
    estimated: number | null;
    committed: number;
    excluded: number;
    status: 'NOT_MATERIALIZED' | 'PARTIAL' | 'COMPLETE';
  };
  operation_refs: string[];
}

export async function acceptCommDispatch(input: CommDispatchInput): Promise<CommDispatchAccepted> {
  const { data } = await backendApi.post<CommDispatchAccepted>('/communication/dispatches', input, {
    headers: { 'Idempotency-Key': input.intent_id },
  });
  return data;
}
