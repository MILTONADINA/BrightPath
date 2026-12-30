import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/components/platform/PlatformPaymentSettings', () => ({
  PlatformPaymentSettings: () => <section aria-label="Platform payment settings">Payment settings</section>,
}));

import PlatformPaymentSettingsPage from '@/pages/platform/PlatformPaymentSettings';

describe('PlatformPaymentSettingsPage', () => {
  it('renders the platform payment settings panel as the only content of a centred container', () => {
    const { container } = render(<PlatformPaymentSettingsPage />);
    const panel = screen.getByRole('region', { name: 'Platform payment settings' });
    const wrapper = container.firstElementChild;
    expect(wrapper?.children).toHaveLength(1);
    expect(wrapper?.firstElementChild).toBe(panel);
    expect(wrapper).toHaveClass('MuiBox-root');
  });
});
