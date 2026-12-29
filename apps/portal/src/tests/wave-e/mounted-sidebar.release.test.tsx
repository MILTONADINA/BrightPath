/**
 * The mounted sidebar (components/layout/AppSidebar.tsx) offers a teacher-only
 * account no entry whose route would open "Not available" in a release build.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NAV_OPERATION_BINDINGS, TEACHER_NAV_DECLARATIONS } from '@/components/navigation/capability-projection/navOperationBindings';

const h = vi.hoisted(() => ({ mode: 'production' }));

vi.mock('@/routes/release-profile-routes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/routes/release-profile-routes')>()),
  currentBuildMode: () => h.mode,
}));
const auth = vi.hoisted(() => ({ roles: [{ role: 'teacher' }], profile: { id: 'u1' } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
const capabilities = vi.hoisted(() => ({ canAccessRoute: () => true, getHomeRoute: () => '/dashboard' }));
vi.mock('@/hooks/useCapabilities', () => ({ useCapabilities: () => capabilities }));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ subscription: null }) }));
vi.mock('@/hooks/useMobile', () => ({ useIsMobile: () => false }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', async () => {
  const { NAV_OPERATION_BINDINGS: bindings } = await import('@/components/navigation/capability-projection/navOperationBindings');
  const projection = { status: 'ready', admitted: new Set(Object.values(bindings)), fetchedAtMs: Date.now() };
  return { useCapabilityProjection: () => projection };
});

import { AppSidebar } from '@/components/layout/AppSidebar';

afterEach(() => { cleanup(); h.mode = 'production'; });

const offered = () => {
  render(<MemoryRouter><AppSidebar /></MemoryRouter>);
  return screen.queryAllByRole('button').concat(screen.queryAllByRole('link'))
    .map((element) => element.getAttribute('href'))
    .filter((href): href is string => href !== null);
};
const withheld = (href: string) => href in TEACHER_NAV_DECLARATIONS;

describe('mounted sidebar for a teacher-only account', () => {
  it('offers only the teacher entry whose openers the release enables', () => {
    expect(Object.keys(NAV_OPERATION_BINDINGS).length).toBeGreaterThan(0);
    // Dev added the grades manager menu entry (J051, FR-021). The marking screen stays out here: this
    // holder has the bound ids only, not the commit capability its class list read needs (FR-010.c).
    expect(offered().filter(withheld)).toEqual(['/grades/class-entry', '/grades/manager']);
  });

  it('offers teacher entries in a non-release build', () => {
    h.mode = 'test';
    expect(offered().filter(withheld).length).toBeGreaterThan(0);
  });
});
