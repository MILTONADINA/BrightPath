import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const st = vi.hoisted(() => ({ setupRenders: 0 }));

// MFASetup owns the BFF ceremony and has its own tests; the page only frames it.
vi.mock('@/components/mfa/MFASetup', () => ({
  MFASetup: () => {
    st.setupRenders += 1;
    return <section aria-label="Two-step sign-in setup">MFA setup ceremony</section>;
  },
}));

import MFASettings from '@/pages/MFASettings';

describe('MFASettings page', () => {
  it('has one level-1 "Security Settings" heading and the two-step sign-in description', () => {
    render(<MFASettings />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Security Settings' })).toBeInTheDocument();
    expect(screen.getByText('Manage two-step sign-in for your account')).toBeInTheDocument();
  });

  it('mounts exactly one MFA setup ceremony without any role-label gate', () => {
    st.setupRenders = 0;
    render(<MFASettings />);
    expect(screen.getAllByRole('region', { name: 'Two-step sign-in setup' })).toHaveLength(1);
    expect(st.setupRenders).toBeGreaterThan(0);
  });
});
