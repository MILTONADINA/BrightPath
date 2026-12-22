import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  signOut: vi.fn(),
  allowed: new Set<string>(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ signOut: mocks.signOut }) }));
vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({ canAccessRoute: (url: string) => mocks.allowed.has(url) }),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

import { IconSidebar } from '@/components/IconSidebar';

const renderAt = (path: string) =>
  render(<MemoryRouter initialEntries={[path]}><IconSidebar isExpanded setIsExpanded={vi.fn()} /></MemoryRouter>);

describe('IconSidebar', () => {
  beforeEach(() => {
    mocks.signOut.mockReset().mockResolvedValue(undefined);
    mocks.allowed = new Set(['/dashboard', '/finance/invoices']);
  });

  it('shows only the routes the capabilities allow, plus Logout', () => {
    renderAt('/dashboard');
    const links = screen.getAllByRole('link').map((a) => [a.getAttribute('aria-label'), a.getAttribute('href')]);
    expect(links).toEqual([['Dashboard', '/dashboard'], ['Invoices', '/finance/invoices']]);
    expect(screen.queryByRole('link', { name: 'Students' })).toBeNull();
    expect(screen.getByLabelText('Logout')).toBeInTheDocument();
  });

  it('signs out when Logout is clicked', async () => {
    renderAt('/dashboard');
    fireEvent.click(screen.getByLabelText('Logout'));
    await waitFor(() => expect(mocks.signOut).toHaveBeenCalledTimes(1));
  });

  it('renders both Materials links without a duplicate React key when teacher and student routes are allowed', () => {
    mocks.allowed = new Set(['/teacher/materials', '/student/materials']);
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      renderAt('/dashboard');
      expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/teacher/materials', '/student/materials']);
      const keyWarnings = consoleError.mock.calls.filter((args) => String(args[0]).includes('same key'));
      expect(keyWarnings).toEqual([]);
    } finally {
      consoleError.mockRestore();
    }
  });
});
