import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/rbac/permissions', () => ({}));
vi.mock('@/lib/rbac/roles', () => ({}));

// usePermissions mock — starts with isLoading: true
const mockHasPermission = vi.fn().mockReturnValue(true);
const mockHasRole = vi.fn().mockReturnValue(true);
const mockUsePermissions = vi.fn().mockReturnValue({
  hasPermission: mockHasPermission,
  hasRole: mockHasRole,
  isLoading: false,
});

vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => mockUsePermissions(),
}));

import { withPermission, withRole } from '@/components/auth/permission-hocs';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const TestComponent = ({ label }: { label: string }) => <div data-testid="test-comp">{label}</div>;

describe('withPermission HOC', () => {
  it('renders the wrapped component when permission is granted', () => {
    mockHasPermission.mockReturnValue(true);
    mockUsePermissions.mockReturnValue({ hasPermission: mockHasPermission, hasRole: mockHasRole, isLoading: false });

    const Protected = withPermission(TestComponent, 'read:students' as any);
    const { getByTestId } = wrap(<Protected label="Visible" />);
    expect(getByTestId('test-comp')).toBeTruthy();
  });

  it('renders fallback when permission is denied', () => {
    mockHasPermission.mockReturnValue(false);
    mockUsePermissions.mockReturnValue({ hasPermission: mockHasPermission, hasRole: mockHasRole, isLoading: false });

    const Protected = withPermission(TestComponent, 'read:students' as any, <span data-testid="fallback">No Access</span>);
    const { getByTestId } = wrap(<Protected label="Hidden" />);
    expect(getByTestId('fallback')).toBeTruthy();
  });

  it('renders nothing (null) when loading', () => {
    mockUsePermissions.mockReturnValue({ hasPermission: vi.fn(), hasRole: vi.fn(), isLoading: true });

    const Protected = withPermission(TestComponent, 'read:students' as any);
    const { container } = wrap(<Protected label="Loading" />);
    expect(container.firstChild).toBeNull();
  });

  it('renders nothing (null) when permission denied and no fallback', () => {
    mockHasPermission.mockReturnValue(false);
    mockUsePermissions.mockReturnValue({ hasPermission: mockHasPermission, hasRole: mockHasRole, isLoading: false });

    const Protected = withPermission(TestComponent, 'read:students' as any);
    const { queryByTestId } = wrap(<Protected label="Hidden" />);
    expect(queryByTestId('test-comp')).toBeNull();
  });

  it('passes props through to the wrapped component', () => {
    mockHasPermission.mockReturnValue(true);
    mockUsePermissions.mockReturnValue({ hasPermission: mockHasPermission, hasRole: mockHasRole, isLoading: false });

    const Protected = withPermission(TestComponent, 'read:students' as any);
    const { getByText } = wrap(<Protected label="Prop Passed" />);
    expect(getByText('Prop Passed')).toBeTruthy();
  });
});

describe('withRole HOC', () => {
  it('renders the wrapped component when role is granted', () => {
    mockHasRole.mockReturnValue(true);
    mockUsePermissions.mockReturnValue({ hasPermission: mockHasPermission, hasRole: mockHasRole, isLoading: false });

    const RoleProtected = withRole(TestComponent, 'admin' as any);
    const { getByTestId } = wrap(<RoleProtected label="Admin Content" />);
    expect(getByTestId('test-comp')).toBeTruthy();
  });

  it('renders fallback when role check fails', () => {
    mockHasRole.mockReturnValue(false);
    mockUsePermissions.mockReturnValue({ hasPermission: mockHasPermission, hasRole: mockHasRole, isLoading: false });

    const RoleProtected = withRole(TestComponent, 'admin' as any, <span data-testid="role-fallback">Unauthorized</span>);
    const { getByTestId } = wrap(<RoleProtected label="Hidden" />);
    expect(getByTestId('role-fallback')).toBeTruthy();
  });

  it('renders null when isLoading', () => {
    mockUsePermissions.mockReturnValue({ hasPermission: vi.fn(), hasRole: vi.fn(), isLoading: true });

    const RoleProtected = withRole(TestComponent, 'admin' as any);
    const { container } = wrap(<RoleProtected label="Loading" />);
    expect(container.firstChild).toBeNull();
  });

  it('renders null when role denied and no fallback', () => {
    mockHasRole.mockReturnValue(false);
    mockUsePermissions.mockReturnValue({ hasPermission: mockHasPermission, hasRole: mockHasRole, isLoading: false });

    const RoleProtected = withRole(TestComponent, 'admin' as any);
    const { queryByTestId } = wrap(<RoleProtected label="Hidden" />);
    expect(queryByTestId('test-comp')).toBeNull();
  });

  it('passes props through to the wrapped component', () => {
    mockHasRole.mockReturnValue(true);
    mockUsePermissions.mockReturnValue({ hasPermission: mockHasPermission, hasRole: mockHasRole, isLoading: false });

    const RoleProtected = withRole(TestComponent, 'admin' as any);
    const { getByText } = wrap(<RoleProtected label="Role Prop" />);
    expect(getByText('Role Prop')).toBeTruthy();
  });
});
