/**
 * INV-AUTHZ-034 — a guard can render its state inside the application shell.
 * RoleBasedLayout keeps rendering the matched route's Outlet by default and
 * renders `children` in the same slot when a guard passes them.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('@/components/layout/AppSidebar', () => ({ AppSidebar: () => <nav data-testid="sidebar" /> }));
vi.mock('@/components/layout/AppHeader', () => ({ AppHeader: () => <header data-testid="header" /> }));
vi.mock('@/components/pwa/PWAInstallPrompt', () => ({ PWAInstallPrompt: () => null }));
vi.mock('@/components/mobile/BottomNav', () => ({ BottomNav: () => null }));
vi.mock('@/components/accessibility/SkipToContent', () => ({ SkipToContent: () => null }));
vi.mock('@/components/common/HelpReportFAB', () => ({ HelpReportFAB: () => null }));

import { RoleBasedLayout } from '@/components/layout/RoleBasedLayout';

describe('RoleBasedLayout content slot', () => {
  it('renders the matched route in the slot when no children are passed', () => {
    render(
      <MemoryRouter initialEntries={['/page']}>
        <Routes>
          <Route element={<RoleBasedLayout />}>
            <Route path="/page" element={<div data-testid="route-content" />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByTestId('route-content')).toBeInTheDocument();
    expect(screen.getByRole('main')).toContainElement(screen.getByTestId('route-content'));
    expect(screen.getByTestId('sidebar')).toBeInTheDocument();
    expect(screen.getByTestId('header')).toBeInTheDocument();
  });

  it('renders the children, and not the matched route, when a guard passes them', () => {
    render(
      <MemoryRouter initialEntries={['/page']}>
        <Routes>
          <Route
            element={
              <RoleBasedLayout>
                <div data-testid="guard-state" />
              </RoleBasedLayout>
            }
          >
            <Route path="/page" element={<div data-testid="route-content" />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('main')).toContainElement(screen.getByTestId('guard-state'));
    expect(screen.queryByTestId('route-content')).toBeNull();
    expect(screen.getByTestId('sidebar')).toBeInTheDocument();
    expect(screen.getByTestId('header')).toBeInTheDocument();
  });
});
