/**
 * Feature 90 FR-030: the closed steps of a transcript request (PROVISIONAL).
 * 'issued' belongs to the signed issuance alone; 'delivered', 'rejected' and
 * 'cancelled' are finished. Nothing leads back.
 */
export const REQUEST_STEPS: Readonly<Record<string, readonly string[]>> = {
  pending: ['processing', 'rejected'],
  processing: ['ready', 'rejected'],
  ready: ['delivered'],
};

export const FROM_STATUSES = ['pending', 'processing', 'ready'] as const;
export const TO_STATUSES = [
  'processing',
  'ready',
  'delivered',
  'rejected',
] as const;
export type ToStatus = (typeof TO_STATUSES)[number];

export const READ_CAPABILITY = 'transcript.request.read';
export const MOVE_CAPABILITY = 'transcript.prepare';

export const stepAllowed = (from: string, to: string): boolean =>
  Object.prototype.hasOwnProperty.call(REQUEST_STEPS, from) &&
  REQUEST_STEPS[from].includes(to);
