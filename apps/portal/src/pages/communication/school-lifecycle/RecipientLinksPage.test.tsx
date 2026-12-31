/** Feature 09 J009 (FR-015): establish a recipient link with picked learner and guardian. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import RecipientLinksPage from './RecipientLinksPage';

const transport = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));

beforeEach(() => {
  vi.clearAllMocks();
  transport.post.mockResolvedValue({ data: {} });
  transport.get.mockImplementation((url: string) =>
    Promise.resolve({
      data: url.endsWith('/learner-candidates')
        ? { items: [{ id: 'learner-1', name: 'Learner One', admission_number: 'A1' }], total: 1 }
        : { items: [{ id: 'guardian-1', name: 'Guardian One' }] },
    })
  );
});
afterEach(cleanup);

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
      learner_ref: 'learner-1',
      person_ref: 'guardian-1',
      purpose: 'payer_notices',
      effective_from: new Date('2027-01-05T08:00').toISOString(),
    });
    expect(config).toEqual({ headers: { 'Idempotency-Key': sent.intent_id } });
    expect(await screen.findByText('Recipient link established.')).toBeInTheDocument();
  });

  it('shows a failed learner read as failed with a retry', async () => {
    transport.get.mockRejectedValue({ response: { status: 503 } });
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
});
