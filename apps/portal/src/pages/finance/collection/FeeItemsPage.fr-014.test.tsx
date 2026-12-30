/**
 * FR-014 (BP-FEE-ITEM-001): the fee item screen lists the preparer's fee item
 * versions, creates version 1 with exactly the FinanceFeeItemCreateDto fields
 * and supersedes the current version with exactly the
 * FinanceFeeItemSupersedeDto fields (fixed school, cohort and currency from
 * the version read, `expected_version` as the compare-and-set). The API
 * wrapper sends `intent_id` in the body and the Idempotency-Key header on the
 * declared paths. A stale version is shown as a conflict, never as saved.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const online = vi.hoisted(() => ({ value: true }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));

import FeeItemsPage from './FeeItemsPage';
import { createFeeItem, listFeeItems, supersedeFeeItem } from './fee-item-api';
import type { FeeItem } from './fee-item-types';

const SCHOOL = '5e1f0002-0000-4000-8000-000000000001';
const YEAR = '5e1f0003-0000-4000-8000-000000000001';
const GRADE = '5e1f0004-0000-4000-8000-000000000001';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ grantSchools: [SCHOOL] }) }));
vi.mock('./use-fee-choices', async (original) => ({
  ...await original<typeof import('./use-fee-choices')>(),
  useFeeChoices: () => ({
    schools: { status: 'ready', rows: [{ id: SCHOOL, name: 'Hill School' }] },
    years: { status: 'ready', rows: [{ id: YEAR, name: '2026' }] },
    grades: { status: 'ready', rows: [{ id: GRADE, name: 'Grade 7' }] },
    terms: { status: 'ready', rows: [] },
  }),
}));

const v1: FeeItem = {
  id: '11111111-1111-4111-8111-111111111111',
  item_key: '11111111-1111-4111-8111-111111111111',
  version: 1,
  status: 'current',
  supersedes_id: null,
  organization_id: SCHOOL,
  academic_year_id: YEAR,
  term_id: null,
  cohort_grade_level_id: GRADE,
  name: 'Lab levy',
  category: 'levy',
  amount: '1500.00',
  currency: 'KES',
  due_rule: 'day_of_month',
  due_offset: 10,
};
const v2: FeeItem = { ...v1, id: '22222222-2222-4222-8222-222222222222', version: 2, supersedes_id: v1.id, amount: '1750.50' };

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <FeeItemsPage />
    </QueryClientProvider>,
  );
}

const lastPostBody = () => http.post.mock.calls[http.post.mock.calls.length - 1][1];

async function chooseDueRule(option: string) {
  await userEvent.click(screen.getByLabelText(/Due rule/));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

beforeEach(() => {
  online.value = true;
  http.get.mockReset();
  http.post.mockReset();
});

describe('BP-FEE-ITEM-001 fee item API projection', () => {
  it('BP-FEE-ITEM-001 lists, creates and supersedes on the declared paths with intent_id in the body and the Idempotency-Key header', async () => {
    http.get.mockResolvedValue({ data: { data: [], next_cursor: null, complete: true } });
    http.post.mockResolvedValue({ data: v1 });
    await listFeeItems('c1');
    expect(http.get).toHaveBeenCalledWith('/finance/fee-items', { params: { limit: 25, cursor: 'c1' } });
    await createFeeItem('i-1', { name: 'n', category: 'c', amount: '1.00', due_rule: 'day_of_month', due_offset: 1, currency: 'KES', organization_id: SCHOOL, academic_year_id: YEAR, cohort_grade_level_id: GRADE });
    expect(http.post.mock.calls[0][0]).toBe('/finance/fee-items');
    expect(http.post.mock.calls[0][1].intent_id).toBe('i-1');
    expect(http.post.mock.calls[0][2]).toEqual({ headers: { 'Idempotency-Key': 'i-1' } });
    await supersedeFeeItem('i-2', 'a/b', { name: 'n', category: 'c', amount: '1.00', due_rule: 'day_of_month', due_offset: 1, expected_version: 1, currency: 'KES', organization_id: SCHOOL, cohort_grade_level_id: GRADE });
    expect(http.post.mock.calls[1][0]).toBe('/finance/fee-items/a%2Fb/supersede');
    expect(http.post.mock.calls[1][2]).toEqual({ headers: { 'Idempotency-Key': 'i-2' } });
  });
});

describe('BP-FEE-ITEM-001 fee item screen', () => {
  it('BP-FEE-ITEM-001 creates version 1 with exactly the declared create fields and reports it', async () => {
    http.get.mockResolvedValue({ data: { data: [], next_cursor: null, complete: true } });
    http.post.mockResolvedValue({ data: v1 });
    renderPage();
    expect(await screen.findByText('No fee items yet')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'New fee item' }));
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

    expect(await screen.findByText('Fee item saved as version 1.')).toBeInTheDocument();
    const body = lastPostBody();
    expect(Object.keys(body).sort()).toEqual(
      ['academic_year_id', 'amount', 'category', 'cohort_grade_level_id', 'currency', 'due_offset', 'due_rule', 'intent_id', 'name', 'organization_id'],
    );
    expect(body).toMatchObject({ name: 'Lab levy', category: 'levy', amount: '1500.00', currency: 'KES', due_rule: 'day_of_month', due_offset: 10, organization_id: SCHOOL, academic_year_id: YEAR, cohort_grade_level_id: GRADE });
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('BP-FEE-ITEM-001 refuses an inexact amount locally and sends nothing', async () => {
    http.get.mockResolvedValue({ data: { data: [], next_cursor: null, complete: true } });
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'New fee item' }));
    await userEvent.type(screen.getByLabelText(/^Amount/), '1500.5');
    await userEvent.click(screen.getByRole('button', { name: 'Save fee item' }));
    expect(screen.getByText('Enter the amount with two decimals, for example 1500.00.')).toBeInTheDocument();
    expect(http.post).not.toHaveBeenCalled();
  });

  it('BP-FEE-ITEM-001 supersedes the current version with its fixed scope and expected_version, and the old version reads superseded', async () => {
    http.get.mockResolvedValueOnce({ data: { data: [v1], next_cursor: null, complete: true } });
    http.get.mockResolvedValue({ data: { data: [{ ...v1, status: 'superseded' }, v2], next_cursor: null, complete: true } });
    http.post.mockResolvedValue({ data: v2 });
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: /Lab levy.*Version 1 · Current/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Supersede with a new version' }));
    expect(screen.getByLabelText(/^Currency code/)).toBeDisabled();
    const amount = screen.getByLabelText(/^Amount/);
    await userEvent.clear(amount);
    await userEvent.type(amount, '1750.50');
    await userEvent.click(screen.getByRole('button', { name: 'Save new version' }));

    expect(await screen.findByText('Version 2 saved; version 1 is superseded.')).toBeInTheDocument();
    expect(http.post.mock.calls[0][0]).toBe(`/finance/fee-items/${v1.id}/supersede`);
    const body = lastPostBody();
    expect(Object.keys(body).sort()).toEqual(
      ['amount', 'category', 'cohort_grade_level_id', 'currency', 'due_offset', 'due_rule', 'expected_version', 'intent_id', 'name', 'organization_id'],
    );
    expect(body).toMatchObject({ expected_version: 1, amount: '1750.50', currency: 'KES', organization_id: SCHOOL, cohort_grade_level_id: GRADE });
    const list = screen.getByRole('navigation', { name: 'Fee items' });
    expect(await within(list).findByRole('button', { name: /Version 1 · Superseded/ })).toBeInTheDocument();
    expect(within(list).getByRole('button', { name: /Version 2 · Current · KES 1750\.50/ })).toBeInTheDocument();
  });

  it('BP-FEE-ITEM-001 shows a stale-version refusal as a conflict and never as saved', async () => {
    http.get.mockResolvedValue({ data: { data: [v1], next_cursor: null, complete: true } });
    http.post.mockRejectedValue({ response: { status: 409, data: { error: { code: 'FINANCE.FEE_ITEM.VERSION_CONFLICT' } }, headers: {} } });
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: /Lab levy/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Supersede with a new version' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save new version' }));
    expect(await screen.findByText('Changed by someone else')).toBeInTheDocument();
    expect(screen.queryByText(/saved/)).toBeNull();
  });

  it('BP-FEE-ITEM-001 offers no fee item action while offline', async () => {
    online.value = false;
    http.get.mockResolvedValue({ data: { data: [], next_cursor: null, complete: true } });
    renderPage();
    expect(await screen.findByText('You are offline')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New fee item' })).toBeDisabled();
    expect(http.post).not.toHaveBeenCalled();
  });
});
