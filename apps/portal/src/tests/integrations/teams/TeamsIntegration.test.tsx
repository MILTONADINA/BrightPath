import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// backendApi returns a connected integration so the "connected" view (with the
// Sync button) renders.
const backendGet = vi.fn().mockResolvedValue({ data: { access_token: 'tok-1' } });
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => backendGet(...a) },
}));

const toastFn = vi.fn();
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: toastFn }) }));

vi.mock('@/theme/motion', () => ({ spin: 'spin' }));

// Lightweight UI mocks so we can interact with the real Button onClick.
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => (
    <button onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children }: any) => <span>{children}</span> }));

import { TeamsIntegration } from '@/integrations/teams/TeamsIntegration';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
};

describe('TeamsIntegration', () => {
  beforeEach(() => {
    backendGet.mockClear().mockResolvedValue({ data: { access_token: 'tok-1' } });
    toastFn.mockClear();
    // Microsoft Graph joinedTeams fetch
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ value: [] }),
    }));
  });

  // R8-25: the "Sync Teams & Members" button used to be a dead empty-onClick
  // no-op. It must now perform a real sync (re-pull the joined-teams list) and
  // report the outcome via toast.
  it('Sync button performs a real refetch and reports the outcome (not a no-op)', async () => {
    wrap(<TeamsIntegration />);

    const syncBtn = await screen.findByRole('button', { name: /sync teams & members/i });

    // Graph was hit once for the initial team list; clear so we can prove the
    // click triggers a real second pull.
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    (global.fetch as ReturnType<typeof vi.fn>).mockClear();

    fireEvent.click(syncBtn);

    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
      'https://graph.microsoft.com/v1.0/me/joinedTeams',
      expect.any(Object),
    ));
    await waitFor(() => expect(toastFn).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Teams synced' }),
    ));
  });
});
