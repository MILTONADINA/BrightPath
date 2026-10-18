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

  it('keeps an unknown status visibly unavailable and setup non-actionable', () => {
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
    expect(screen.getByText('MFA status unavailable')).toBeTruthy();
    expect(screen.queryByText('MFA is not enrolled')).toBeNull();
    expect(screen.getByText('Set up MFA')).toBeDisabled();
    fireEvent.click(screen.getByText('Retry'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('allows management only after a verified active read', () => {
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
    fireEvent.click(screen.getByText('Manage MFA'));
    expect(navigate).toHaveBeenCalledWith('/security/mfa');
  });
});
