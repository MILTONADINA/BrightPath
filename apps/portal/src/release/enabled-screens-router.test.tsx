import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { matchRoutes, type RouteObject } from 'react-router-dom';
import { AppRoutes } from '@/routes';

const capture = vi.hoisted(() => ({ routes: [] as RouteObject[] }));
vi.mock('react-router-dom', async (original) => ({
  ...await original<typeof import('react-router-dom')>(),
  useRoutes: (routes: RouteObject[]) => { capture.routes = routes; return null; },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/components/navigation/CommandMenu', () => ({ CommandMenu: () => null }));
vi.mock('@/routes/teacher.routes', async (original) => ({
  ...await original<typeof import('@/routes/teacher.routes')>(),
  teacherRoutes: [
    { path: '/teacher/home', element: <div /> },
    { path: '/future-screen', element: <div /> },
    { path: '/students', children: [{ path: 'future-screen', element: <div /> }] },
  ],
}));

describe('INV-SEC-300 actual router composition', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('does not mount new screens from any module in a release build', () => {
    vi.stubEnv('MODE', 'production');
    render(<AppRoutes />);
    for (const path of ['/future-screen', '/students/future-screen', '/nurse/dashboard', '/parent/home']) {
      expect(matchRoutes(capture.routes, path)?.slice(-1)[0]?.route.path, path).toBe('*');
    }
    expect(matchRoutes(capture.routes, '/teacher/home')?.slice(-1)[0]?.route.path).not.toBe('*');
    expect(matchRoutes(capture.routes, '/auth')?.slice(-1)[0]?.route.path).toBe('/auth');
    expect(matchRoutes(capture.routes, '/identity/accept')?.slice(-1)[0]?.route.path).toBe('/identity/accept');
  });
});
