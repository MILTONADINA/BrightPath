import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MFAStatusCard } from '@/components/settings/MFAStatusCard';

const navigate = vi.fn();
const refetch = vi.fn();
const state: { value: Record<string, unknown> } = { value: {} };

vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual<typeof import('react-router-dom')>('react-router-dom')),
  useNavigate: () => navigate,
}));
vi.mock('@/hooks/useMFASettings', () => ({ useMFASettings: () => state.value }));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h2>{children}</h2>,
  CardContent: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children }: any) => <span>{children}</span> }));

describe('MFAStatusCard', () => {
  beforeEach(() => {
    navigate.mockClear();
    refetch.mockClear();
    state.value = { settings: null, isLoading: false, isError: false, error: null, refetch };
  });

  it('states the two-authenticator rule without claiming an unknown enrollment status', () => {
    state.value = {
      settings: null,
      isLoading: false,
      isError: true,
      error: new Error('offline'),
      refetch,
    };
    render(
      <MemoryRouter>
        <MFAStatusCard />
      </MemoryRouter>
    );
    expect(screen.getByText('Set up two authenticator apps or devices. If you lose one, you can still sign in with the other.')).toBeInTheDocument();
    expect(screen.queryByText('MFA is not enrolled')).toBeNull();
    expect(screen.queryByText('MFA is active and verified')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Manage two-step sign-in' }));
    expect(navigate).toHaveBeenCalledWith('/security/mfa');
    expect(refetch).not.toHaveBeenCalled();
  });

  it('links to the ceremony without trusting legacy factor status', () => {
    state.value = {
      settings: { enabled: true, verified: true, method: 'authenticator' },
      isLoading: false,
      isError: false,
      error: null,
      refetch,
    };
    render(
      <MemoryRouter>
        <MFAStatusCard />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Manage two-step sign-in' }));
    expect(navigate).toHaveBeenCalledWith('/security/mfa');
    expect(screen.queryByText('MFA is active and verified')).toBeNull();
  });
});
