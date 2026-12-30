/**
 * Feature 82 — FR-011: support access is time-bound. The banner shows the
 * remaining time (aria-live polite), switches to an expired state that blocks
 * actions when the clock passes the server expiry or NestJS answers
 * AUTH.SUPPORT_ELEVATION.EXPIRED, and a null expiry is never non-expiring.
 * Start/end are idempotent and a disabled operation renders a non-disclosing
 * unavailable state.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor, within } from '@testing-library/react';

const backendPost = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: (...a: unknown[]) => backendPost(...a) },
}));
vi.mock('@/lib/finance-authority-cache', () => ({ notifyFinanceAuthorityChanged: vi.fn() }));

import { SupportElevationBanner } from '@/components/platform/SupportElevationBanner';
import {
  SUPPORT_ELEVATION_KEYS,
  endSupportElevation,
  formatRemaining,
  remainingMs,
} from '@/components/platform/SupportElevationBanner.helpers';
import { ImpersonateUserDialog } from '@/components/platform/ImpersonateUserDialog';
import { emitSupportElevationExpired, resetStepUpSignalsForTests } from '@/lib/api/step-up-signal';

const T0 = Date.parse('2026-11-12T10:00:00.000Z');

describe('SupportElevationBanner — FR-011', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(T0);
    resetStepUpSignalsForTests();
    sessionStorage.clear();
    backendPost.mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
    resetStepUpSignalsForTests();
  });

  it('shows remaining time and announces it politely', () => {
    render(
      <SupportElevationBanner
        targetName="Jane"
        expiresAt="2026-11-12T10:15:00.000Z"
        onExit={vi.fn()}
      />
    );
    const banner = screen.getByTestId('support-elevation-banner');
    expect(banner).toHaveAttribute('data-state', 'active');
    expect(within(banner).getByText('15:00 left')).toBeInTheDocument();
    const live = screen.getByTestId('support-elevation-live');
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(live).toHaveTextContent('15 minutes of support access remain.');
    expect(screen.queryByTestId('support-elevation-expired-blocker')).toBeNull();
  });

  it('switches to an expired, action-blocking state when the server expiry passes', () => {
    render(
      <SupportElevationBanner
        targetName="Jane"
        expiresAt="2026-11-12T10:00:05.000Z"
        onExit={vi.fn()}
      />
    );
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.getByTestId('support-elevation-banner')).toHaveAttribute('data-state', 'expired');
    expect(screen.getByTestId('support-elevation-expired-blocker')).toBeInTheDocument();
    expect(screen.getByTestId('support-elevation-live')).toHaveTextContent(/expired/i);
  });

  it('treats a null expiry as expired, never as non-expiring', () => {
    render(<SupportElevationBanner targetName="Jane" expiresAt={null} onExit={vi.fn()} />);
    expect(screen.getByTestId('support-elevation-banner')).toHaveAttribute('data-state', 'expired');
    expect(screen.getByTestId('support-elevation-expired-blocker')).toBeInTheDocument();
  });

  it('expires immediately when NestJS answers AUTH.SUPPORT_ELEVATION.EXPIRED, despite local time left', () => {
    render(
      <SupportElevationBanner
        targetName="Jane"
        expiresAt="2026-11-12T11:00:00.000Z"
        onExit={vi.fn()}
      />
    );
    act(() => emitSupportElevationExpired({ correlationId: 'req-9' }));
    expect(screen.getByTestId('support-elevation-banner')).toHaveAttribute('data-state', 'expired');
  });

  it('keeps exit available in the expired state and shows status by text, not colour alone', () => {
    const onExit = vi.fn();
    render(<SupportElevationBanner targetName="Jane" expiresAt={null} onExit={onExit} />);
    expect(screen.getByText(/support access expired/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /exit support access/i }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('pure helpers clamp and format', () => {
    expect(remainingMs(null, T0)).toBe(0);
    expect(remainingMs('not-a-date', T0)).toBe(0);
    expect(remainingMs('2026-11-12T09:00:00.000Z', T0)).toBe(0);
    expect(formatRemaining(65_000)).toBe('01:05');
    expect(formatRemaining(3_661_000)).toBe('1:01:01');
  });

  it('ends idempotently: same Idempotency-Key and intent_id on retry, state cleared only on success', async () => {
    expect(sessionStorage.getItem('impersonation_token')).toBeNull();
    sessionStorage.setItem(SUPPORT_ELEVATION_KEYS.sessionId, 's1');
    backendPost.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({ data: {} });
    await expect(endSupportElevation('s1')).rejects.toThrow('network');
    expect(sessionStorage.getItem(SUPPORT_ELEVATION_KEYS.sessionId)).toBe('s1');
    await endSupportElevation('s1');
    const [first, second] = backendPost.mock.calls;
    expect(first[0]).toBe('/auth/web-session/support-elevation/stop');
    expect(first[1].intent_id).toBe(first[2].headers['Idempotency-Key']);
    expect(second[1].intent_id).toBe(first[1].intent_id);
    expect(sessionStorage.getItem(SUPPORT_ELEVATION_KEYS.sessionId)).toBeNull();
  });
});

describe('ImpersonateUserDialog — FR-011 start', () => {
  beforeEach(() => {
    sessionStorage.clear();
    backendPost.mockReset();
  });

  const props = {
    open: true,
    onClose: vi.fn(),
    targetUserId: 'u-1',
    targetUserName: 'Jane',
    targetTenantName: 'ABC School',
  };

  it('requires a reason before starting', () => {
    render(<ImpersonateUserDialog {...props} />);
    const start = screen.getByRole('button', { name: /start support access/i });
    expect(start).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/reason/i), { target: { value: '   ' } });
    expect(start).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/reason/i), {
      target: { value: 'Ticket 42: fee display' },
    });
    expect(start).toBeEnabled();
  });

  it('sends Idempotency-Key and body intent_id, and stores the server expiry', async () => {
    backendPost.mockResolvedValue({
      data: {
        elevated: true,
        reason: 'Ticket 42',
        session: {
          id: 's1',
          admin_id: 'a1',
          target_user_id: 'u-1',
          started_at: '2026-11-12T10:00:00Z',
          expires_at: '2026-11-12T10:30:00Z',
        },
      },
    });
    const onImpersonate = vi.fn();
    render(<ImpersonateUserDialog {...props} onImpersonate={onImpersonate} />);
    fireEvent.change(screen.getByLabelText(/reason/i), { target: { value: 'Ticket 42' } });
    fireEvent.click(screen.getByRole('button', { name: /start support access/i }));
    await waitFor(() => expect(onImpersonate).toHaveBeenCalled());
    const [path, body, config] = backendPost.mock.calls[0];
    expect(path).toBe('/auth/web-session/support-elevation/start');
    expect(body).toEqual({
      targetUserId: 'u-1',
      reason: 'Ticket 42',
      intent_id: expect.any(String),
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(sessionStorage.getItem(SUPPORT_ELEVATION_KEYS.expiresAt)).toBe('2026-11-12T10:30:00Z');
  });

  it('refuses an elevation the server returned without an expiry', async () => {
    backendPost.mockResolvedValue({
      data: {
        elevated: true,
        reason: 'Ticket 42',
        session: { id: 's1', target_user_id: 'u-1', started_at: 'x', expires_at: null },
      },
    });
    render(<ImpersonateUserDialog {...props} />);
    fireEvent.change(screen.getByLabelText(/reason/i), { target: { value: 'Ticket 42' } });
    fireEvent.click(screen.getByRole('button', { name: /start support access/i }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(sessionStorage.getItem('impersonation_token')).toBeNull();
  });

  it.each(['RELEASE_AUTHORITY_UNAVAILABLE', 'RELEASE.OPERATION.DISABLED'])(
    'renders a non-disclosing unavailable state for %s',
    async (code) => {
      backendPost.mockRejectedValue({ response: { status: 503, data: { error: { code } } } });
      render(<ImpersonateUserDialog {...props} />);
      fireEvent.change(screen.getByLabelText(/reason/i), { target: { value: 'Ticket 42' } });
      fireEvent.click(screen.getByRole('button', { name: /start support access/i }));
      expect(await screen.findByTestId('impersonation-unavailable')).toHaveTextContent(
        'This action is not available right now.'
      );
      expect(screen.queryByText('Jane')).toBeNull();
      expect(screen.queryByDisplayValue('ABC School')).toBeNull();
    }
  );
});
