import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import PurchasesPage from './PurchasesPage';
import SuppliersPage from './SuppliersPage';
import { PurchaseNomination } from '../../admin/role-grants/PurchaseNomination';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const requestStepUp = vi.hoisted(() => vi.fn());
vi.mock('@/components/web-session/useStepUp', () => ({ useStepUp: () => ({ requestStepUp }) }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }));
const board = { requests: [], currencies: [], suppliers: [], proposals: [], preparer: true, currencyOptions: ['KWD'] };
async function sent(path: string, body: object) {
  await waitFor(() => expect(api.post).toHaveBeenCalledWith(path, { ...body, intent_id: expect.any(String) }, expect.objectContaining({ headers: { 'Idempotency-Key': expect.any(String) } })));
  expect(api.post.mock.calls[0][1].intent_id).toBe(api.post.mock.calls[0][2].headers['Idempotency-Key']);
}

describe('FR-031.a', () => {
  beforeEach(() => {
    api.get.mockReset().mockResolvedValue({ data: board });
    api.post.mockReset().mockResolvedValue({ data: {} });
  });
  it('AC1 opens suppliers from the grant menu and sends typed details', async () => {
    const add = vi.fn();
    addBoundScreenNavItems(add, path => path === '/finance/suppliers');
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ href: '/finance/suppliers' }));
    expect(NAV_OPERATION_BINDINGS['/finance/suppliers']).toBe('BP-FIN-VIEW-001');
    render(<SuppliersPage />);
    await screen.findByLabelText('Supplier name');
    change('Supplier name', 'Shop');
    change('Tax ID (optional)', 'T-1');
    change('Payment terms', 'Net 30');
    change('Reason and evidence', 'Quotation');
    await click('Create supplier');
    await sent('/finance/suppliers', { action: 'CREATE', name: 'Shop', tax_id: 'T-1', payment_terms: 'Net 30', reason: 'Quotation' });
  });
  it.each([['Approve supplier', 'APPROVE'], ['End supplier', 'END'], ['Submit correction', 'CORRECT']])('AC1 %s from a listed revision', async (label, action) => {
    const details = { name: 'Shop', tax_id: 'T-1', payment_terms: 'Net 30' };
    api.get.mockResolvedValue({ data: { ...board, preparer: action !== 'APPROVE', suppliers: [{ ...details, id: 's', revision: 2, canApprove: action === 'APPROVE', status: 'Pending' }] } });
    render(<SuppliersPage />);
    await screen.findByText('Shop');
    if (action === 'CORRECT') {
      await click('Correct supplier');
      change('Supplier name', 'Books');
      change('Reason and evidence', 'Checked');
    } else change('Reason for Shop', 'Checked');
    await click(label);
    await sent('/finance/suppliers', { supplier_id: 's', revision: 2, action, reason: 'Checked', ...(action === 'CORRECT' ? { ...details, name: 'Books' } : {}) });
  });
  it.each([['Issue order', 'ISSUE'], ['Reject request', 'REJECT'], ['Withdraw request', 'WITHDRAW'], ['Confirm full delivery','RECEIVE'], ['Request cancellation','CANCEL_REQUEST'], ['Confirm cancellation','CANCEL']])('AC1 %s uses server row references', async (label, action) => {
    const ref = ['ISSUE','REJECT','WITHDRAW'].includes(action) ? {} : { order_id: 'order' };
    api.get.mockResolvedValue({ data: { ...board, preparer: false, requests: [{ request_id: 'r', reviewed_lines: 2, ...ref, actions: [action], lines: [], total: '1.234', currency: 'KWD' }] } });
    render(<PurchasesPage />);
    await screen.findByLabelText('Reason and evidence');
    change('Reason and evidence', 'Checked');
    await click(label);
    await sent('/finance/purchases/decisions', { request_id: 'r', reviewed_lines: 2, ...ref, action, reason: 'Checked' });
  });
  it('AC-B retries the reviewed approval once with the same intent after step-up', async () => {
    api.get.mockResolvedValue({ data: { ...board, preparer: false, requests: [{ request_id: 'r', reviewed_lines: 3, actions: ['APPROVE'], lines: [], total: '1.234', currency: 'KWD' }] } });
    api.post.mockRejectedValueOnce({ response: { status: 403, data: { code: 'SECURITY.STEP_UP.REQUIRED' } } });
    requestStepUp.mockResolvedValueOnce(true);
    render(<PurchasesPage />);
    await screen.findByLabelText('Reason and evidence');
    change('Reason and evidence', 'Checked');
    const button = screen.getByRole('button', { name: 'Approve request' });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(requestStepUp).toHaveBeenCalledTimes(1);
    expect(api.post.mock.calls[1]).toEqual(api.post.mock.calls[0]);
    await sent('/finance/purchases/decisions', { request_id: 'r', reviewed_lines: 3, action: 'APPROVE', reason: 'Checked' });
  });
  it('AC1 proposes and publishes a school currency without typing a record reference', async () => {
    const page = render(<PurchasesPage />);
    await screen.findByLabelText('Purchasing currency');
    change('Purchasing currency', 'KWD');
    change('Policy source', 'Written decision');
    await click('Propose currency');
    await sent('/finance/purchases/currencies', { action: 'PROPOSE', currency: 'KWD', reason: 'Written decision' });
    page.unmount();
    api.get.mockResolvedValue({ data: { ...board, preparer: false, proposals: [{ id: 'p', currency: 'KWD', reason: 'Written decision', canPublish: true }] } });
    render(<PurchasesPage />);
    await screen.findByLabelText('Publication evidence');
    change('Publication evidence', 'Reviewed');
    await click('Publish currency');
    await sent('/finance/purchases/currencies', { action: 'PUBLISH', proposal_id: 'p', reason: 'Reviewed' });
  });
  it('AC1 nominates a listed finance approver via the school issuer', async () => {
    render(<PurchaseNomination school="school" person="person" name="Reviewer" />);
    await click('Name purchasing approver');
    change('Approval family', 'FINANCE_PURCHASE_ORDER');
    change('End (UTC)', '2030-01-01T10:00');
    change('Reason for appointment', 'School decision');
    await click('Confirm appointment');
    await sent('/access/schools/school/approvers', { family: 'FINANCE_PURCHASE_ORDER', person_id: 'person', effective_to: '2030-01-01T10:00:00.000Z', reason: 'School decision' });
  });
});
