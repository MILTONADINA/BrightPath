import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, matchRoutes, type RouteObject } from 'react-router-dom';
import { AppRoutes } from '@/routes';

/**
 * Feature 13, "Portal answer for a path the release build does not serve":
 * the composed router of a production build, one table row per class of path,
 * signed out and signed in.
 */
const capture = vi.hoisted(() => ({ routes: [] as RouteObject[] }));
const session = vi.hoisted(() => ({ user: null as { id: string } | null, isLoading: false }));

vi.mock('react-router-dom', async (original) => ({
  ...await original<typeof import('react-router-dom')>(),
  useRoutes: (routes: RouteObject[]) => { capture.routes = routes; return null; },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ ...session, profile: null, hasRole: () => false }),
}));
vi.mock('@/components/navigation/CommandMenu', () => ({ CommandMenu: () => null }));

/** What the visitor of `path` gets: the matched route's element in a real router. */
async function visit(path: string) {
  const { Routes, Route, useLocation } = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  const leaf = matchRoutes(capture.routes, path)?.slice(-1)[0]?.route;
  function SignIn(): ReactNode {
    return <div data-testid="sign-in">{useLocation().pathname}</div>;
  }
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/auth" element={<SignIn />} />
        <Route path="*" element={leaf?.element} />
      </Routes>
    </MemoryRouter>,
  );
}

const notFound = () => screen.queryByText('Page not found');
const signIn = () => screen.queryByTestId('sign-in');

type Answer = 'not-found' | 'sign-in';
const ROWS: ReadonlyArray<[string, string, Answer, Answer]> = [
  ['absent screen', '/parent/home', 'not-found', 'not-found'],
  ['absent screen', '/student/home', 'not-found', 'not-found'],
  ['absent screen with a parameter', '/student/assignments/a-1', 'not-found', 'not-found'],
  ['unknown path', '/this-route-does-not-exist', 'not-found', 'not-found'],
  ['unknown path under onboarding', '/onboarding/not-a-step', 'not-found', 'not-found'],
  ['closed public screen', '/privacy', 'not-found', 'not-found'],
  // /staff opened with D17-HIRE; its payroll child stays closed.
  ['closed session screen', '/staff/payroll', 'sign-in', 'not-found'],
  ['closed session screen', '/communication', 'sign-in', 'not-found'],
  ['closed session screen', '/notifications', 'sign-in', 'not-found'],
  ['closed session screen outside the root guard', '/onboarding/welcome', 'sign-in', 'not-found'],
  ['closed sign-up alias', '/signup', 'sign-in', 'sign-in'],
  ['closed sign-up alias', '/school-admin/signup', 'sign-in', 'sign-in'],
  ['closed sign-up alias', '/resume-signup', 'sign-in', 'sign-in'],
];

describe('closed screen order in a production build', () => {
  beforeEach(() => {
    session.user = null;
    session.isLoading = false;
    vi.stubEnv('MODE', 'production');
    render(<AppRoutes />);
  });
  afterEach(() => vi.unstubAllEnvs());

  describe.each(ROWS)('%s %s', (_kind, path, signedOut, signedIn) => {
    it(`answers a signed-out visitor with ${signedOut}`, async () => {
      await visit(path);
      expect(signIn() !== null).toBe(signedOut === 'sign-in');
      expect(notFound() !== null).toBe(signedOut === 'not-found');
    });

    it(`answers a signed-in person with ${signedIn}`, async () => {
      session.user = { id: 'u-1' };
      await visit(path);
      expect(signIn() !== null).toBe(signedIn === 'sign-in');
      expect(notFound() !== null).toBe(signedIn === 'not-found');
    });
  });

  it('shows neither answer for a closed session screen while the session is being read', async () => {
    session.isLoading = true;
    await visit('/staff/payroll');
    expect(signIn()).toBeNull();
    expect(notFound()).toBeNull();
  });

  it('does not wait for the session before answering an absent screen', async () => {
    session.isLoading = true;
    await visit('/parent/home');
    expect(notFound()).not.toBeNull();
  });
});
