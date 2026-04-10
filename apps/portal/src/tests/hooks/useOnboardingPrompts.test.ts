import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({
      data: {
        skipped_steps: [],
        completed_steps: ['org-basics', 'staff'],
        current_step: null,
      },
    }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 't1' },
  }),
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
}));

// MUI icon mocks
vi.mock('@mui/icons-material/ArrowForward', () => ({ default: () => null }));
vi.mock('@mui/icons-material/Error', () => ({ default: () => null }));
vi.mock('@mui/icons-material/Settings', () => ({ default: () => null }));

// UI component mocks
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  DialogContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  DialogDescription: ({ children }: { children: React.ReactNode }) => React.createElement('p', null, children),
  DialogFooter: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  DialogHeader: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  DialogTitle: ({ children }: { children: React.ReactNode }) => React.createElement('h2', null, children),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) =>
    React.createElement('button', { onClick }, children),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  AlertDescription: ({ children }: { children: React.ReactNode }) => React.createElement('span', null, children),
}));

import { useOnboardingPrompts } from '@/hooks/useOnboardingPrompts';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useOnboardingPrompts', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useOnboardingPrompts(), { wrapper });
    expect(result.current).toHaveProperty('checkAndPrompt');
    expect(result.current).toHaveProperty('PromptDialog');
    expect(result.current).toHaveProperty('skippedSteps');
  });

  it('skippedSteps is an array', () => {
    const { result } = renderHook(() => useOnboardingPrompts(), { wrapper });
    expect(Array.isArray(result.current.skippedSteps)).toBe(true);
  });

  it('checkAndPrompt is a function', () => {
    const { result } = renderHook(() => useOnboardingPrompts(), { wrapper });
    expect(typeof result.current.checkAndPrompt).toBe('function');
  });

  it('PromptDialog is a function', () => {
    const { result } = renderHook(() => useOnboardingPrompts(), { wrapper });
    expect(typeof result.current.PromptDialog).toBe('function');
  });

  it('checkAndPrompt returns true when step is not skipped', () => {
    const { result } = renderHook(() => useOnboardingPrompts(), { wrapper });
    // With empty skippedSteps, checkAndPrompt should return true
    const response = result.current.checkAndPrompt('integrations');
    expect(response).toBe(true);
  });

  it('checkAndPrompt calls onComplete when step not skipped', () => {
    const { result } = renderHook(() => useOnboardingPrompts(), { wrapper });
    const onComplete = vi.fn();
    result.current.checkAndPrompt('templates', onComplete);
    expect(onComplete).toHaveBeenCalled();
  });
});
