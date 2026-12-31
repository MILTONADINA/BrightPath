/**
 * G5.2 / INV-VERIFY-191 for the accommodation request forms (feature 91
 * FR-023): the form closes only after the server's 2xx. A lost answer, a 408
 * or a 5xx is "Not confirmed", a refusal says why, and every retry sends the
 * same Idempotency-Key. Real dialogs and API module; only the HTTP client is
 * mocked.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NewRequestDialog } from '@/pages/tvet/accommodations/NewRequestDialog';
import { RequestDetailDialog } from '@/pages/tvet/accommodations/RequestDetailDialog';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: http }));

const SCHOOL = '70000000-0000-4000-8000-000000000001';
const NOT_CONFIRMED = /Not confirmed/;
const failures: Array<[string, unknown, RegExp]> = [
  ['a lost answer', { message: 'Network Error' }, NOT_CONFIRMED],
  ['a 408', { response: { status: 408, data: {} } }, NOT_CONFIRMED],
  ['a 502', { response: { status: 502, data: {} } }, NOT_CONFIRMED],
  [
    'a coded 403',
    { response: { status: 403, data: { error: { code: 'OPERATION.NOT_PERMITTED' } } } },
    /do not have permission/,
  ],
];

const page = (data: unknown[]) => ({ data: { data, meta: { nextCursor: null } } });
const answers: Record<string, unknown> = {
  '/tvet/accommodation-choices/learners': page([
    { id: 's1', admission_number: 'A-1', name: 'Amina Otieno' },
  ]),
  '/tvet/accommodation-choices/unit-versions': page([
    {
      id: 'u1',
      unit_key: 'WELD-1',
      version_no: 2,
      adjustments: [{ key: 'oral-alt', component: 'theory', evidence_form: 'oral' }],
    },
  ]),
  '/tvet/accommodation-requests/r1': {
    data: { id: 'r1', approved: false, entered_by_you: false, reason: 'A health note' },
  },
};

const clients: QueryClient[] = [];
beforeEach(() => {
  vi.resetAllMocks();
  http.get.mockImplementation(async (url: string) => answers[url]);
});
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((c) => c.clear());
});

function mount(node: React.ReactNode) {
  const client = new QueryClient();
  clients.push(client);
  render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
  return userEvent.setup();
}

const keyOf = (call: number) =>
  (http.post.mock.calls[call][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

async function provesReceipt(
  user: ReturnType<typeof userEvent.setup>,
  button: string,
  onClose: () => void,
  shown: RegExp
) {
  await user.click(screen.getByRole('button', { name: button }));
  expect(await screen.findByText(shown)).toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: button }));
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(keyOf(0)).toBeTruthy();
  expect(keyOf(1)).toBe(keyOf(0));
}

describe('G5.2 accommodation requests: done only with the server receipt', () => {
  it.each(failures)(
    'entering: %s keeps the form and the same intent',
    async (_n, failure, shown) => {
      http.post.mockRejectedValueOnce(failure).mockResolvedValue({ data: {} });
      const onClose = vi.fn();
      const user = mount(<NewRequestDialog school={SCHOOL} onClose={onClose} />);
      await user.click(screen.getByLabelText('Learner'));
      await user.click(await screen.findByRole('option', { name: /Amina Otieno/ }));
      await user.click(screen.getByLabelText('Unit version'));
      await user.click(await screen.findByRole('option', { name: /WELD-1/ }));
      await user.click(screen.getByLabelText('Adjustment'));
      await user.click(await screen.findByRole('option', { name: /oral-alt/ }));
      await user.type(screen.getByLabelText(/^Reason/), 'A health note');
      await provesReceipt(user, 'Save request', onClose, shown);
    }
  );

  it.each(failures)(
    'approving: %s keeps the form and the same intent',
    async (_n, failure, shown) => {
      http.post.mockRejectedValueOnce(failure).mockResolvedValue({ data: {} });
      const onClose = vi.fn();
      const user = mount(
        <RequestDetailDialog school={SCHOOL} id="r1" mayApprove onClose={onClose} />
      );
      await user.type(await screen.findByLabelText(/^Approval reference/), 'AR-1');
      await provesReceipt(user, 'Approve', onClose, shown);
    }
  );
});
