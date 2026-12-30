import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';

const um = vi.hoisted(() => ({
  navigate: vi.fn(),
  signOut: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Amina Wanjiru Otieno' },
    user: { id: 'u1', email: 'amina@school.ke' },
    signOut: um.signOut,
  }),
}));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => um.navigate };
});
vi.mock('sonner', () => ({ toast: { error: um.toastError, success: vi.fn() } }));

import { UserMenu } from '@/components/navigation/UserMenu';

const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);
const openMenu = () => fireEvent.click(screen.getByRole('button', { name: 'Open account menu' }));

describe('UserMenu', () => {
  beforeEach(() => {
    um.navigate.mockReset();
    um.signOut.mockReset();
    um.toastError.mockReset();
  });

  it('shows the first two initials on the account trigger and the name and email in the menu', () => {
    wrap(<UserMenu />);
    expect(screen.getByRole('button', { name: 'Open account menu' })).toHaveTextContent('AW');
    openMenu();
    expect(screen.getByText('Amina Wanjiru Otieno')).toBeInTheDocument();
    expect(screen.getByText('amina@school.ke')).toBeInTheDocument();
  });

  it('navigates to the security settings from the menu', () => {
    wrap(<UserMenu />);
    openMenu();
    fireEvent.click(screen.getByText('Security'));
    expect(um.navigate).toHaveBeenCalledWith('/settings/security');
  });

  it('signs out and then returns to the auth page', async () => {
    um.signOut.mockResolvedValue(undefined);
    wrap(<UserMenu />);
    openMenu();
    fireEvent.click(screen.getByText('Log out'));
    await waitFor(() => expect(um.navigate).toHaveBeenCalledWith('/auth'));
    expect(um.signOut).toHaveBeenCalledTimes(1);
    expect(um.toastError).not.toHaveBeenCalled();
  });

  it('reports a failed sign-out and stays on the page', async () => {
    um.signOut.mockRejectedValue(new Error('network'));
    wrap(<UserMenu />);
    openMenu();
    fireEvent.click(screen.getByText('Log out'));
    await waitFor(() => expect(um.toastError).toHaveBeenCalledWith('Could not sign out. Please try again.'));
    expect(um.navigate).not.toHaveBeenCalled();
  });
});
