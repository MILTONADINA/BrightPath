/** The platform feature-flag screen has headings in order: one h1, then h2 sections. */
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { axe } from 'jest-axe';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/featureFlags', () => ({
  featureFlags: {
    getAll: vi.fn().mockResolvedValue([{ key: 'offline_packs', value: false, description: 'Offline packs' }]),
    toggle: vi.fn(),
  },
}));

import FeatureFlagsManager from '@/pages/platform/FeatureFlagsManager';

afterEach(cleanup);

describe('FeatureFlagsManager heading order', () => {
  it('has one level 1 heading and level 2 section headings, with none skipped', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(<QueryClientProvider client={client}><FeatureFlagsManager /></QueryClientProvider>);
    await screen.findByText('offline_packs');

    const levels = screen.getAllByRole('heading').map((heading) => Number(heading.tagName.slice(1)));
    expect(levels).toEqual([1, 2, 2]);
    expect(screen.getByRole('heading', { level: 2, name: 'All Feature Flags' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'About Feature Flags' })).toBeTruthy();
    const result = await axe(container);
    expect(result.violations.filter((violation: { id: string }) => violation.id === 'heading-order')).toEqual([]);
  });
});
