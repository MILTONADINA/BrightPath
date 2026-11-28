/**
 * INV-SEC-075: /auth/mfa is where every MFA_REQUIRED answer lands (a full
 * reload). A returning admin with an active factor must get the code prompt
 * there, and a first-time admin the cookie-session enrolment; neither may
 * reach the native /auth/mfa/* bearer ceremony.
 */
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MfaCeremonyPage from './MfaCeremonyPage';
import { __resetWebSessionForTests } from '@/lib/api/auth/web-session';
import { WEB_SESSION_BASE } from '@/lib/api/auth/web-session-helpers';
import { MFA_MESSAGES } from '@/components/auth-ceremonies/mfa/mfa-messages';
import { SIGN_IN_MFA_COPY } from '@/components/auth-ceremonies/mfa/SignInMfaStep.helpers';

const REF = '0b8f6a52-3c1e-4c5a-9d55-8f0f2b1c7a10';
let paths: string[];

function stubFactors(factors: unknown[]) {
  paths = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const path = url.slice(WEB_SESSION_BASE.length);
      paths.push(path);
      const data = path === '/auth/web-session/mfa/factors' ? factors : null;
      return new Response(JSON.stringify({ success: true, data }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }),
  );
}

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/auth/mfa']}>
      <MfaCeremonyPage />
    </MemoryRouter>,
  );

describe('INV-SEC-075 /auth/mfa', () => {
  beforeEach(() => __resetWebSessionForTests());

  it('asks a returning admin for a code from the active authenticator', async () => {
    stubFactors([{ factor_ref: REF }]);
    renderPage();
    expect(await screen.findByLabelText(new RegExp(MFA_MESSAGES.codeLabel, 'i'))).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add authenticator/i })).toBeNull();
    expect(paths).toContain('/auth/web-session/mfa/factors');
    expect(paths.some((p) => p.startsWith('/auth/mfa/'))).toBe(false);
  });

  it('enrols a first-time admin through the cookie-session panel', async () => {
    stubFactors([]);
    renderPage();
    expect(await screen.findByText(SIGN_IN_MFA_COPY.noFactor)).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /add authenticator/i })).toBeInTheDocument();
    expect(paths.some((p) => p.startsWith('/auth/mfa/'))).toBe(false);
  });
});
