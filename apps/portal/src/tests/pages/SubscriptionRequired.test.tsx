import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  capabilityRouteOwnsPath,
  ROLE_CAPABILITIES,
} from '@/hooks/useCapabilities/capability-route-policy';

const state = vi.hoisted(() => ({ role: 'school_admin' }));

// Real per-role capability data; only the auth/react-query plumbing is replaced.
vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({
    canAccessRoute: (route: string) =>
      (ROLE_CAPABILITIES[state.role]?.routes ?? []).some((root) =>
        capabilityRouteOwnsPath(root, route),
      ),
  }),
}));

import SubscriptionRequired from '@/pages/SubscriptionRequired';

describe('SubscriptionRequired', () => {
  it('shows the billing action to a role whose capabilities include a billing route', () => {
    state.role = 'school_admin';
    render(<SubscriptionRequired />);
    const link = screen.getByRole('link', { name: 'Open billing' });
    expect(link.getAttribute('href')).toBe('/finance/subscription-billing');
  });

  it('shows the billing action for an owner via /owner/billing', () => {
    state.role = 'owner';
    render(<SubscriptionRequired />);
    expect(screen.getByRole('link', { name: 'Open billing' })).toBeTruthy();
  });

  it('hides the billing action from a role without billing access and tells it to contact the administrator', () => {
    state.role = 'teacher';
    render(<SubscriptionRequired />);
    expect(screen.queryByRole('link', { name: 'Open billing' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open billing' })).toBeNull();
    expect(screen.getByText(/contact your school administrator/i)).toBeTruthy();
  });
});
