import { beforeEach, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AlumniFunds from '@/pages/alumni/AlumniFunds';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'reader' }, getCurrentOrganizationId: () => 'school' }) }));
vi.mock('@/pages/alumni/capabilities', () => ({ useAlumniOnboardingCapabilities: () => new Set(['finance.fund.allocate', 'finance.fund.correct']) }));

beforeEach(() => {
  post.mockReset();
  get.mockReset();
});

it('AC2 selects an earlier allocation from Funds and appends a linked correction', async () => {
  const row = { id: 'a1', fund_id: 'f1', currency: 'KES', amount_minor: '70000', corrects_id: null, created_at: '2026-12-01' };
  get.mockResolvedValueOnce({ data: { data: [{ id: 'f1', name: 'Books', status: 'ACTIVE' }] } })
    .mockResolvedValue({ data: { allocations: { data: [row], next_cursor: null } } });
  post.mockResolvedValue({ data: { ...row, id: 'a2', corrects_id: 'a1', amount_minor: '-500' } });
  render(<QueryClientProvider client={new QueryClient()}><AlumniFunds /></QueryClientProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Allocation history for Books' }));
  fireEvent.click(await screen.findByRole('button', { name: /Correct allocation/ }));
  fireEvent.change(screen.getByLabelText(/Change \(KES\)/), { target: { value: '-5' } });
  fireEvent.change(screen.getByLabelText(/Reason for correction/), { target: { value: 'Entry error' } });
  fireEvent.click(screen.getByRole('button', { name: 'Append correction' }));
  expect(await screen.findByText(/A linked correction/)).toBeVisible();
  expect(post.mock.calls[0][0]).toBe('/finance/fund-allocations/a1/corrections');
});

it('AC1 drafts by name and purpose, hides self-approval and closes at the displayed version', async () => {
  get.mockResolvedValueOnce({ data: { data: [], next_cursor: null } }).mockResolvedValue({ data: { data: [
    { id: 'f1', name: 'Books', purpose_ref: 'Library', currency: 'KES', version: 1, status: 'DRAFT', created_by: 'reader' },
  ], next_cursor: null } });
  post.mockResolvedValue({ data: {} });
  render(<QueryClientProvider client={new QueryClient()}><AlumniFunds /></QueryClientProvider>);
  expect(await screen.findByText('No funds on this page.')).toBeVisible();
  fireEvent.change(screen.getByLabelText(/Fund name/), { target: { value: 'Books' } });
  fireEvent.change(screen.getByLabelText(/Purpose restriction/), { target: { value: 'Library' } });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /Currency/ }));
  fireEvent.click(await screen.findByRole('option', { name: 'KES' }));
  fireEvent.click(screen.getByRole('button', { name: 'Draft fund' }));
  expect(await screen.findByText('Books')).toBeVisible();
  expect(post.mock.calls[0][1]).toEqual({ organization_id: 'school', name: 'Books', purpose_ref: 'Library', currency: 'KES', intent_id: post.mock.calls[0][2].headers['Idempotency-Key'] });
  expect(screen.queryByRole('button', { name: /Approve Books/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Close Books' }));
  expect(await screen.findByText('Fund closed.')).toBeVisible();
  expect(post.mock.calls[1].slice(0, 2)).toEqual(['/finance/restricted-funds/f1/close', { organization_id: 'school', expected_version: 1 }]);
});

it('AC1 pages funds by name and AC3 retries the exact approval once after step-up', async () => {
  get.mockResolvedValueOnce({ data: { data: [], next_cursor: 'next' } }).mockResolvedValue({ data: { data: [
    { id: 'f1', name: 'Books', purpose_ref: 'Library', currency: 'KES', version: 2, status: 'DRAFT', created_by: 'other' },
  ], next_cursor: null } });
  post.mockRejectedValueOnce({ response: { status: 403, data: { error: { code: 'SECURITY.STEP_UP.REQUIRED' } } } }).mockResolvedValue({ data: {} });
  render(<QueryClientProvider client={new QueryClient()}><AlumniFunds /></QueryClientProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
  expect(await screen.findByText('Books')).toBeVisible();
  const approve = screen.getByRole('button', { name: /Approve Books/ });
  fireEvent.click(approve);
  fireEvent.click(approve);
  fireEvent.click(await screen.findByRole('button', { name: /Retry approval/ }));
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  expect(post.mock.calls[0]).toEqual(['/finance/restricted-funds/f1/approve', { organization_id: 'school', expected_version: 2 }, { headers: { 'Idempotency-Key': expect.any(String) } }]);
  expect(post.mock.calls[1]).toEqual(post.mock.calls[0]);
});
