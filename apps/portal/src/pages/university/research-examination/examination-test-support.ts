/** Shared fixtures for the feature-77 examination behaviour tests (not production code). */

export const PROJECT = '11111111-1111-4111-8111-111111111111';
export const EXAMINER = '22222222-2222-4222-8222-222222222222';
export const APPOINTMENT = '33333333-3333-4333-8333-333333333333';
export const INTERVAL = '44444444-4444-4444-8444-444444444444';
export const DEFENCE = '55555555-5555-4555-8555-555555555555';

export function backendRefusal(
  status: number,
  code: string,
  details?: Record<string, unknown>,
  requestId = 'req-test-1',
) {
  return {
    isAxiosError: true,
    response: {
      status,
      headers: { 'x-request-id': requestId },
      data: { success: false, data: null, error: { code, message: code, ...(details && { details }) } },
    },
  };
}

/** No response: the outcome of the write is unknown. */
export function networkLoss() {
  return { isAxiosError: true, message: 'Network Error' };
}

export const MINIMISED = { examinerRef: '22222222', purpose: 'examination' as const };
