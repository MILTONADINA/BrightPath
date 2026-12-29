/**
 * B1229-AC3 (features/feature-19, Screen Requirements): with no version in the
 * address the issue screen lists the published fee versions to choose from.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));

import ObligationIssuePage from './ObligationIssuePage';

const ID = '3f1c9a2e-8b4d-4f6a-9c1e-2d5b7a8c0e11';
const version = (id: string, name: string, currency: string | null) => ({
  id,
  name,
  status: 'published',
  version_no: 2,
  currency,
  cohort_all_grades: true,
  cohort_grade_level_id: null,
});
const page = (data: unknown[], nextCursor: string | null = null) => ({
  data: { data, meta: { hasMore: nextCursor !== null, nextCursor } },
});
const LIST = '/finance/fee-policy-drafts';

function wrap() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/finance/collection/issue']}>
        <ObligationIssuePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  http.get.mockReset();
});

describe('B1229 issue screen version list', () => {
  it('B1229-AC3 lists published versions and opens the chosen one; no currency cannot be chosen', async () => {
    const chosen = version(ID, 'Tuition', 'KES');
    http.get.mockImplementation((path: string) =>
      Promise.resolve(path === LIST ? page([chosen, version('v-2', 'Levy', null)]) : { data: chosen }),
    );
    wrap();
    const pick = await screen.findByRole('button', { name: 'Issue invoices from Tuition version 2' });
    expect(screen.getByRole('button', { name: 'Issue invoices from Levy version 2' })).toBeDisabled();
    expect(http.get).toHaveBeenCalledWith(LIST, { params: { limit: expect.any(Number), status: 'published' } });
    expect(screen.queryByRole('textbox')).toBeNull();
    await userEvent.click(pick);
    expect(await screen.findByText('Fee version 2 (frozen)')).toBeInTheDocument();
    expect(http.get).toHaveBeenCalledWith(`${LIST}/${ID}`);
  });

  it('B1229-AC3 a failed load says so with a retry and is never shown as empty', async () => {
    http.get.mockRejectedValueOnce({ response: { status: 500, data: {}, headers: {} } });
    http.get.mockResolvedValue(page([version(ID, 'Tuition', 'KES')]));
    wrap();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText('No published fee versions yet')).toBeNull();
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: /^Issue invoices from Tuition/ })).toBeInTheDocument();
  });

  it('B1229-AC3 loads more versions on request', async () => {
    http.get.mockResolvedValueOnce(page([version(ID, 'Tuition', 'KES')], 'next'));
    http.get.mockResolvedValue(page([version('v-2', 'Levy', 'KES')]));
    wrap();
    await userEvent.click(await screen.findByRole('button', { name: 'Show more versions' }));
    expect(await screen.findByRole('button', { name: /^Issue invoices from Levy/ })).toBeInTheDocument();
  });
});
