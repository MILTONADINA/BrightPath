import { expect } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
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

export const SCHOOL = '66666666-6666-4666-8666-666666666666';

/** What the product's pick lists answer, by route (FR-040). */
export function actList(url: string, params?: { kind?: string; act?: string }) {
  const rows: Record<string, { id: string; label: string }[]> = {
    examiner: [{ id: EXAMINER, label: 'Dr Examiner' }],
    appointment: [{ id: APPOINTMENT, label: 'Dr Examiner (external)' }],
    interval: [{ id: INTERVAL, label: 'Defence time 2026-12-01 09:00 UTC' }],
    defence: [{ id: DEFENCE, label: 'Defence recorded (attended)' }],
    source: [{ id: SOURCE, label: 'Examination decision Pass' }],
  };
  const key = url.endsWith('/people') ? (params?.act ?? '') : (params?.kind ?? '');
  return { data: { items: rows[key] ?? [], next_cursor: null } };
}

export const SOURCE = '77777777-7777-4777-8777-777777777777';
export const SOURCE_REF = `examination-decision:${SOURCE}`;

/** Opens one MUI pick list and takes the named row, waiting for the server's page. */
export async function pick(label: RegExp, option: RegExp) {
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: label })).not.toHaveAttribute('aria-disabled'),
  );
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
}
