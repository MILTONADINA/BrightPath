import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/pages/platform/FeatureFlagsManager', () => ({
  default: () => <section aria-label="Feature flags manager">Feature flags manager</section>,
}));

import PlatformFeatureFlags from '@/pages/platform/PlatformFeatureFlags';

describe('PlatformFeatureFlags', () => {
  it('delegates the whole page to FeatureFlagsManager and adds nothing else', () => {
    const { container } = render(<PlatformFeatureFlags />);
    const manager = screen.getByRole('region', { name: 'Feature flags manager' });
    expect(container.firstChild).toBe(manager);
  });
});
