// INV-VERIFY-024-TOPOLOGY: Verifies the legacy invitation surfaces keep no import wiring to the legacy invitation client or setup hooks module.
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'fs';
import path from 'path';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

/**
 * FR-019 (accept) and FR-020 (issue), with O-21-2 / DC-3: the legacy portal
 * invitation surfaces no longer call the plaintext-token endpoints. The legacy
 * accept page forwards to /identity/accept with the link unchanged; the staff
 * screens issue and revoke only through the identity client.
 */

const legacyHooks = vi.hoisted(() => ({
  useInvitation: vi.fn(),
  useAcceptInvitation: vi.fn(),
}));
vi.mock('@/hooks/useSetup', () => legacyHooks);

import AcceptInvitation, { IDENTITY_ACCEPT_PATH } from '@/pages/AcceptInvitation';

function IdentityAcceptProbe() {
  const { pathname, search, hash } = useLocation();
  return <div data-testid="identity-accept">{`${pathname}${search}${hash}`}</div>;
}

const TOKEN = 'b'.repeat(64);

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/accept" element={<AcceptInvitation />} />
        <Route path="/accept-invitation" element={<AcceptInvitation />} />
        <Route path="/accept-invitation/:token" element={<AcceptInvitation />} />
        <Route path={IDENTITY_ACCEPT_PATH} element={<IdentityAcceptProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('FR-019: legacy accept page forwards to the identity acceptance', () => {
  it('forwards the emitted link form /accept#t= to /identity/accept in the fragment', () => {
    renderAt(`/accept#t=${TOKEN}`);
    expect(screen.getByTestId('identity-accept')).toHaveTextContent(
      `/identity/accept#t=${TOKEN}`,
    );
  });

  it('forwards the legacy /accept-invitation/:token path form in the fragment', () => {
    renderAt(`/accept-invitation/${TOKEN}`);
    expect(screen.getByTestId('identity-accept')).toHaveTextContent(`/identity/accept#t=${TOKEN}`);
  });

  it('moves a legacy ?token= query into the fragment', () => {
    renderAt(`/accept-invitation?token=${TOKEN}`);
    expect(screen.getByTestId('identity-accept')).toHaveTextContent(
      `/identity/accept#t=${TOKEN}`,
    );
    expect(legacyHooks.useInvitation).not.toHaveBeenCalled();
    expect(legacyHooks.useAcceptInvitation).not.toHaveBeenCalled();
  });

  it('a link without a token still lands on the identity page (its generic refusal)', () => {
    renderAt('/accept-invitation');
    expect(screen.getByTestId('identity-accept')).toHaveTextContent('/identity/accept');
  });
});

describe('FR-019 / FR-020 static: no legacy invitation client on these surfaces', () => {
  const src = path.resolve(__dirname, '../../..');
  const files = [
    'pages/AcceptInvitation.tsx',
    'pages/AcceptInvitationError.tsx',
    'pages/acceptInvitationViews.tsx',
    'components/staff/PendingInvitationsTab.tsx',
    'components/staff/AddStaffDialog.tsx',
  ];

  it.each(files)('%s', (file) => {
    const text = readFileSync(path.join(src, file), 'utf8');
    expect(text).not.toMatch(/@\/lib\/api\/invitations/);
    // The legacy setup hooks module is not imported at all, under any hook name.
    expect(text).not.toMatch(/import[^;]*['"]@\/hooks\/useSetup['"]/);
    expect(text).not.toMatch(/useAcceptInvitation|useInvitation\b|signUpInvitedUser/);
    expect(text).not.toMatch(/onboarding\/invitation/);
    expect(text).not.toMatch(/className\s*=/);
    expect(text.split('\n').length).toBeLessThanOrEqual(300);
  });
});
