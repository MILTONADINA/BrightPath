import { act, render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@mui/material/styles', () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@emotion/react', () => ({
  CacheProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@emotion/cache', () => ({ default: vi.fn(() => ({})) }));
vi.mock('stylis', () => ({ prefixer: vi.fn() }));
vi.mock('stylis-plugin-rtl', () => ({ default: vi.fn() }));
vi.mock('@/i18n/config', () => ({
  default: { language: 'en', on: vi.fn(), off: vi.fn() },
}));
vi.mock('@/theme/muiTheme', () => ({ createAppTheme: vi.fn(() => ({})) }));
vi.mock('@/lib/api/tenant', () => ({ fetchTenantConfigTable: vi.fn() }));
type Principal = { userId: string } | null;
const session = vi.hoisted(() => ({
  principal: null as { userId: string } | null,
  listeners: new Set<(event: string, principal: { userId: string } | null) => void>(),
}));
vi.mock('@/lib/api/auth/web-session', () => ({
  currentWebSessionPrincipal: () => session.principal,
  onWebSessionChange: (listener: (event: string, principal: { userId: string } | null) => void) => {
    session.listeners.add(listener);
    return () => session.listeners.delete(listener);
  },
}));
function emit(event: string, principal: Principal) {
  session.principal = principal;
  act(() => { for (const listener of session.listeners) listener(event, principal); });
}

import { DirectionProvider } from '@/components/DirectionProvider';
import { fetchTenantConfigTable } from '@/lib/api/tenant';
import { createAppTheme } from '@/theme/muiTheme';

describe('DirectionProvider tenant branding', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.principal = { userId: 'user-1' };
    session.listeners.clear();
  });

  it('applies authoritative tenant colors while ignoring unrelated config', async () => {
    vi.mocked(fetchTenantConfigTable).mockResolvedValue({
      primary_color: '#0066cc',
      secondary_color: '#4f46e5',
      language: 'sw',
    } as never);

    render(<DirectionProvider><div>child</div></DirectionProvider>);

    await waitFor(() => {
      expect(createAppTheme).toHaveBeenLastCalledWith('light', {
        primaryColor: '#0066cc',
        secondaryColor: '#4f46e5',
      }, 'ltr');
    });
  });

  it('keeps the neutral theme when branding cannot be read', async () => {
    vi.mocked(fetchTenantConfigTable).mockRejectedValue(new Error('offline'));

    render(<DirectionProvider><div>child</div></DirectionProvider>);

    await waitFor(() => {
      expect(createAppTheme).toHaveBeenLastCalledWith('light', undefined, 'ltr');
    });
  });

  it('sends no session-bound branding read for an anonymous visitor (public routes)', async () => {
    session.principal = null;
    vi.mocked(fetchTenantConfigTable).mockResolvedValue({ primary_color: '#0066cc' } as never);

    render(<DirectionProvider><div>child</div></DirectionProvider>);
    await act(async () => { await Promise.resolve(); });

    expect(fetchTenantConfigTable).not.toHaveBeenCalled();
    expect(createAppTheme).toHaveBeenLastCalledWith('light', undefined, 'ltr');
  });

  it('reads branding once the BFF reports a signed-in principal, once per user', async () => {
    session.principal = null;
    vi.mocked(fetchTenantConfigTable).mockResolvedValue({ primary_color: '#0066cc' } as never);
    render(<DirectionProvider><div>child</div></DirectionProvider>);
    expect(fetchTenantConfigTable).not.toHaveBeenCalled();

    emit('SIGNED_IN', { userId: 'user-1' });
    emit('REFRESHED', { userId: 'user-1' });
    await waitFor(() => {
      expect(createAppTheme).toHaveBeenLastCalledWith('light', {
        primaryColor: '#0066cc',
        secondaryColor: undefined,
      }, 'ltr');
    });
    expect(fetchTenantConfigTable).toHaveBeenCalledTimes(1);

    emit('SIGNED_OUT', null);
    expect(fetchTenantConfigTable).toHaveBeenCalledTimes(1);
    emit('SIGNED_IN', { userId: 'user-2' });
    expect(fetchTenantConfigTable).toHaveBeenCalledTimes(2);
  });
  it('drops the previous tenant branding on sign-out so the next user on a shared device sees the neutral theme', async () => {
    vi.mocked(fetchTenantConfigTable).mockResolvedValue({ primary_color: '#0066cc' } as never);
    render(<DirectionProvider><div>child</div></DirectionProvider>);
    await waitFor(() => {
      expect(createAppTheme).toHaveBeenLastCalledWith('light', {
        primaryColor: '#0066cc',
        secondaryColor: undefined,
      }, 'ltr');
    });

    emit('SIGNED_OUT', null);

    expect(createAppTheme).toHaveBeenLastCalledWith('light', undefined, 'ltr');
  });

  it('never applies a late branding answer for a principal that has already changed', async () => {
    let answerFirst: (value: unknown) => void = () => undefined;
    vi.mocked(fetchTenantConfigTable)
      .mockReturnValueOnce(new Promise((resolve) => { answerFirst = resolve; }) as never)
      .mockResolvedValueOnce({ primary_color: '#22aa22' } as never);
    render(<DirectionProvider><div>child</div></DirectionProvider>);

    emit('SIGNED_OUT', null);
    emit('SIGNED_IN', { userId: 'user-2' });
    await waitFor(() => {
      expect(createAppTheme).toHaveBeenLastCalledWith('light', {
        primaryColor: '#22aa22',
        secondaryColor: undefined,
      }, 'ltr');
    });
    await act(async () => { answerFirst({ primary_color: '#0066cc' }); await Promise.resolve(); });

    expect(createAppTheme).toHaveBeenLastCalledWith('light', {
      primaryColor: '#22aa22',
      secondaryColor: undefined,
    }, 'ltr');
  });
});
