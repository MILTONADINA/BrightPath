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
  organization_id: 'org-1',
  academic_year_name: '2027',
  cohort_grade_level_name: null,
  school_name: 'Hill School',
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
    </QueryClientProvider>
  );
}

beforeEach(() => {
  http.get.mockReset();
  http.post.mockReset();
});

describe('B1229 issue screen version list', () => {
  it('B1229-AC3 lists published versions and opens the chosen one; no currency cannot be chosen', async () => {
    const chosen = version(ID, 'Tuition', 'KES');
    http.get.mockImplementation((path: string) =>
      Promise.resolve(
        path === LIST ? page([chosen, version('v-2', 'Levy', null)]) : { data: chosen }
      )
    );
    wrap();
    const pick = await screen.findByRole('button', {
      name: /^Issue invoices from Tuition version 2,/,
    });
    expect(
      screen.getByRole('button', { name: /^Issue invoices from Levy version 2,/ })
    ).toBeDisabled();
    expect(http.get).toHaveBeenCalledWith(LIST, {
      params: { limit: expect.any(Number), status: 'published' },
    });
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
    expect(
      await screen.findByRole('button', { name: /^Issue invoices from Tuition/ })
    ).toBeInTheDocument();
  });

  it('B1229-AC3 loads more versions on request', async () => {
    http.get.mockResolvedValueOnce(page([version(ID, 'Tuition', 'KES')], 'next'));
    http.get.mockResolvedValue(page([version('v-2', 'Levy', 'KES')]));
    wrap();
    await userEvent.click(await screen.findByRole('button', { name: 'Show more versions' }));
    expect(
      await screen.findByRole('button', { name: /^Issue invoices from Levy/ })
    ).toBeInTheDocument();
  });

  it('B1229-AC5 versions that share a name never read the same, in the list, the button name or the confirm view', async () => {
    const line = (amount: string) => ({
      fee_structure_id: 'f',
      name: 'Term fee',
      category: 'tuition',
      amount,
    });
    const twin = (id: string, year: string, grade: string, amount: string) => ({
      ...version(id, 'Tuition', 'KES'),
      academic_year_id: year,
      cohort_all_grades: false,
      cohort_grade_level_id: grade,
      cohort_grade_level_name: 'Grade 4',
      published_at: '2026-11-01T09:30:15.000Z',
      lines: [line(amount)],
    });
    // The first two differ only in id, year and grade; the third also in its amount.
    const rows = [
      twin('aaaaaaaa-0000-4000-8000-0000aaaa1111', 'y-1', 'g-4', '1000.00'),
      twin('bbbbbbbb-0000-4000-8000-0000bbbb2222', 'y-2', 'g-5', '1000.00'),
      twin('cccccccc-0000-4000-8000-0000cccc3333', 'y-1', 'g-6', '1500.00'),
    ];
    http.get.mockImplementation((path: string) =>
      Promise.resolve(
        path === LIST ? page(rows) : { data: rows.find((row) => path === `${LIST}/${row.id}`) }
      )
    );
    wrap();
    const buttons = await screen.findAllByRole('button', { name: /^Issue invoices from Tuition/ });
    const names = buttons.map((button) => button.getAttribute('aria-label'));
    expect(new Set(names).size).toBe(3);
    const texts = screen
      .getAllByRole('listitem')
      .filter((item) => within(item).queryByRole('button'));
    expect(new Set(texts.map((item) => item.textContent)).size).toBe(3);
    expect(texts[0]).toHaveTextContent('Term fee: KES 1,000.00');
    expect(texts[2]).toHaveTextContent('Term fee: KES 1,500.00');
    expect(names[1]).toBe(
      'Issue invoices from Tuition version 2, 2027, Grade 4, Hill School, published 2026-11-01 09:30:15 UTC, reference bbbb2222'
    );
    await userEvent.click(buttons[1]);
    expect(await screen.findByText('Fee version 2 (frozen)')).toBeInTheDocument();
    expect(screen.getByText('2026-11-01 09:30:15 UTC')).toBeInTheDocument();
    expect(screen.getByText('bbbb2222')).toBeInTheDocument();
    expect(screen.getByText('Term fee: KES 1,000.00')).toBeInTheDocument();
  });

  it('B1229-AC6 two grades and years are named in the row, the button and the confirm view, and the chosen id is invoiced', async () => {
    const named = (id: string, year: string, grade: string) => ({
      ...version(id, 'Tuition', 'KES'),
      academic_year_name: year,
      cohort_all_grades: false,
      cohort_grade_level_id: `${grade}-id`,
      cohort_grade_level_name: grade,
    });
    const rows = [named(ID, '2026', 'Grade 4'), named('v-5', '2027', 'Grade 5')];
    http.get.mockImplementation((path: string) =>
      Promise.resolve(
        path === LIST ? page(rows) : { data: rows.find((row) => path === `${LIST}/${row.id}`) }
      )
    );
    http.post.mockResolvedValue({ data: { id: 'batch-1' } });
    wrap();
    const pick = await screen.findByRole('button', {
      name: /^Issue invoices from Tuition version 2, 2027, Grade 5, Hill School,/,
    });
    const items = screen
      .getAllByRole('listitem')
      .filter((item) => within(item).queryByRole('button'));
    expect(items[0]).toHaveTextContent('2026 · Grade 4 · Hill School');
    expect(items[1]).toHaveTextContent('2027 · Grade 5 · Hill School');
    await userEvent.click(pick);
    expect(await screen.findByText('Fee version 2 (frozen)')).toBeInTheDocument();
    for (const text of ['2027', 'Grade 5', 'Hill School']) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(screen.queryByText('Grade 5-id')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Issue invoices from this version' }));
    expect(http.post).toHaveBeenCalledWith(
      '/finance/obligation-batches',
      expect.objectContaining({ fee_policy_version_id: 'v-5' }),
      expect.anything()
    );
  });

  it('B1229-AC6 a tenant-wide version reads All schools and cannot be issued; a missing name is said and cannot be issued', async () => {
    const wide = { ...version(ID, 'Tuition', 'KES'), organization_id: null, school_name: null };
    const unnamed = { ...version('v-2', 'Levy', 'KES'), academic_year_name: null };
    http.get.mockImplementation((path: string) =>
      Promise.resolve(path === LIST ? page([wide, unnamed]) : { data: unnamed })
    );
    wrap();
    expect(
      await screen.findByRole('button', {
        name: /^Issue invoices from Tuition version 2, 2027, All grade levels, All schools,/,
      })
    ).toBeDisabled();
    expect(screen.getByText(/A fee for all schools cannot be issued/)).toBeInTheDocument();
    const blocked = screen.getByRole('button', {
      name: /^Issue invoices from Levy version 2, Academic year name not available,/,
    });
    expect(blocked).toBeDisabled();
    expect(screen.getByText(/A name is missing, cannot issue/)).toBeInTheDocument();
  });

  it('B1229-AC6 the confirm view of a version with a missing name cannot issue', async () => {
    const unnamed = { ...version(ID, 'Tuition', 'KES'), school_name: null };
    http.get.mockResolvedValue({ data: unnamed });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[`/finance/collection/issue?version=${ID}`]}>
          <ObligationIssuePage />
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(await screen.findByText('School name not available')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Issue invoices from this version' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('A name is missing, cannot issue.');
  });
});
