/**
 * PREFLIGHT G5.2 (checklist Gate 5: "'Saved' requires a server receipt;
 * local-only intent states its device-loss/RPO and revocation boundary") for
 * the fee-item editor (BP-FEE-ITEM-001), the same three assertions the
 * attendance commit carries in `tests/pages/attendance/g52-commit-receipt.test.tsx`:
 *
 * - no saved state before the server's 2xx receipt;
 * - a dropped network (no response) and a 5xx are "Not confirmed yet", never
 *   saved, and the retry reuses the same intent id;
 * - typed input is labelled as page-local, and a remount comes back empty.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const online = { value: true };
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const api = vi.hoisted(() => ({
  createFeeItem: vi.fn(),
  supersedeFeeItem: vi.fn(),
}));
vi.mock('./fee-item-api', () => api);

import { FeeItemEditor } from './FeeItemEditor';

const SCHOOL = '3f1c9a2e-8b4d-4f6a-9c1e-2d5b7a8c0e11';
const YEAR = '7a2b3c4d-5e6f-4a1b-8c9d-0e1f2a3b4c5d';
const GRADE = '6b2d7c11-4a3e-4c8f-9d10-58e2a9f4b6c3';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ grantSchools: [SCHOOL] }) }));
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: async () => ({ data: { id: SCHOOL, name: 'Hill School' } }) },
}));
vi.mock('@/lib/api/academic-list-pages', () => ({
  fetchAcademicYearRows: async () => [{ id: YEAR, name: '2026' }],
  fetchAcademicListPages: async (path: string) => path === '/academic/terms' ? [] : [
    { id: GRADE, name: 'Grade 7', organization_id: SCHOOL, is_active: true },
  ],
}));

const saved = { id: 'fi-1', name: 'Lab levy', version: 1, amount: '1500.00', currency: 'KES' };

const networkDrop = () => Object.assign(new Error('Network Error'), { isAxiosError: true });
const serverError = () =>
  Object.assign(new Error('bad gateway'), {
    isAxiosError: true,
    response: { status: 502, data: { error: { code: 'UPSTREAM', message: 'bad gateway' } } },
  });

const SAVED_WORDING = /saved as version/i;

beforeEach(() => {
  online.value = true;
  Object.values(api).forEach((fn) => fn.mockReset());
});

async function chooseDueRule(option: string) {
  await userEvent.click(screen.getByLabelText(/Due rule/));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

async function fillAndSave() {
  await userEvent.type(screen.getByLabelText(/^Fee name/), 'Lab levy');
  await userEvent.type(screen.getByLabelText(/^Category/), 'levy');
  await userEvent.type(screen.getByLabelText(/^Amount/), '1500.00');
  await chooseDueRule('Day of the month (1-31)');
  await userEvent.type(screen.getByLabelText(/^Due offset/), '10');
  await userEvent.type(screen.getByLabelText(/^Currency code/), 'KES');
  expect(screen.getByDisplayValue('Hill School')).toBeDisabled();
  await userEvent.selectOptions(screen.getByLabelText(/^Academic year/), '2026');
  await userEvent.selectOptions(screen.getByLabelText(/^Grade level/), 'Grade 7');
  await userEvent.click(screen.getByRole('button', { name: 'Save fee item' }));
}

describe('G5.2 fee item: saved only with a server receipt', () => {
  it('shows no saved state while the save awaits its 2xx, then the server receipt', async () => {
    let answer: (value: typeof saved) => void = () => undefined;
    api.createFeeItem.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    const onSaved = vi.fn();
    render(<FeeItemEditor item={null} onSaved={onSaved} onCancel={() => undefined} />);
    await fillAndSave();

    expect(await screen.findByTestId('collection-pending')).toHaveTextContent('Waiting for the server to confirm. Nothing counts as done until it does.');
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.queryByText(SAVED_WORDING)).toBeNull();
    expect(onSaved).not.toHaveBeenCalled();

    await act(async () => answer(saved));
    expect(onSaved).toHaveBeenCalledWith(saved);
    expect(screen.queryByTestId('collection-pending')).toBeNull();
  });

  it.each([
    ['a network drop (no response)', networkDrop],
    ['a 5xx answer', serverError],
  ])('leaves %s not confirmed, never saved, and retries the same intent', async (_name, failure) => {
    api.createFeeItem.mockRejectedValueOnce(failure()).mockResolvedValueOnce(saved);
    const onSaved = vi.fn();
    render(<FeeItemEditor item={null} onSaved={onSaved} onCancel={() => undefined} />);
    await fillAndSave();

    expect(await screen.findByText('Not confirmed yet')).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.queryByText(SAVED_WORDING)).toBeNull();
    expect(screen.getByTestId('collection-unsaved-notice')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    expect(api.createFeeItem).toHaveBeenCalledTimes(2);
    expect(api.createFeeItem.mock.calls[1][0]).toBe(api.createFeeItem.mock.calls[0][0]);
  });

  it('says typed input is only on this page; a remount comes back without it', async () => {
    api.createFeeItem.mockRejectedValueOnce(networkDrop());
    const first = render(<FeeItemEditor item={null} onSaved={vi.fn()} onCancel={() => undefined} />);
    expect(screen.getByTestId('collection-unsaved-notice')).toHaveTextContent(
      'Not yet confirmed: what you typed here is only on this page. Closing or reloading this tab, or losing this device, loses it.',
    );
    await fillAndSave();
    await screen.findByText('Not confirmed yet');

    first.unmount(); // the tab reloads
    render(<FeeItemEditor item={null} onSaved={vi.fn()} onCancel={() => undefined} />);
    expect(screen.getByLabelText(/^Fee name/)).toHaveValue('');
    expect(screen.queryByText('Not confirmed yet')).toBeNull();
    expect(screen.queryByText(SAVED_WORDING)).toBeNull();
  });
});
