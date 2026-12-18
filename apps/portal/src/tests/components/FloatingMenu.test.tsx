import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({
  allowed: new Set<string>(),
  navigate: vi.fn(),
  signOut: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ signOut: h.signOut }) }));
vi.mock('@/hooks/useCapabilities', () => ({ useCapabilities: () => ({ canAccessRoute: (url: string) => h.allowed.has(url) }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { error: h.toastError } }));
vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useNavigate: () => h.navigate,
}));

import { FloatingMenu } from '@/components/FloatingMenu';

const open = () => {
  render(<MemoryRouter><FloatingMenu /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
  return within(screen.getByRole('presentation'));
};

describe('FloatingMenu', () => {
  beforeEach(() => {
    h.allowed = new Set(['/dashboard', '/students', '/finance/invoices']);
    h.navigate.mockReset();
    h.signOut.mockReset();
    h.toastError.mockReset();
  });

  it('keeps the menu closed until "Open menu" is pressed', () => {
    render(<MemoryRouter><FloatingMenu /></MemoryRouter>);
    expect(screen.queryByText('Management Portal')).not.toBeInTheDocument();
  });

  it('lists only the routes the capability check allows, plus Logout', () => {
    const menu = open();
    expect(menu.getByText('Management Portal')).toBeInTheDocument();
    // the sheet's icon-only close button carries no text; menu entries do
    const items = menu.getAllByRole('button').map((b) => b.textContent).filter((t) => t !== '');
    expect(items).toEqual(['Dashboard', 'Students', 'Invoices', 'Logout']);
  });

  it('navigates to the chosen route', () => {
    const menu = open();
    fireEvent.click(menu.getByRole('button', { name: 'Invoices' }));
    expect(h.navigate).toHaveBeenCalledWith('/finance/invoices');
  });

  it('signs out and returns to /auth on Logout', async () => {
    h.signOut.mockResolvedValue(undefined);
    const menu = open();
    fireEvent.click(menu.getByRole('button', { name: 'Logout' }));
    await waitFor(() => expect(h.navigate).toHaveBeenCalledWith('/auth'));
    expect(h.signOut).toHaveBeenCalledTimes(1);
  });

  it('shows an error toast and does not navigate when sign-out fails', async () => {
    h.signOut.mockRejectedValue(new Error('network'));
    const menu = open();
    fireEvent.click(menu.getByRole('button', { name: 'Logout' }));
    await waitFor(() => expect(h.toastError).toHaveBeenCalledWith('Something went wrong. Please try again.'));
    expect(h.navigate).not.toHaveBeenCalled();
  });

  it('lists both Materials entries without a duplicate React key when teacher and student routes are allowed', () => {
    h.allowed = new Set(['/teacher/materials', '/student/materials']);
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      open();
      fireEvent.click(screen.getAllByRole('button', { name: 'Materials' })[1]);
      expect(h.navigate).toHaveBeenCalledWith('/student/materials');
      const keyWarnings = consoleError.mock.calls.filter((args) => String(args[0]).includes('same key'));
      expect(keyWarnings).toEqual([]);
    } finally {
      consoleError.mockRestore();
    }
  });
});
