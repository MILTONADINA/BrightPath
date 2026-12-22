import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { RoleDescription } from '@/lib/api/settings';

const http = vi.hoisted(() => ({
  get: vi.fn<(path: string) => Promise<{ data: RoleDescription[] | null }>>(),
}));

vi.mock('@/lib/api/backendApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/backendApi')>();
  return { ...actual, backendApi: { ...actual.backendApi, get: http.get } };
});

import { RolePermissionsReference } from '@/components/roles/RolePermissionsReference';

const principal: RoleDescription = {
  role_key: 'principal',
  role_name: 'Principal',
  description: 'Leads the school',
  hierarchy_level: 2,
  permissions: ['approve_reports', 'manage_staff'],
};
const teacher: RoleDescription = {
  role_key: 'teacher',
  role_name: 'Teacher',
  description: 'Teaches classes',
  hierarchy_level: 5,
  permissions: ['mark_attendance'],
};

function renderIt() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><RolePermissionsReference /></QueryClientProvider>);
}

function roleCard(name: string): HTMLElement {
  const card = screen.getByText(name).closest('.MuiCard-root, .MuiPaper-root');
  if (!(card instanceof HTMLElement)) throw new Error(`no card for ${name}`);
  return card;
}

beforeEach(() => {
  http.get.mockReset();
});

describe('RolePermissionsReference', () => {
  it('shows a loading message while role definitions load', () => {
    http.get.mockReturnValue(new Promise<{ data: RoleDescription[] }>(() => undefined));
    renderIt();
    expect(screen.getByText('Loading role definitions...')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Role Definitions/ })).toBeNull();
  });

  it('reads /settings/role-descriptions and renders one card per role with level and description', async () => {
    http.get.mockResolvedValue({ data: [principal, teacher] });
    renderIt();
    expect(await screen.findByRole('heading', { level: 2, name: 'Role Definitions & Permissions' })).toBeInTheDocument();
    expect(http.get).toHaveBeenCalledWith('/settings/role-descriptions');
    const p = roleCard('Leads the school');
    expect(within(p).getByText('Principal')).toBeInTheDocument();
    expect(within(p).getByText('Level 2')).toBeInTheDocument();
    const t = roleCard('Teaches classes');
    expect(within(t).getByText('Level 5')).toBeInTheDocument();
  });

  it('humanises each permission key under its own role only', async () => {
    http.get.mockResolvedValue({ data: [principal, teacher] });
    renderIt();
    await screen.findByText('Leads the school');
    const p = roleCard('Leads the school');
    expect(within(p).getByText('Approve Reports')).toBeInTheDocument();
    expect(within(p).getByText('Manage Staff')).toBeInTheDocument();
    expect(within(p).queryByText('Mark Attendance')).toBeNull();
    expect(within(roleCard('Teaches classes')).getByText('Mark Attendance')).toBeInTheDocument();
  });

  it('treats a null payload as no roles while still showing the static multi-role guidance', async () => {
    http.get.mockResolvedValue({ data: null });
    renderIt();
    expect(await screen.findByText('Multi-Role Users')).toBeInTheDocument();
    expect(screen.queryByText(/^Level /)).toBeNull();
    expect(screen.getByText('Standalone School Principal')).toBeInTheDocument();
  });
});
