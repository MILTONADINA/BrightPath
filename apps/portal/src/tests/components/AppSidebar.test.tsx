import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const sb = vi.hoisted(() => ({
  allowed: new Set<string>(),
  canAccessRoute: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ signOut: sb.signOut }) }));
vi.mock('@/hooks/useCapabilities', () => ({ useCapabilities: () => ({ canAccessRoute: sb.canAccessRoute }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import { AppSidebar } from '@/components/AppSidebar';

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><AppSidebar /></MemoryRouter>);

beforeEach(() => {
  sb.allowed = new Set(['/dashboard', '/students']);
  sb.canAccessRoute.mockReset().mockImplementation((url: string) => sb.allowed.has(url));
  sb.signOut.mockReset().mockResolvedValue(undefined);
});

describe('AppSidebar', () => {
  it('shows only the routes the capability check admits, plus Logout', () => {
    renderAt('/dashboard');
    const nav = screen.getByLabelText('Main navigation sidebar');
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');
    expect(within(nav).getByRole('link', { name: 'Student Management' })).toHaveAttribute('href', '/students');
    expect(within(nav).getAllByRole('link')).toHaveLength(2);
    expect(within(nav).queryByRole('link', { name: 'Finance Dashboard' })).toBeNull();
    expect(within(nav).getByText('Logout')).toBeInTheDocument();
    expect(sb.canAccessRoute).toHaveBeenCalledWith('/finance/dashboard');
    expect(sb.canAccessRoute).not.toHaveBeenCalledWith('#');
  });

  it('shows only Logout when the capability check admits no route', () => {
    sb.allowed = new Set();
    renderAt('/');
    expect(screen.queryAllByRole('link')).toHaveLength(0);
    expect(screen.getByText('Logout')).toBeInTheDocument();
  });

  it('signs out when Logout is clicked', () => {
    renderAt('/dashboard');
    fireEvent.click(screen.getByText('Logout'));
    expect(sb.signOut).toHaveBeenCalledTimes(1);
  });
});
