/**
 * US-60.4 - Fair hearing and reasoned findings (portal hearing scheduler).
 * Scenario "A hearing cannot be finalized by inferring waiver" and
 * "A finding is refused without notice or an advocate":
 * Finalize stays disabled, with the reason shown, until accessible notice, a
 * response opportunity and an advocate (or an approved exception) are recorded.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Route, Routes } from 'react-router-dom';
import { TestMemoryRouter } from '../../helpers/TestMemoryRouter';
import type { HearingFairProcessStatus, HearingReceipt } from '@/lib/api/disciplinary/conduct';

const mockFetchFairProcess = vi.fn();
const mockFinalize = vi.fn();
const mockRecordReceipt = vi.fn();
vi.mock('@/lib/api/disciplinary/conduct', () => ({
  fetchHearingFairProcess: (...args: unknown[]) => mockFetchFairProcess(...args),
  finalizeConductHearing: (...args: unknown[]) => mockFinalize(...args),
  recordHearingReceipt: (...args: unknown[]) => mockRecordReceipt(...args),
}));

let online = true;
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online }));

import HearingScheduler from '@/pages/conduct/HearingScheduler';

const HEARING_ID = '11111111-1111-4111-8111-111111111111';

function receipt(partial: Partial<HearingReceipt>): HearingReceipt {
  return {
    id: crypto.randomUUID(),
    receipt_kind: 'notice_delivered',
    party_role: null,
    accessible: false,
    delivered_on: null,
    created_at: '2026-11-01T08:00:00.000Z',
    ...partial,
  };
}

function status(receipts: HearingReceipt[], extra: Partial<HearingFairProcessStatus> = {}): HearingFairProcessStatus {
  return {
    hearing_id: HEARING_ID,
    hearing_date: '2026-11-20',
    is_final: false,
    receipts,
    approved_exception_id: null,
    allegations_total: 1,
    allegations_decided: 1,
    ...extra,
  };
}

const NOTICE = receipt({ receipt_kind: 'notice_delivered', accessible: true, delivered_on: '2026-11-10' });
const LEARNER_PRESENT = receipt({ receipt_kind: 'participant_present', party_role: 'learner' });
const LEARNER_ABSENT = receipt({ receipt_kind: 'absence_recorded', party_role: 'learner' });
const ADVOCATE_PRESENT = receipt({ receipt_kind: 'participant_present', party_role: 'advocate' });

function renderScheduler() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TestMemoryRouter initialEntries={[`/admin/conduct/hearings/${HEARING_ID}?case=22222222-2222-4222-8222-222222222222`]}>
        <Routes>
          <Route path="/admin/conduct/hearings/:hearingId" element={<HearingScheduler />} />
        </Routes>
      </TestMemoryRouter>
    </QueryClientProvider>,
  );
}

async function finalizeButton() {
  await screen.findByLabelText('Fair-process checklist');
  return screen.getByRole('button', { name: 'Finalize hearing' });
}

describe('US-60.4 finalize disabled until fair process', () => {
  beforeEach(() => {
    online = true;
    mockFetchFairProcess.mockReset();
    mockFinalize.mockReset();
    mockRecordReceipt.mockReset();
  });

  it('keeps Finalize disabled and names missing accessible notice', async () => {
    mockFetchFairProcess.mockResolvedValue(status([LEARNER_PRESENT, ADVOCATE_PRESENT]));
    renderScheduler();
    expect(await finalizeButton()).toBeDisabled();
    expect(screen.getByTestId('finalize-reason')).toHaveTextContent(
      'This hearing cannot be finalized: accessible notice has not been recorded yet.',
    );
  });

  it('does not count a notice that was not in an accessible format', async () => {
    const inaccessible = receipt({ receipt_kind: 'notice_delivered', accessible: false, delivered_on: '2026-11-10' });
    mockFetchFairProcess.mockResolvedValue(status([inaccessible, LEARNER_PRESENT, ADVOCATE_PRESENT]));
    renderScheduler();
    expect(await finalizeButton()).toBeDisabled();
    expect(screen.getByTestId('finalize-reason')).toHaveTextContent('accessible notice has not been recorded');
  });

  it('never reads silence as waiver: without presence or recorded absence Finalize stays off', async () => {
    mockFetchFairProcess.mockResolvedValue(status([NOTICE, ADVOCATE_PRESENT]));
    renderScheduler();
    expect(await finalizeButton()).toBeDisabled();
    expect(screen.getByTestId('finalize-reason')).toHaveTextContent('Absence is never taken as a waiver.');
  });

  it('refuses without an authorised advocate and no approved exception', async () => {
    mockFetchFairProcess.mockResolvedValue(status([NOTICE, LEARNER_ABSENT]));
    renderScheduler();
    expect(await finalizeButton()).toBeDisabled();
    expect(screen.getByTestId('finalize-reason')).toHaveTextContent('an authorised advocate has not been recorded');
  });

  it('refuses while a required accommodation is not provided', async () => {
    const required = receipt({ receipt_kind: 'accommodation_required' });
    mockFetchFairProcess.mockResolvedValue(status([NOTICE, LEARNER_PRESENT, ADVOCATE_PRESENT, required]));
    renderScheduler();
    expect(await finalizeButton()).toBeDisabled();
    expect(screen.getByTestId('finalize-reason')).toHaveTextContent('a required accommodation has not been provided');
  });

  it('enables Finalize once notice, response opportunity and advocate are recorded', async () => {
    mockFetchFairProcess.mockResolvedValue(status([NOTICE, LEARNER_ABSENT, ADVOCATE_PRESENT]));
    renderScheduler();
    expect(await finalizeButton()).toBeEnabled();
    expect(screen.getByTestId('finalize-reason')).toHaveTextContent('All fair-process conditions are recorded.');
  });

  it('accepts an approved exception in place of notice, response and advocate receipts', async () => {
    mockFetchFairProcess.mockResolvedValue(status([], { approved_exception_id: 'exc-1' }));
    renderScheduler();
    expect(await finalizeButton()).toBeEnabled();
    expect(screen.getByTestId('checklist-advocate')).toHaveTextContent('Met by approved exception');
  });

  it('keeps Finalize off when the fair-process status cannot be loaded', async () => {
    mockFetchFairProcess.mockRejectedValue({ response: { status: 500, data: {} } });
    renderScheduler();
    await screen.findByRole('button', { name: 'Try again' });
    expect(screen.getByRole('button', { name: 'Finalize hearing' })).toBeDisabled();
    expect(screen.getByTestId('finalize-reason')).toHaveTextContent('could not be confirmed');
  });

  it('keeps Finalize off and saves nothing while offline', async () => {
    online = false;
    renderScheduler();
    await waitFor(() =>
      expect(screen.getByTestId('finalize-reason')).toHaveTextContent('saves nothing'),
    );
    expect(screen.getByRole('button', { name: 'Finalize hearing' })).toBeDisabled();
    expect(mockFetchFairProcess).not.toHaveBeenCalled();
    expect(mockFinalize).not.toHaveBeenCalled();
  });

  it('keeps Finalize off for an already final hearing', async () => {
    mockFetchFairProcess.mockResolvedValue(
      status([NOTICE, LEARNER_PRESENT, ADVOCATE_PRESENT], { is_final: true }),
    );
    renderScheduler();
    expect(await finalizeButton()).toBeDisabled();
    expect(screen.getByTestId('finalize-reason')).toHaveTextContent('already final');
  });
});
