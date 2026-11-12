/**
 * FR-025 (BP-BLUEPRINT-0591-001): a recognition field appears on a transcript only when
 * an approved award decision exists AND the issuer disclosure policy authorizes it.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { AxiosError } from 'axios';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

import { RecognitionFieldsCheck } from './RecognitionFieldsCheck';

const REQUEST = '55555555-5555-4555-8555-555555555555';

function httpError(status: number, code: string) {
  const error = new AxiosError(code, 'ERR_BAD_RESPONSE');
  error.response = { status, data: { error: { code, message: code } }, statusText: '', headers: {}, config: {} as never };
  return error;
}

function renderCheck(online = true) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={qc}><RecognitionFieldsCheck online={online} /></QueryClientProvider>);
  fireEvent.change(screen.getByLabelText(/transcript request id/i), { target: { value: REQUEST } });
  fireEvent.change(screen.getByLabelText(/issuer/i), { target: { value: 'registrar-office' } });
  fireEvent.click(screen.getByRole('button', { name: /check fields/i }));
}

describe('FR-025 transcript recognition fields', () => {
  beforeEach(() => { get.mockReset(); post.mockReset(); });

  it('lists only server-published fields as may-appear and the rest as withheld with reasons', async () => {
    get.mockResolvedValue({ data: {
      published: ['first_class'],
      withheld: [{ award_code: 'deans_award', reason: 'disclosure_not_authorized' }],
      issuer_id: 'registrar-office', schema_version: 3,
    } });
    renderCheck();
    const result = await screen.findByTestId('recognition-fields-result');
    expect(within(result).getByText('May appear on this transcript')).toBeTruthy();
    expect(within(result).getByText('first_class')).toBeTruthy();
    const withheld = within(result).getByRole('list', { name: /withheld recognition fields/i });
    expect(within(withheld).getByText('deans_award')).toBeTruthy();
    expect(within(withheld).getByText(/does not authorize this field/i)).toBeTruthy();
    expect(get).toHaveBeenCalledWith(
      `/grades/transcript-requests/${REQUEST}/recognition-fields`,
      { params: { issuer_id: 'registrar-office' } },
    );
  });

  it('shows the denied state for a caller without registrar authority', async () => {
    get.mockRejectedValue(httpError(403, 'FORBIDDEN'));
    renderCheck();
    expect(await screen.findByTestId('decision-denied')).toBeTruthy();
  });

  it('does not query while offline (online-only)', async () => {
    renderCheck(false);
    await waitFor(() => expect(get).not.toHaveBeenCalled());
    expect((screen.getByRole('button', { name: /check fields/i }) as HTMLButtonElement).disabled).toBe(true);
  });
});
