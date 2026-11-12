import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApproveExeatDialog } from '@/components/admin/boarding/ApproveExeatDialog';
import { fetchCustodySnapshot } from '@/lib/api/boarding/exeats';

vi.mock('@/lib/api/boarding/exeats', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/boarding/exeats')>();
  return { ...actual, fetchCustodySnapshot: vi.fn() };
});

type ApproveInput = { id: string; custodySnapshotRef: string; intentId: string };
// react-query's MutateOptions callbacks also receive (variables, context);
// `never` rest params accept those while the test passes only the error.
type ApproveOptions = {
  onSuccess?: (...args: never[]) => void;
  onError?: (error: Error, ...rest: never[]) => void;
};
type ApproveMutate = (input: ApproveInput, options?: ApproveOptions) => void;

/** An axios-shaped refusal: the backend body rides on error.response.data. */
function refusal(status: number, code: string): Error {
  return Object.assign(new Error(code), { response: { status, data: { code } } });
}

const SNAPSHOT = {
  custody_snapshot_ref: 'c'.repeat(64),
  guardian_count: 1,
  guardian_links: [{ relationship: 'MOTHER', can_pickup: true, custody_rights_recorded: true }],
};

function renderDialog() {
  const mutate = vi.fn<ApproveMutate>();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ApproveExeatDialog
        exeat={{ id: 'leave-1' }}
        approve={{ mutate, isPending: false }}
        onClose={vi.fn()}
      />
    </QueryClientProvider>
  );
  return mutate;
}

async function enabledApproveButton() {
  const button = await screen.findByRole('button', { name: 'Approve' });
  await waitFor(() => expect(button).toBeEnabled());
  return button;
}

describe('BP-BOARDING-LEAVE-APPROVE-001 approval dialog (US-06.5)', () => {
  beforeEach(() => {
    vi.mocked(fetchCustodySnapshot).mockReset();
    vi.mocked(fetchCustodySnapshot).mockResolvedValue(SNAPSHOT);
  });

  it('shows the custody summary and submits the reviewed ref with one intent per attempt', async () => {
    const mutate = renderDialog();

    expect(await screen.findByText('Guardians linked: 1')).toBeInTheDocument();
    const button = await enabledApproveButton();
    fireEvent.click(button);
    fireEvent.click(button);

    expect(mutate).toHaveBeenCalledTimes(2);
    const first = mutate.mock.calls[0][0];
    const second = mutate.mock.calls[1][0];
    expect(first).toEqual({
      id: 'leave-1',
      custodySnapshotRef: 'c'.repeat(64),
      intentId: expect.any(String),
    });
    expect(second.intentId).toBe(first.intentId);
  });

  it('BP-BOARDING-LEAVE-APPROVE-001: CUSTODY_CHANGED reloads the snapshot, asks for review and starts a new intent', async () => {
    const mutate = renderDialog();

    fireEvent.click(await enabledApproveButton());
    const firstIntent = mutate.mock.calls[0][0].intentId;
    const onError = mutate.mock.calls[0][1]?.onError;

    act(() => {
      onError?.(refusal(409, 'CUSTODY_CHANGED'));
    });

    expect(await screen.findByText('custody changed — review again')).toBeInTheDocument();
    await waitFor(() => expect(fetchCustodySnapshot).toHaveBeenCalledTimes(2));

    fireEvent.click(await enabledApproveButton());
    expect(mutate.mock.calls[1][0].intentId).not.toBe(firstIntent);
  });

  it('BP-BOARDING-LEAVE-APPROVE-001: a non-definitive failure keeps the intent for the retry', async () => {
    const mutate = renderDialog();

    fireEvent.click(await enabledApproveButton());
    const firstIntent = mutate.mock.calls[0][0].intentId;
    const onError = mutate.mock.calls[0][1]?.onError;

    act(() => {
      onError?.(new Error('network unreachable'));
    });
    expect(screen.queryByText('custody changed — review again')).not.toBeInTheDocument();

    fireEvent.click(await enabledApproveButton());
    expect(mutate.mock.calls[1][0].intentId).toBe(firstIntent);
  });
});
