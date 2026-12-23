import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  navigate: vi.fn(),
  isMobile: false,
  colorMode: null as { isDark: boolean; toggleColorMode: () => void } | null,
  fetchUnreadCount: vi.fn(),
}));

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => h.navigate };
});
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));
vi.mock('@/hooks/useMobile', () => ({ useIsMobile: () => h.isMobile }));
vi.mock('@/contexts/ColorModeContext', () => ({ useColorModeSafe: () => h.colorMode }));
vi.mock('@/lib/api/notifications', () => ({ fetchUnreadCount: () => h.fetchUnreadCount() }));
vi.mock('@/components/NotificationsPanel', () => ({ NotificationsPanel: () => <div data-testid="notifications-panel" /> }));
vi.mock('@/components/mobile/BottomNav', () => ({ BottomNav: () => null }));
vi.mock('@/components/accessibility/SkipToContent', () => ({ SkipToContent: () => null }));
vi.mock('@/components/localization/LanguageSelector', () => ({ LanguageSelector: () => null }));
vi.mock('@/components/accessibility/AccessibilityMenu', () => ({ AccessibilityMenu: () => null }));
vi.mock('@/components/pwa/OfflineIndicator', () => ({ OfflineIndicator: () => null }));
vi.mock('@/components/pwa/PWAInstallPrompt', () => ({ PWAInstallPrompt: () => null }));
vi.mock('@/components/FloatingMenu', () => ({ FloatingMenu: () => <div data-testid="floating-menu" /> }));
vi.mock('@/components/IconSidebar', () => ({
  IconSidebar: ({ isExpanded }: { isExpanded: boolean }) => <div data-testid="icon-sidebar" data-expanded={String(isExpanded)} />,
}));

import { DashboardLayout } from '@/components/DashboardLayout';

const wrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <DashboardLayout><p>Page body</p></DashboardLayout>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe('DashboardLayout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.isMobile = false;
    h.colorMode = null;
    h.fetchUnreadCount.mockResolvedValue(0);
  });

  it('renders the page inside the main landmark with a settings link and plain Notifications button when nothing is unread', async () => {
    wrap();
    expect(screen.getByRole('main')).toHaveTextContent('Page body');
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings');
    await waitFor(() => expect(h.fetchUnreadCount).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument();
  });

  it('announces the unread count and caps the badge at 9+', async () => {
    h.fetchUnreadCount.mockResolvedValue(12);
    wrap();
    const btn = await screen.findByRole('button', { name: 'Notifications (12 unread)' });
    expect(btn).toHaveTextContent('9+');
  });

  it('on desktop shows the icon sidebar and toggles it with the sidebar button', () => {
    wrap();
    expect(screen.getByTestId('icon-sidebar')).toHaveAttribute('data-expanded', 'false');
    expect(screen.queryByTestId('floating-menu')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
    expect(screen.getByTestId('icon-sidebar')).toHaveAttribute('data-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toBeInTheDocument();
  });

  it('on mobile replaces the sidebar with the floating menu', () => {
    h.isMobile = true;
    wrap();
    expect(screen.getByTestId('floating-menu')).toBeInTheDocument();
    expect(screen.queryByTestId('icon-sidebar')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Expand sidebar' })).toBeNull();
  });

  it('the logo goes to the dashboard', () => {
    wrap();
    fireEvent.click(screen.getByRole('button', { name: 'Go to dashboard' }));
    expect(h.navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('offers a colour-mode toggle only when a colour-mode provider exists', () => {
    const { unmount } = wrap();
    expect(screen.queryByRole('button', { name: /Switch to (dark|light) mode/ })).toBeNull();
    unmount();
    const toggleColorMode = vi.fn();
    h.colorMode = { isDark: true, toggleColorMode };
    wrap();
    fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(toggleColorMode).toHaveBeenCalledTimes(1);
  });

  it('opens the notifications sheet from the Notifications button', async () => {
    wrap();
    expect(screen.queryByTestId('notifications-panel')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(await screen.findByTestId('notifications-panel')).toBeInTheDocument();
  });
});
