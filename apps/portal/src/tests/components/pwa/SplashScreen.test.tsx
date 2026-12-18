import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const sp = vi.hoisted(() => ({
  profile: { id: 'u1', tenant_id: 't1', school_id: undefined as string | undefined },
  get: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: sp.profile }) }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: sp.get } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import { SplashScreen } from '@/components/pwa/SplashScreen';

const wrap = (ui: ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>,
);

beforeEach(() => {
  sp.profile = { id: 'u1', tenant_id: 't1', school_id: undefined };
  sp.get.mockReset();
});
afterEach(() => vi.useRealTimers());

describe('SplashScreen', () => {
  it('without a school shows BrightPath branding with no logo and requests nothing', () => {
    wrap(<SplashScreen />);
    expect(screen.getByRole('heading', { level: 1, name: 'BrightPath' })).toBeInTheDocument();
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
    expect(sp.get).not.toHaveBeenCalled();
  });

  it("fetches the signed-in user's school and shows its name and logo", async () => {
    sp.profile = { id: 'u1', tenant_id: 't1', school_id: 'school-9' };
    sp.get.mockResolvedValue({ data: { name: 'Hillside Academy', logo_url: 'https://cdn.example/logo.png' } });
    wrap(<SplashScreen />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Hillside Academy' })).toBeInTheDocument();
    expect(sp.get).toHaveBeenCalledWith('/organization/schools/school-9/basic');
    expect(screen.getByRole('img', { name: 'Hillside Academy' })).toHaveAttribute('src', 'https://cdn.example/logo.png');
  });

  it('disappears after two seconds', () => {
    vi.useFakeTimers();
    const { container } = wrap(<SplashScreen />);
    act(() => { vi.advanceTimersByTime(1999); });
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1); });
    expect(container).toBeEmptyDOMElement();
  });
});
