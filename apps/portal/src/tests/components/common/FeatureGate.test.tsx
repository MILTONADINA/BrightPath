import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const flag = vi.hoisted(() => ({
  state: { data: undefined as boolean | undefined, isLoading: false },
  args: vi.fn(),
}));
vi.mock('@/hooks/useFeatureFlag', () => ({
  useFeatureFlag: (key: string) => {
    flag.args(key);
    return flag.state;
  },
}));

import FeatureFlagGate from '@/components/common/FeatureGate';

describe('FeatureFlagGate', () => {
  beforeEach(() => {
    flag.state = { data: undefined, isLoading: false };
    flag.args.mockClear();
  });

  it('checks the named flag and renders the children when it is enabled', () => {
    flag.state = { data: true, isLoading: false };
    render(<FeatureFlagGate feature="bulk-sms" fallback={<span>soon</span>}><span>content</span></FeatureFlagGate>);
    expect(flag.args).toHaveBeenCalledWith('bulk-sms');
    expect(screen.getByText('content')).toBeInTheDocument();
    expect(screen.queryByText('soon')).toBeNull();
  });

  it('renders the fallback, not the children, when the flag is disabled', () => {
    flag.state = { data: false, isLoading: false };
    render(<FeatureFlagGate feature="bulk-sms" fallback={<span>soon</span>}><span>content</span></FeatureFlagGate>);
    expect(screen.getByText('soon')).toBeInTheDocument();
    expect(screen.queryByText('content')).toBeNull();
  });

  it('renders nothing while loading unless showLoading asks for a spinner', () => {
    flag.state = { data: undefined, isLoading: true };
    const { container, rerender } = render(<FeatureFlagGate feature="bulk-sms"><span>content</span></FeatureFlagGate>);
    expect(container).toBeEmptyDOMElement();
    rerender(<FeatureFlagGate feature="bulk-sms" showLoading><span>content</span></FeatureFlagGate>);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('content')).toBeNull();
  });
});
