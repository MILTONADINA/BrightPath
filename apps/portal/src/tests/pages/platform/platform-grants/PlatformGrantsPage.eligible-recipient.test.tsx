/**
 * Feature 36 first-school ruling 3: the second operator is chosen from the
 * server's eligible profiles, not from a typed id. A failed read is never
 * shown as "nobody is eligible" (INV-TRUTH-001).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StepUpProvider } from '@/components/web-session/useStepUp';
import PlatformGrantsPage from '@/pages/platform/platform-grants/PlatformGrantsPage';
import { emittable } from '@/tests/support/capability-stand-in';

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: mocks.get, post: mocks.post } }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', fetchedAtMs: Date.now(), admitted: emittable(['BP-GRANT-ISSUE-001']) }),
}));

const FIRST = '22222222-2222-4222-8222-222222222222';
const SECOND = '33333333-3333-4333-8333-333333333333';
const page = (items: unknown[], next_cursor: string | null) => ({ data: { items, next_cursor, pagination: 'LIVE_KEYSET' } });

function mount() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <StepUpProvider><PlatformGrantsPage /></StepUpProvider>
  </QueryClientProvider>);
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('platform grants page: eligible recipient', () => {
  it('fills the recipient from the chosen person, across keyset pages', async () => {
    mocks.get
      .mockResolvedValueOnce(page([{ id: FIRST, display_name: 'Amina Otieno' }], FIRST))
      .mockResolvedValueOnce(page([{ id: SECOND, display_name: null }], null));
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Load more people' }));
    await waitFor(() => expect(mocks.get).toHaveBeenLastCalledWith('/access/role-grants/platform/candidates', { params: { limit: 100, cursor: FIRST } }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Eligible person' }));
    expect(await screen.findByRole('option', { name: `Name not recorded (${SECOND})` })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: `Amina Otieno (${FIRST})` }));
    expect(screen.getByRole('textbox', { name: /Recipient profile ID/ })).toHaveValue(FIRST);
    expect(screen.getByRole('button', { name: 'Grant platform access' })).toBeEnabled();
  });

  it('says it could not load, with a retry, and never that nobody is eligible', async () => {
    mocks.get.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(page([], null));
    mount();
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    expect(screen.queryByText('No eligible person was found.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No eligible person was found.')).toBeInTheDocument();
  });

  it("says the function is not in the school's release when the server says so", async () => {
    mocks.get.mockRejectedValue({ response: { status: 503, data: { error: { code: 'RELEASE.OPERATION.DISABLED' } } } });
    mount();
    expect(await screen.findByText("This is not available in your school's release.")).toBeInTheDocument();
  });
});
