/**
 * PAYER-TEXT-1, 5 and 6 (feature 19, ledger BM-084) on the record-settlement
 * screen. Only the HTTP client and the signed-in session are stand-ins, so the
 * real finance client, wire parser and statement-learner read all run.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import RecordSettlementPage from '@/pages/finance/adjustments/RecordSettlementPage';
import { backendApi } from '@/lib/api/backend-api-client';

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: vi.fn(), post: vi.fn() },
}));

const SCHOOL = '99999999-9999-4999-8999-999999999999';
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => SCHOOL }),
}));

const LEARNER = '11111111-1111-4111-8111-111111111111';
const get = vi.mocked(backendApi.get);
const post = vi.mocked(backendApi.post);

const learners = {
  data: {
    data: [
      {
        id: LEARNER,
        admission_number: 'ADM-001',
        profiles: { full_name: 'Ada Learner', email: '', school_id: SCHOOL },
      },
    ],
    meta: { hasMore: false, nextCursor: null },
  },
};

const money = { amount: '80.00', amount_minor: '8000', currency: 'KES', exponent: 2 };
const recorded = {
  data: {
    id: '44444444-4444-4444-8444-444444444444',
    kind: 'cash',
    reference_namespace: 'cash_receipt',
    reference: 'RCPT-7',
    student_id: LEARNER,
    payer_ref: null,
    payer_text: 'Amina Otieno',
    captured_on: '2026-03-03',
    money,
    proposed_obligation_id: null,
    unallocated: money,
    intent_id: '77777777-7777-4777-8777-777777777777',
    replayed: false,
    created_at: '2026-03-03T08:30:00.000Z',
  },
};

const open = () => render(<RecordSettlementPage />, { wrapper: MemoryRouter });

beforeEach(() => vi.resetAllMocks());

describe('payer as text on the record-settlement screen', () => {
  it('picks the learner, types the payer and posts neither identifier by hand', async () => {
    get.mockResolvedValue(learners as never);
    post.mockResolvedValue(recorded as never);
    const user = userEvent.setup();
    open();

    await screen.findByRole('option', { name: 'Ada Learner (ADM-001)' });
    expect(get).toHaveBeenCalledWith('/finance/students/list-for-statements', {
      params: { school_id: SCHOOL, limit: 100 },
    });
    expect(screen.queryByLabelText(/Payer ID|Learner ID|Custody holder ID/)).toBeNull();

    await user.selectOptions(screen.getByLabelText(/^Method/), 'cash');
    await user.type(screen.getByLabelText(/^Cash receipt number/), 'RCPT-7');
    await user.type(screen.getByLabelText(/^Date received/), '2026-03-03');
    await user.selectOptions(screen.getByLabelText(/^Currency/), 'KES');
    await user.type(screen.getByLabelText(/^Amount received/), '80');
    await user.type(screen.getByLabelText(/^Payer name/), '  Amina Otieno ');
    await user.selectOptions(screen.getByLabelText(/^Learner/), LEARNER);
    await user.type(screen.getByLabelText(/^Custody evidence reference/), 'BOOK-1');
    await user.click(screen.getByRole('button', { name: 'Check details' }));
    expect(screen.getByText('Ada Learner (ADM-001)')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Record settlement' }));

    expect(await screen.findByText('Settlement recorded')).toBeInTheDocument();
    expect(screen.getByText('Amina Otieno')).toBeInTheDocument();
    const [path, body] = post.mock.calls[0];
    expect(path).toBe('/finance/settlements/manual');
    expect(body).toMatchObject({ payer_text: 'Amina Otieno', student_id: LEARNER });
    expect(body).not.toHaveProperty('payer_ref');
    expect(body).not.toHaveProperty('custody_holder_id');
  });

  it('says the learners could not be loaded and reads them again on retry', async () => {
    get.mockRejectedValueOnce(new Error('network'));
    get.mockResolvedValue(learners as never);
    const user = userEvent.setup();
    open();

    const failed = await screen.findByText('Could not load. Try again.');
    expect(failed.closest('[role="alert"]')).not.toBeNull();
    expect(screen.queryByText(/No learners/)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Retry' }));

    expect(
      await screen.findByRole('option', { name: 'Ada Learner (ADM-001)' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Could not load. Try again.')).toBeNull();
  });

  it('says so when the release does not offer the learner list', async () => {
    get.mockRejectedValue(
      Object.assign(new Error('not found'), {
        response: { status: 404, data: { error: { code: 'RELEASE.OPERATION.DISABLED' } } },
      }),
    );
    open();

    const disabled = await screen.findByText("This is not available in your school's release.");
    expect(disabled.closest('[role="alert"]')).not.toBeNull();
  });
});
