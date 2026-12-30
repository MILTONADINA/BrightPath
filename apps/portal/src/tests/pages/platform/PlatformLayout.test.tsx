import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const state = vi.hoisted(() => ({
  user: { id: 'u-admin' } as { id: string } | null,
  checkPlatformAdminRole: vi.fn<(userId: string) => Promise<boolean>>(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock('@/lib/api/platform', () => ({ checkPlatformAdminRole: state.checkPlatformAdminRole }));

import PlatformLayout from '@/pages/platform/PlatformLayout';

const renderAt = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/platform/tenants']}>
        <Routes>
          <Route path="/" element={<p>Home page</p>} />
          <Route path="/platform" element={<PlatformLayout />}>
            <Route path="tenants" element={<p>Platform tenants child</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  state.user = { id: 'u-admin' };
  state.checkPlatformAdminRole.mockReset();
});

describe('PlatformLayout', () => {
  it('shows a progress indicator and neither the console nor a redirect while the role check runs', () => {
    state.checkPlatformAdminRole.mockReturnValue(new Promise(() => undefined));
    renderAt();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('Platform tenants child')).toBeNull();
    expect(screen.queryByText('Home page')).toBeNull();
  });

  it('checks the platform-admin role for exactly the signed-in user', async () => {
    state.checkPlatformAdminRole.mockResolvedValue(true);
    renderAt();
    await screen.findByText('Platform tenants child');
    expect(state.checkPlatformAdminRole).toHaveBeenCalledTimes(1);
    expect(state.checkPlatformAdminRole).toHaveBeenCalledWith('u-admin');
  });

  it('renders the nested platform route for a platform admin', async () => {
    state.checkPlatformAdminRole.mockResolvedValue(true);
    renderAt();
    expect(await screen.findByText('Platform tenants child')).toBeInTheDocument();
    expect(screen.queryByText('Home page')).toBeNull();
  });

  it('redirects a signed-in non-admin to home without rendering the console', async () => {
    state.checkPlatformAdminRole.mockResolvedValue(false);
    renderAt();
    expect(await screen.findByText('Home page')).toBeInTheDocument();
    expect(screen.queryByText('Platform tenants child')).toBeNull();
  });

  it('fails closed to home when the role check rejects', async () => {
    state.checkPlatformAdminRole.mockRejectedValue(new Error('check-admin 503'));
    renderAt();
    expect(await screen.findByText('Home page')).toBeInTheDocument();
    expect(screen.queryByText('Platform tenants child')).toBeNull();
  });

  it('redirects a signed-out visitor to home without calling the role check', () => {
    state.user = null;
    renderAt();
    expect(screen.getByText('Home page')).toBeInTheDocument();
    expect(screen.queryByText('Platform tenants child')).toBeNull();
    expect(state.checkPlatformAdminRole).not.toHaveBeenCalled();
  });
});
