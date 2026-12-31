/** Feature 52 FR-025: create a report about a chosen school and run it, page by page. */
import { type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

import CustomReportBuilder from '@/pages/platform/CustomReportBuilder';
import { addPlatformOwnerNavItems } from '@/hooks/useRoleNavigation/nav-platform-owner';

const SCHOOL = { id: 'school-1', name: 'Hill School' };
const STORED = {
  id: 'report-9', tenant_id: SCHOOL.id, name: 'Invoices due', description: '',
  data_source: 'subscription_invoices', columns: ['invoice_number'], created_at: '2026-04-01T00:00:00.000Z',
};

let saved: (typeof STORED)[] = [];
const clients: QueryClient[] = [];
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><CustomReportBuilder /></MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  saved = [];
  api.get.mockImplementation((path: string) =>
    Promise.resolve({ data: path === '/platform/tenants' ? [SCHOOL] : { items: saved, next_cursor: null } })
  );
});
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
});

describe('FR-025 platform custom reports', () => {
  it('offers the screen from the platform menu', () => {
    const items: string[] = [];
    addPlatformOwnerNavItems((item) => { items.push(item.href); }, () => true);
    expect(items).toContain('/platform-admin/reports');
  });

  it('saves a definition about the chosen school', async () => {
    const user = userEvent.setup();
    api.post.mockImplementation(() => {
      saved = [STORED];
      return Promise.resolve({ data: STORED });
    });
    mount();
    await user.click(await screen.findByRole('button', { name: /new report/i }));
    await screen.findByRole('option', { name: SCHOOL.name });
    await user.selectOptions(screen.getByRole('combobox', { name: 'School' }), SCHOOL.id);
    await user.type(screen.getByRole('textbox', { name: 'Report Name' }), 'Invoices due');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Data Source' }), 'subscription_invoices');
    await user.click(screen.getByRole('checkbox', { name: 'invoice_number' }));
    await user.click(screen.getByRole('button', { name: /save report/i }));
    expect(await screen.findByText('Invoices due')).toBeVisible();
    expect(api.post).toHaveBeenCalledWith('/platform/custom-reports', {
      tenant_id: SCHOOL.id, name: 'Invoices due', description: '',
      data_source: 'subscription_invoices', columns: ['invoice_number'],
      intent_id: expect.any(String),
    });
  });

  it('keeps the dialog and says so when the save fails', async () => {
    const user = userEvent.setup();
    api.post.mockRejectedValue(new Error('down'));
    mount();
    await user.click(await screen.findByRole('button', { name: /new report/i }));
    await screen.findByRole('option', { name: SCHOOL.name });
    await user.selectOptions(screen.getByRole('combobox', { name: 'School' }), SCHOOL.id);
    await user.type(screen.getByRole('textbox', { name: 'Report Name' }), 'X');
    await user.click(screen.getByRole('checkbox', { name: 'name' }));
    await user.click(screen.getByRole('button', { name: /save report/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save');
    expect(screen.getByRole('button', { name: /save report/i })).toBeInTheDocument();
  });

  it('runs a definition and reads the next page the server names', async () => {
    const user = userEvent.setup();
    saved = [STORED];
    api.post
      .mockResolvedValueOnce({ data: { columns: ['invoice_number'], rows: [{ invoice_number: 'INV-1' }], next_cursor: 'c1' } })
      .mockResolvedValueOnce({ data: { columns: ['invoice_number'], rows: [{ invoice_number: 'INV-2' }], next_cursor: null } });
    mount();
    await user.click(await screen.findByRole('button', { name: /run/i }));
    expect(await screen.findByText('INV-1')).toBeVisible();
    await user.click(screen.getByRole('button', { name: /next page/i }));
    expect(await screen.findByText('INV-2')).toBeVisible();
    await waitFor(() => expect(screen.queryByRole('button', { name: /next page/i })).not.toBeInTheDocument());
    expect(api.post).toHaveBeenNthCalledWith(1, '/platform/custom-reports/report-9/run', undefined, { params: {} });
    expect(api.post).toHaveBeenNthCalledWith(2, '/platform/custom-reports/report-9/run', undefined, { params: { cursor: 'c1' } });
  });

  it('shows a failed run as a failure, not as an empty result', async () => {
    const user = userEvent.setup();
    saved = [STORED];
    api.post.mockRejectedValue(new Error('down'));
    mount();
    await user.click(await screen.findByRole('button', { name: /run/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not run');
    expect(screen.queryByText('No data found')).not.toBeInTheDocument();
  });
});
