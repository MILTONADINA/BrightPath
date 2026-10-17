import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  fetchAISettings: vi.fn(),
  suggestMessage: vi.fn(),
  generateHomework: vi.fn(),
  translateText: vi.fn(),
}));
const requirePermission = vi.hoisted(() => vi.fn());
const checkQuota = vi.hoisted(() => vi.fn());

vi.mock('@/lib/api/ai', () => ({
  ...api,
  SUPPORTED_LANGUAGES: [],
  MESSAGE_TYPE_PROMPTS: {},
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'user-1', tenant_id: 'tenant-1' } }),
}));
vi.mock('@/hooks/useQuotaCheck', () => ({
  useQuotaCheck: () => ({ checkQuota }),
}));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn() }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { useAIMessageDraft, useAISettings } from '@/hooks/useAI';

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useAI capability contract', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requirePermission.mockResolvedValue(true);
    checkQuota.mockResolvedValue({ allowed: true });
  });

  it('maps the three operation toggles independently and ignores templates as a master switch', async () => {
    api.fetchAISettings.mockResolvedValue({
      templates_enabled: false,
      message_suggestions_enabled: true,
      homework_generation_enabled: false,
      translation_enabled: true,
    });

    const { result } = renderHook(() => useAISettings(), { wrapper });

    await waitFor(() => expect(result.current.capabilities).not.toBeNull());
    expect(result.current.capabilities).toEqual({
      messageSuggestions: true,
      homeworkGeneration: false,
      translation: true,
    });
    expect(result.current.isAIEnabled).toBe(true);
  });

  it('keeps a rejected settings read unknown instead of converting it to disabled', async () => {
    api.fetchAISettings.mockRejectedValue(new Error('offline'));

    const { result } = renderHook(() => useAISettings(), { wrapper });

    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.capabilities).toBeNull();
    expect(result.current.isAIEnabled).toBeNull();
  });

  it('blocks a disabled message operation before permission, quota, or paid API work', async () => {
    api.fetchAISettings.mockResolvedValue({
      templates_enabled: true,
      message_suggestions_enabled: false,
      homework_generation_enabled: true,
      translation_enabled: true,
    });

    const { result } = renderHook(() => useAIMessageDraft(), { wrapper });
    await waitFor(() => expect(result.current.isCapabilityLoading).toBe(false));

    await act(async () => {
      await expect(result.current.suggestMessage({
        context: 'Term closes Friday',
        recipientType: 'parent',
        messageType: 'announcement',
      })).rejects.toThrow('AI message suggestions are disabled');
    });

    expect(requirePermission).not.toHaveBeenCalled();
    expect(checkQuota).not.toHaveBeenCalled();
    expect(api.suggestMessage).not.toHaveBeenCalled();
  });
});
