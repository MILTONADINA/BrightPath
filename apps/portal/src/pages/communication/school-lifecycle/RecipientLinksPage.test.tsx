/** Feature 09 J009 (FR-015): establish a recipient link with picked learner and guardian. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import RecipientLinksPage from './RecipientLinksPage';

const transport = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn(), patch: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  transport.post.mockResolvedValue({ data: {} });
  transport.patch.mockResolvedValue({ data: {} });
  transport.get.mockImplementation((url: string) =>
    Promise.resolve({
      data: url.endsWith('/learner-candidates')
        ? { items: [{ id: 'learner-1', name: 'Learner One', admission_number: 'A1' }], total: 1 }
        : url.endsWith('/guardian-candidates')
          ? {
              items: [
                { id: 'guardian-1', name: 'Guardian One' },
                { id: 'guardian-2', name: 'Guardian Two' },
              ],
            }
          : { items: [LINK], total: 1, next_cursor: null },
    })
  );
});
afterEach(cleanup);

const LINK = {
  id: 'link-1',
  learner_name: 'Learner One',
  guardian_name: 'Guardian One',
  purpose: 'guardian_messaging',
  state: 'established',
  effective_from: '2027-01-01T00:00:00.000Z',
  effective_to: null,
  version: 3,
};

function mount() {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(
    <QueryClientProvider client={cache}>
      <RecipientLinksPage />
    </QueryClientProvider>
  );
}
async function pick(field: RegExp, option: string) {
  // The guardian select stays disabled until the learner's guardians are read.
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: field })).not.toHaveAttribute(
      'aria-disabled',
      'true'
    )
  );
  fireEvent.mouseDown(screen.getByRole('combobox', { name: field }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
}

describe('recipient links', () => {
  it('establishes a link from picked records; no id is typed', async () => {
    mount();
    await pick(/Learner/, 'Learner One (A1)');
    await waitFor(() =>
      expect(transport.get).toHaveBeenCalledWith(
        '/communication/recipient-links/guardian-candidates',
        { params: { learner_ref: 'learner-1' } }
      )
    );
    await pick(/Guardian or payer/, 'Guardian One');
    await pick(/Purpose/, 'Payer notices');
    fireEvent.change(screen.getByLabelText(/In effect from/), {
      target: { value: '2027-01-05T08:00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Establish link' }));
    await waitFor(() => expect(transport.post).toHaveBeenCalledTimes(1));
    const [url, sent, config] = transport.post.mock.calls[0];
    expect(url).toBe('/communication/recipient-links');
    expect(sent).toEqual({
      intent_id: expect.any(String),
      organization_id: 'school-1',
      learner_ref: 'learner-1',
      person_ref: 'guardian-1',
      purpose: 'payer_notices',
      effective_from: new Date('2027-01-05T08:00').toISOString(),
    });
    expect(config).toEqual({ headers: { 'Idempotency-Key': sent.intent_id } });
    expect(await screen.findByText('Recipient link established.')).toBeInTheDocument();
  });

  it('shows a failed learner read as failed with a retry', async () => {
    transport.get.mockImplementation((url: string) =>
      url.endsWith('/learner-candidates')
        ? Promise.reject({ response: { status: 503 } })
        : Promise.resolve({ data: { items: [], total: 0, next_cursor: null } })
    );
    mount();
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    expect(screen.queryByText('No learner matches.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('shows a refusal of the server and confirms nothing', async () => {
    transport.post.mockRejectedValue({
      response: { status: 403, data: { message: 'Learner outside your school' } },
    });
    mount();
    await pick(/Learner/, 'Learner One (A1)');
    await pick(/Guardian or payer/, 'Guardian One');
    fireEvent.change(screen.getByLabelText(/In effect from/), {
      target: { value: '2027-01-05T08:00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Establish link' }));
    expect(await screen.findByText(/Refused: Learner outside your school/)).toBeInTheDocument();
    expect(screen.queryByText('Recipient link established.')).not.toBeInTheDocument();
  });

  it('lets the second guardian of the same learner be chosen', async () => {
    mount();
    await pick(/Learner/, 'Learner One (A1)');
    await pick(/Guardian or payer/, 'Guardian Two');
    fireEvent.change(screen.getByLabelText(/In effect from/), {
      target: { value: '2027-01-05T08:00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Establish link' }));
    await waitFor(() => expect(transport.post).toHaveBeenCalledTimes(1));
    expect(transport.post.mock.calls[0][1]).toMatchObject({ person_ref: 'guardian-2' });
  });

  it('keeps one intent for one content through a lost answer and an undone edit', async () => {
    transport.post.mockRejectedValue({ response: { status: 503 } });
    mount();
    await pick(/Learner/, 'Learner One (A1)');
    await pick(/Guardian or payer/, 'Guardian One');
    const from = screen.getByLabelText(/In effect from/);
    const submit = async (times: number) => {
      fireEvent.click(screen.getByRole('button', { name: 'Establish link' }));
      await waitFor(() => expect(transport.post).toHaveBeenCalledTimes(times));
      await screen.findByText(/outcome is not known/);
    };
    fireEvent.change(from, { target: { value: '2027-01-05T08:00' } });
    await submit(1);
    fireEvent.change(from, { target: { value: '2027-01-06T08:00' } });
    fireEvent.change(from, { target: { value: '2027-01-05T08:00' } });
    await submit(2);
    const [first, second] = transport.post.mock.calls.map((call) => call[1].intent_id);
    expect(second).toBe(first);
  });

  it('revokes a listed link only with a reason, after saying what changes', async () => {
    mount();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Revoke Guardian One for Learner One' })
    );
    expect(screen.getByText(/ends now and cannot be changed again/)).toBeInTheDocument();
    const confirm = screen.getByRole('button', { name: 'Confirm' });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Family moved' } });
    fireEvent.click(confirm);
    await waitFor(() => expect(transport.patch).toHaveBeenCalledTimes(1));
    const [url, sent] = transport.patch.mock.calls[0];
    expect(url).toBe('/communication/recipient-links/link-1');
    expect(sent).toMatchObject({
      organization_id: 'school-1',
      base_version: 3,
      action: 'revoke',
      reason: 'Family moved',
    });
  });
});
