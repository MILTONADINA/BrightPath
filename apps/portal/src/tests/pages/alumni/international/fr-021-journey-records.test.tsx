/** Feature 49 FR-021: the journey records are entered and advanced with one intent each. */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, waitFor, within } from '@testing-library/react';
import { wrap, ORG_ID } from './international-test-utils';

const api = vi.hoisted(() => ({
  listJourneyRecords: vi.fn(),
  enterJourneyRecord: vi.fn(),
  verifyJourneyRecord: vi.fn(),
  submitJourneyRecord: vi.fn(),
  publishJourneyRecord: vi.fn(),
  endJourneyEvidence: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/api/alumni-journey-records', async () => ({
  ...(await vi.importActual<object>('@/lib/api/alumni-journey-records')),
  ...api,
}));

import { JourneyRecords } from '@/pages/alumni/international/JourneyRecords';

const record = {
  id: 'r1',
  journey: 'DIRECTORY',
  consent_statement: 'consent',
  privacy_statement: null,
  recovery_statement: 'restore',
  valid_until: '2028-01-01T00:00:00.000Z',
  record_digest: 'a'.repeat(64),
  status: 'ENTERED',
  ended: [],
};

describe('FR-021 journey records', () => {
  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset().mockResolvedValue(undefined));
    api.listJourneyRecords.mockResolvedValue({ data: [record], next_cursor: null });
  });

  it('shows what is missing and keeps one intent when a lost answer is tried again', async () => {
    api.verifyJourneyRecord.mockRejectedValueOnce(new Error('lost'));
    const page = wrap(<JourneyRecords school={ORG_ID} />);
    const card = within(await page.findByTestId('journey-record-r1'));
    expect(card.getByText('Privacy: Missing')).toBeTruthy();
    fireEvent.click(card.getByRole('button', { name: 'Verify' }));
    await card.findByText('The act was refused.');
    fireEvent.click(card.getByRole('button', { name: 'Verify' }));
    await waitFor(() => expect(api.verifyJourneyRecord).toHaveBeenCalledTimes(2));
    const [first, second] = api.verifyJourneyRecord.mock.calls;
    expect(second[2]).toBe(first[2]);
  });

  it('withdraws one evidence by name', async () => {
    const page = wrap(<JourneyRecords school={ORG_ID} />);
    fireEvent.click(await page.findByRole('button', { name: 'Withdraw consent' }));
    await waitFor(() =>
      expect(api.endJourneyEvidence).toHaveBeenCalledWith(
        ORG_ID,
        'r1',
        'CONSENT',
        'WITHDRAWN',
        expect.any(String)
      )
    );
  });

  it('enters a record with only the statements given', async () => {
    api.listJourneyRecords.mockResolvedValue({ data: [], next_cursor: null });
    const page = wrap(<JourneyRecords school={ORG_ID} />);
    fireEvent.mouseDown(await page.findByRole('combobox', { name: /Journey/ }));
    fireEvent.click(await page.findByRole('option', { name: 'EVENT' }));
    fireEvent.change(page.getByLabelText(/Consent evidence/), { target: { value: ' form seen ' } });
    fireEvent.change(page.getByLabelText(/Valid until/), { target: { value: '2028-01-01' } });
    fireEvent.click(page.getByRole('button', { name: 'Enter record' }));
    await waitFor(() =>
      expect(api.enterJourneyRecord).toHaveBeenCalledWith(
        ORG_ID,
        {
          journey: 'EVENT',
          consent_statement: 'form seen',
          valid_until: '2028-01-01T00:00:00.000Z',
        },
        expect.any(String)
      )
    );
  });

  it('says a refused reader needs a stored grant and offers no act', async () => {
    api.listJourneyRecords.mockRejectedValue(new Error('403'));
    const page = wrap(<JourneyRecords school={ORG_ID} />);
    await page.findByText(/needs a stored grant/);
    expect(page.queryByRole('button', { name: 'Enter record' })).toBeNull();
  });
});
