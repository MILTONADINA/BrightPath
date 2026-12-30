/**
 * FR-001 / FR-011 (ADR-005): the reset-password page completes a recovery link
 * through the NestJS BFF ceremony client only
 * (`POST /api/v1/auth/web-session/recovery/complete`). It has no provider Auth
 * path and no browser session: the token comes from the URL fragment, the
 * 12-character policy is the ceremony client's, and every refusal keeps the page
 * open with generic copy.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('react-router-dom', () => ({ useNavigate: () => mocks.navigate }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
}));
vi.mock('@/components/ui/input', () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
}));
vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: { children: React.ReactNode }) => <label>{children}</label>,
}));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/auth/PasswordInput', () => ({
  PasswordInput: ({
    value,
    onChange,
    label,
  }: {
    value: string;
    onChange: (value: string) => void;
    label: string;
  }) => (
    <label>
      {label}
      <input aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  ),
}));

import ResetPassword from '@/pages/ResetPassword';
import { CEREMONY_COPY } from '@/lib/web-session/bff-ceremonies-client';

const TOKEN = 'R'.repeat(43);
const STRONG = 'GoodPass1!xy';

type Call = { url: string; init: RequestInit };

function fetchReturning(...responses: Array<{ status: number; body?: unknown }>) {
  const calls: Call[] = [];
  const queue = [...responses];
  const fn = vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const next = queue.length > 1 ? queue.shift()! : queue[0];
    return { status: next.status, json: async () => next.body ?? {} } as Response;
  });
  return { fn, calls };
}

function renderWithToken() {
  window.location.hash = `#token=${TOKEN}`;
  return render(<ResetPassword />);
}

async function submitPassword(password: string) {
  await screen.findByRole('button', { name: 'Reset Password' });
  fireEvent.change(screen.getByLabelText('New Password'), { target: { value: password } });
  fireEvent.change(screen.getByPlaceholderText('Re-enter your password'), {
    target: { value: password },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Reset Password' }));
}

describe('ResetPassword', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.location.hash = '';
    window.history.replaceState(null, '', '/');
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.location.hash = '';
    window.history.replaceState(null, '', '/');
  });

  it('without a link token renders no form and makes no request', async () => {
    const { fn, calls } = fetchReturning({ status: 200 });
    vi.stubGlobal('fetch', fn);
    render(<ResetPassword />);
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/auth'));
    expect(screen.queryByRole('button', { name: 'Reset Password' })).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it('enforces the ceremony password policy locally, before any request', async () => {
    const { fn, calls } = fetchReturning({ status: 200 });
    vi.stubGlobal('fetch', fn);
    renderWithToken();
    await submitPassword('Short-1a!');
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Error',
          description: CEREMONY_COPY.passwordPolicy,
        }),
      ),
    );
    expect(calls).toHaveLength(0);
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it('completes the recovery link through the BFF ceremony and returns to sign-in', async () => {
    const { fn, calls } = fetchReturning({
      status: 200,
      body: { message: CEREMONY_COPY.linkCompleted },
    });
    vi.stubGlobal('fetch', fn);
    renderWithToken();
    await submitPassword(STRONG);

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].url).toBe('/api/v1/auth/web-session/recovery/complete');
    expect(calls[0].init.method).toBe('POST');
    expect(calls[0].init.credentials).toBe('include');
    const body = JSON.parse(String(calls[0].init.body)) as Record<string, unknown>;
    expect(body.token).toBe(TOKEN);
    expect(body.new_password).toBe(STRONG);
    expect(Object.keys(body).sort()).toEqual(['intent_id', 'new_password', 'token']);
    // WebCeremonyLinkCompleteDto.intent_id is @IsUUID('4'): a prefixed id is refused 400 VALIDATION.FIELD_INVALID
    // (staging run 5, run-174436: every portal recovery completion failed this way).
    expect(body.intent_id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Password Saved' }),
    );
    expect(mocks.navigate).toHaveBeenCalledWith('/auth');
  });

  it('keeps the page open with the generic copy when the link is invalid or expired', async () => {
    const { fn } = fetchReturning({
      status: 400,
      body: { error: { code: 'AUTH.CEREMONY.LINK_INVALID', message: 'x' } },
    });
    vi.stubGlobal('fetch', fn);
    renderWithToken();
    await submitPassword(STRONG);

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Error', description: CEREMONY_COPY.linkInvalid }),
      ),
    );
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Reset Password' })).toBeInTheDocument();
  });
});
