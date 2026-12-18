import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { TenantDirectoryItem } from '@/lib/api/platform';

const api = vi.hoisted(() => ({
  fetchTenantDirectoryList: vi.fn<() => Promise<TenantDirectoryItem[]>>(),
  fetchTenantRegistryList: vi.fn<() => Promise<TenantDirectoryItem[]>>(),
  navigate: vi.fn<(to: string) => void>(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => api.navigate };
});

vi.mock('@/lib/api/platform', () => ({
  fetchTenantDirectoryList: api.fetchTenantDirectoryList,
  fetchTenantRegistryList: api.fetchTenantRegistryList,
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

import TenantDirectory from '@/pages/platform/TenantDirectory';

const recent = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
const old = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000).toISOString();

const activeTenant: TenantDirectoryItem = {
  id: 'tenant-a',
  name: 'Nairobi Academy',
  country_code: 'KE',
  currency: 'KES',
  institution_level: 'secondary',
  created_at: recent,
  active: true,
};
const suspendedTenant: TenantDirectoryItem = {
  id: 'tenant-b',
  name: 'Lagos College',
  country_code: 'NG',
  currency: 'NGN',
  institution_level: 'tertiary',
  created_at: old,
  active: false,
};

const wrap = (ui: ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
};

const statValue = (title: string) => {
  const titleEl = screen.getByText(title);
  const card = titleEl.closest('.MuiPaper-root');
  if (!(card instanceof HTMLElement)) throw new Error(`no card for ${title}`);
  return card;
};

beforeEach(() => {
  api.fetchTenantDirectoryList.mockReset();
  api.fetchTenantRegistryList.mockReset();
  api.navigate.mockReset();
  api.fetchTenantRegistryList.mockResolvedValue([]);
});

describe('TenantDirectory', () => {
  it('shows a progress indicator and no table while the directory loads', () => {
    api.fetchTenantDirectoryList.mockReturnValue(new Promise(() => undefined));
    wrap(<TenantDirectory />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Tenant Directory' })).toBeNull();
  });

  it('reads the directory and warms the registry exactly once each', async () => {
    api.fetchTenantDirectoryList.mockResolvedValue([activeTenant]);
    wrap(<TenantDirectory />);
    await screen.findByText('Nairobi Academy');
    expect(api.fetchTenantDirectoryList).toHaveBeenCalledTimes(1);
    expect(api.fetchTenantDirectoryList).toHaveBeenCalledWith();
    expect(api.fetchTenantRegistryList).toHaveBeenCalledTimes(1);
  });

  it('lists each tenant with level, country, currency and active/suspended status', async () => {
    api.fetchTenantDirectoryList.mockResolvedValue([activeTenant, suspendedTenant]);
    wrap(<TenantDirectory />);
    const activeRow = (await screen.findByText('Nairobi Academy')).closest('tr');
    const suspendedRow = screen.getByText('Lagos College').closest('tr');
    if (!activeRow || !suspendedRow) throw new Error('rows missing');
    expect(within(activeRow).getByText('secondary')).toBeInTheDocument();
    expect(within(activeRow).getByText('KE')).toBeInTheDocument();
    expect(within(activeRow).getByText('KES')).toBeInTheDocument();
    expect(within(activeRow).getByText('Active')).toBeInTheDocument();
    expect(within(suspendedRow).getByText('NG')).toBeInTheDocument();
    expect(within(suspendedRow).getByText('NGN')).toBeInTheDocument();
    expect(within(suspendedRow).getByText('Suspended')).toBeInTheDocument();
  });

  it('counts total tenants and only tenants created in the last 30 days for This Month', async () => {
    api.fetchTenantDirectoryList.mockResolvedValue([activeTenant, suspendedTenant]);
    wrap(<TenantDirectory />);
    await screen.findByText('Nairobi Academy');
    expect(within(statValue('Total Tenants')).getByText('2')).toBeInTheDocument();
    expect(within(statValue('This Month')).getByText('1')).toBeInTheDocument();
  });

  it('counts only non-suspended tenants as Active Tenants', async () => {
    api.fetchTenantDirectoryList.mockResolvedValue([activeTenant, suspendedTenant]);
    wrap(<TenantDirectory />);
    await screen.findByText('Nairobi Academy');
    expect(within(statValue('Active Tenants')).getByText('1')).toBeInTheDocument();
    expect(within(statValue('Active Tenants')).queryByText('2')).toBeNull();
  });

  it('shows a retryable error, never zero counts, when the directory read fails', async () => {
    api.fetchTenantDirectoryList.mockRejectedValue(new Error('directory read failed'));
    wrap(<TenantDirectory />);
    expect(await screen.findByText('Tenant directory unavailable')).toBeInTheDocument();
    expect(screen.queryByText('Total Tenants')).toBeNull();
    expect(screen.queryByText('Active Tenants')).toBeNull();
  });

  it('shows zero counts and no tenant rows when the directory is empty', async () => {
    api.fetchTenantDirectoryList.mockResolvedValue([]);
    wrap(<TenantDirectory />);
    await screen.findByRole('heading', { name: 'Tenant Directory' });
    expect(within(statValue('Total Tenants')).getByText('0')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /More actions for/ })).toBeNull();
  });

  it('opens the details dialog for exactly the chosen tenant', async () => {
    api.fetchTenantDirectoryList.mockResolvedValue([activeTenant, suspendedTenant]);
    wrap(<TenantDirectory />);
    fireEvent.click(await screen.findByRole('button', { name: 'More actions for Lagos College' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'View Details' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Tenant Details')).toBeInTheDocument();
    expect(within(dialog).getByText('Detailed information about Lagos College')).toBeInTheDocument();
    expect(within(dialog).getByText('tenant-b')).toBeInTheDocument();
    expect(api.navigate).not.toHaveBeenCalled();
  });

  it('navigates to the lifecycle screen of the chosen tenant', async () => {
    api.fetchTenantDirectoryList.mockResolvedValue([activeTenant]);
    wrap(<TenantDirectory />);
    fireEvent.click(await screen.findByRole('button', { name: 'More actions for Nairobi Academy' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Subscription & lifecycle/ }));
    expect(api.navigate).toHaveBeenCalledWith('/platform-admin/tenants/tenant-a/lifecycle');
  });

  it('offers Restrict for an active tenant and routes it to the restriction screen', async () => {
    api.fetchTenantDirectoryList.mockResolvedValue([activeTenant]);
    wrap(<TenantDirectory />);
    fireEvent.click(await screen.findByRole('button', { name: 'More actions for Nairobi Academy' }));
    expect(screen.queryByRole('menuitem', { name: /Lift Restriction/ })).toBeNull();
    fireEvent.click(await screen.findByRole('menuitem', { name: /Restrict Tenant/ }));
    expect(api.navigate).toHaveBeenCalledWith('/platform-admin/tenants/tenant-a/restriction');
  });

  it('offers Lift Restriction (not Restrict) for a suspended tenant', async () => {
    api.fetchTenantDirectoryList.mockResolvedValue([suspendedTenant]);
    wrap(<TenantDirectory />);
    fireEvent.click(await screen.findByRole('button', { name: 'More actions for Lagos College' }));
    expect(screen.queryByRole('menuitem', { name: /Restrict Tenant/ })).toBeNull();
    fireEvent.click(await screen.findByRole('menuitem', { name: /Lift Restriction/ }));
    expect(api.navigate).toHaveBeenCalledWith('/platform-admin/tenants/tenant-b/restriction');
  });
});
