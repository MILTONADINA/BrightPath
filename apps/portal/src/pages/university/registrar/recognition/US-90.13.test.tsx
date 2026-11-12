/**
 * US-90.13 (BP-BLUEPRINT-0591-AC-001): a held award without transcript disclosure
 * permission stays off the transcript, while the private award projection persists.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

import { RecognitionPanel } from './RecognitionPanel';

const STUDENT = '11111111-1111-4111-8111-111111111111';
const REQUEST = '55555555-5555-4555-8555-555555555555';

function renderPanel() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={qc}><RecognitionPanel /></QueryClientProvider>);
}

describe('US-90.13 recognition fields need award and issuer disclosure', () => {
  beforeEach(() => { get.mockReset(); post.mockReset(); });

  it('BP-BLUEPRINT-0591-AC-001 omits recognition fields from the transcript unless award and issuer disclosure both permit', async () => {
    get.mockImplementation((url: string) => {
      if (url.includes('/award-projections')) {
        return Promise.resolve({ data: [{
          id: 'a0000000-0000-4000-8000-000000000001', student_id: STUDENT, award_code: 'first_class',
          projection_no: 1, rule_version_no: 1, decision_id: '99999999-9999-4999-8999-999999999999',
          outcome: 'recognised', withheld_reason: null, audience: 'issuer_transcript', published: true,
          created_at: '2026-11-01T00:00:00.000Z',
        }] });
      }
      return Promise.resolve({ data: {
        published: [],
        withheld: [{ award_code: 'first_class', reason: 'disclosure_not_authorized' }],
        issuer_id: 'external-issuer', schema_version: 1,
      } });
    });
    renderPanel();

    // The private award projection persists.
    fireEvent.change(screen.getByLabelText(/learner id/i), { target: { value: STUDENT } });
    fireEvent.click(screen.getByRole('button', { name: /show decisions/i }));
    expect(await screen.findByTestId('award-projection-a0000000-0000-4000-8000-000000000001')).toBeTruthy();

    // ...but the transcript for an issuer whose policy does not authorize it lacks the field.
    fireEvent.change(screen.getByLabelText(/transcript request id/i), { target: { value: REQUEST } });
    fireEvent.change(screen.getByLabelText(/^issuer/i), { target: { value: 'external-issuer' } });
    fireEvent.click(screen.getByRole('button', { name: /check fields/i }));
    const result = await screen.findByTestId('recognition-fields-result');
    expect(within(result).queryByText('May appear on this transcript')).toBeNull();
    expect(within(result).getByText('Withheld from this transcript')).toBeTruthy();
    expect(within(result).getByText(/does not authorize this field/i)).toBeTruthy();
  });

  it('withholds every award when no issuer disclosure policy is configured', async () => {
    get.mockResolvedValue({ data: {
      published: [],
      withheld: [{ award_code: 'first_class', reason: 'policy_not_configured' }],
      issuer_id: 'external-issuer', schema_version: null,
    } });
    renderPanel();
    fireEvent.change(screen.getByLabelText(/transcript request id/i), { target: { value: REQUEST } });
    fireEvent.change(screen.getByLabelText(/^issuer/i), { target: { value: 'external-issuer' } });
    fireEvent.click(screen.getByRole('button', { name: /check fields/i }));
    const result = await screen.findByTestId('recognition-fields-result');
    expect(within(result).getByText(/no disclosure policy configured/i)).toBeTruthy();
    expect(within(result).getByText(/No issuer disclosure policy is configured/)).toBeTruthy();
    expect(within(result).queryByText('May appear on this transcript')).toBeNull();
  });
});
