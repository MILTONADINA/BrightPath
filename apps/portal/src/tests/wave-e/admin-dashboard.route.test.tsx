/**
 * The /admin/dashboard route opens the first-school page in a development or
 * test build (Feature 41 FR-015). A release build keeps the released
 * administrator dashboard (FR-010): the new page admits nothing there.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Outlet, useRoutes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ mode: 'test' }));

vi.mock('@/routes/release-profile-routes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/routes/release-profile-routes')>()),
  currentBuildMode: () => h.mode,
}));
vi.mock('@/components/RBACRoute', () => ({ RBACRoute: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/components/layout/RoleBasedLayout', () => ({ RoleBasedLayout: () => <Outlet /> }));
vi.mock('@/pages/AdminDashboard', () => ({ default: () => <p>first-school page</p> }));
vi.mock('@/pages/admin/AdminDashboard', () => ({ default: () => <p>released page</p> }));

import { adminRoutes } from '@/routes/admin.routes';

function Table() {
  return useRoutes(adminRoutes);
}
const open = () => render(<MemoryRouter initialEntries={['/admin/dashboard']}><Table /></MemoryRouter>);

afterEach(() => { cleanup(); h.mode = 'test'; });

describe('/admin/dashboard', () => {
  it.each(['test', 'development'])('opens the first-school page in a %s build', async (mode) => {
    h.mode = mode;
    open();
    expect(await screen.findByText('first-school page')).toBeTruthy();
    expect(screen.queryByText('released page')).toBeNull();
  });

  it('keeps the released dashboard in a release build', async () => {
    h.mode = 'production';
    open();
    expect(await screen.findByText('released page')).toBeTruthy();
    expect(screen.queryByText('first-school page')).toBeNull();
  });
});
