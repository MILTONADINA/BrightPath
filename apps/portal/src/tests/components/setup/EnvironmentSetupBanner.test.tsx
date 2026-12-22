import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const env = vi.hoisted(() => ({
  validateEnv: vi.fn(),
  checkBackendHealth: vi.fn(),
  openSafeUrl: vi.fn(),
  store: new Map<string, string>(),
}));

vi.mock('@/lib/env', () => ({ validateEnv: env.validateEnv }));
vi.mock('@/lib/api/backend-api-client', () => ({ checkBackendHealth: env.checkBackendHealth }));
vi.mock('@/lib/safe-url', () => ({ openSafeUrl: env.openSafeUrl }));
vi.mock('@/lib/auth/durable-auth-storage', () => ({
  browserStore: {
    getItem: (key: string) => env.store.get(key) ?? null,
    setItem: (key: string, value: string) => { env.store.set(key, value); },
  },
}));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import { EnvironmentSetupBanner } from '@/components/setup/EnvironmentSetupBanner';

const TITLE = 'Development Mode - Backend Not Connected';

beforeEach(() => {
  env.validateEnv.mockReset().mockReturnValue({ valid: false });
  env.checkBackendHealth.mockReset().mockResolvedValue(false);
  env.openSafeUrl.mockReset();
  env.store.clear();
});

describe('EnvironmentSetupBanner (dev mode)', () => {
  it('renders nothing and skips the health probe when the env validates', () => {
    env.validateEnv.mockReturnValue({ valid: true });
    const { container } = render(<EnvironmentSetupBanner />);
    expect(env.validateEnv).toHaveBeenCalledWith(false);
    expect(env.checkBackendHealth).not.toHaveBeenCalled();
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing when the env is invalid but the backend health probe passes', async () => {
    env.checkBackendHealth.mockResolvedValue(true);
    const { container } = render(<EnvironmentSetupBanner />);
    await waitFor(() => expect(env.checkBackendHealth).toHaveBeenCalledTimes(1));
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the not-connected banner when the backend probe fails or throws', async () => {
    env.checkBackendHealth.mockRejectedValue(new Error('network'));
    render(<EnvironmentSetupBanner />);
    expect(await screen.findByText(TITLE)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Get Supabase Credentials/ }));
    expect(env.openSafeUrl).toHaveBeenCalledWith('https://supabase.com/dashboard');
  });

  it('hides on Dismiss and remembers the dismissal so the next mount never probes', async () => {
    const { unmount } = render(<EnvironmentSetupBanner />);
    fireEvent.click(await screen.findByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText(TITLE)).toBeNull();
    expect(env.store.get('environmentSetupDismissed')).toBe('true');
    unmount();

    env.checkBackendHealth.mockClear();
    const { container } = render(<EnvironmentSetupBanner />);
    expect(container).toBeEmptyDOMElement();
    expect(env.checkBackendHealth).not.toHaveBeenCalled();
  });
});
