import axios from 'axios';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(() => ({
    profile: { id: 'user-1', tenant_id: 'tenant-abc' },
  })),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: vi.fn(() => ({ toast: vi.fn() })),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

const { mockFetchTemplates, mockCreateTemplate, mockUpdateTemplate, mockDeleteTemplate } =
  vi.hoisted(() => ({
    mockFetchTemplates: vi.fn().mockResolvedValue([
      { id: 't1', name: 'Termly Report', tenant_id: 'tenant-abc' },
    ]),
    mockCreateTemplate: vi.fn().mockResolvedValue({ id: 't2', name: 'Mid-Year' }),
    mockUpdateTemplate: vi.fn().mockResolvedValue({ id: 't1', name: 'Updated' }),
    mockDeleteTemplate: vi.fn().mockResolvedValue(undefined),
  }));

vi.mock('@/lib/api/reports', () => ({
  fetchReportTemplates: mockFetchTemplates,
  createReportTemplate: mockCreateTemplate,
  updateReportTemplate: mockUpdateTemplate,
  deleteReportTemplate: mockDeleteTemplate,
}));

import { useReportTemplates } from '@/hooks/useReportTemplates';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/useToast';

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useReportTemplates', () => {
  const mockToast = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      profile: { id: 'user-1', tenant_id: 'tenant-abc' },
    } as never);
    vi.mocked(useToast).mockReturnValue({ toast: mockToast } as never);
    // Restore implementations after clearAllMocks
    mockFetchTemplates.mockResolvedValue([
      { id: 't1', name: 'Termly Report', tenant_id: 'tenant-abc' },
    ]);
    mockCreateTemplate.mockResolvedValue({ id: 't2', name: 'Mid-Year' });
    mockUpdateTemplate.mockResolvedValue({ id: 't1', name: 'Updated' });
    mockDeleteTemplate.mockResolvedValue(undefined);
  });

  describe('return shape', () => {
    it('returns all expected fields', async () => {
      const { result } = renderHook(() => useReportTemplates(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {});

      expect(result.current).toHaveProperty('templates');
      expect(result.current).toHaveProperty('isLoading');
      expect(result.current).toHaveProperty('error');
      expect(result.current).toHaveProperty('createTemplate');
      expect(result.current).toHaveProperty('updateTemplate');
      expect(result.current).toHaveProperty('deleteTemplate');
      expect(result.current).toHaveProperty('isCreating');
      expect(result.current).toHaveProperty('isUpdating');
      expect(result.current).toHaveProperty('isDeleting');
    });
  });

  describe('fetching templates', () => {
    it('fetches templates when tenant_id present', async () => {
      const { result } = renderHook(() => useReportTemplates(), {
        wrapper: makeWrapper(),
      });

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.templates).toHaveLength(1);
      expect(result.current.templates[0].name).toBe('Termly Report');
    });

    it('returns empty array when no tenant_id', async () => {
      vi.mocked(useAuth).mockReturnValue({ profile: null } as never);

      const { result } = renderHook(() => useReportTemplates(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {});
      expect(result.current.templates).toEqual([]);
    });

    it('calls fetchReportTemplates with tenant_id', async () => {
      renderHook(() => useReportTemplates(), { wrapper: makeWrapper() });

      await act(async () => {});
      expect(mockFetchTemplates).toHaveBeenCalledWith('tenant-abc');
    });
  });

  describe('createTemplate', () => {
    it('calls createReportTemplate on mutate', async () => {
      const { result } = renderHook(() => useReportTemplates(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {});
      await act(async () => {
        result.current.createTemplate({
          name: 'New Template',
          type: 'academic',
          is_active: true,
        } as never);
      });

      await act(async () => {});
      expect(mockCreateTemplate).toHaveBeenCalled();
    });

    it('reuses the Idempotency-Key for a retry after a network failure and rotates it after success', async () => {
      const { result } = renderHook(() => useReportTemplates(), {
        wrapper: makeWrapper(),
      });
      const draft = { name: 'N', type: 'academic', is_active: true } as never;
      const submit = async () => {
        await act(async () => {
          result.current.createTemplate(draft);
        });
        await act(async () => {});
      };

      mockCreateTemplate.mockRejectedValueOnce(new Error('Network Error'));
      await submit();
      await submit();
      await submit();

      const keys = mockCreateTemplate.mock.calls.map((call) => call[3]);
      expect(keys).toHaveLength(3);
      expect(keys[0]).toBeTruthy();
      expect(keys[1]).toBe(keys[0]);
      expect(keys[2]).not.toBe(keys[1]);
    });

    it('ends the create intent on a definitive 4xx rejection, so a corrected resubmit gets a fresh key', async () => {
      const { result } = renderHook(() => useReportTemplates(), {
        wrapper: makeWrapper(),
      });
      const draft = { name: 'N', type: 'academic', is_active: true } as never;
      const submit = async () => {
        await act(async () => {
          result.current.createTemplate(draft);
        });
        await act(async () => {});
      };
      const rejected = new axios.AxiosError('Bad', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 400,
      } as never);

      mockCreateTemplate.mockRejectedValueOnce(rejected);
      await submit();
      await submit();

      const keys = mockCreateTemplate.mock.calls.map((call) => call[3]);
      expect(keys[1]).not.toBe(keys[0]);
    });

    it('calls toast on success', async () => {
      const { result } = renderHook(() => useReportTemplates(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {});
      await act(async () => {
        result.current.createTemplate({ name: 'Template X' } as never);
      });

      await act(async () => {});
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: expect.stringContaining('created') })
      );
    });

    it('calls toast with destructive variant on error', async () => {
      mockCreateTemplate.mockRejectedValue(new Error('Permission denied'));

      const { result } = renderHook(() => useReportTemplates(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {});
      await act(async () => {
        result.current.createTemplate({ name: 'Template Y' } as never);
      });

      await act(async () => {});
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ variant: 'destructive' })
      );
    });
  });

  describe('updateTemplate', () => {
    it('calls updateReportTemplate with id and updates', async () => {
      const { result } = renderHook(() => useReportTemplates(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {});
      await act(async () => {
        result.current.updateTemplate({ id: 't1', name: 'Renamed' });
      });

      await act(async () => {});
      expect(mockUpdateTemplate).toHaveBeenCalledWith('t1', { name: 'Renamed' });
    });

    it('calls toast on update success', async () => {
      const { result } = renderHook(() => useReportTemplates(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {});
      await act(async () => {
        result.current.updateTemplate({ id: 't1', name: 'Updated Name' });
      });

      await act(async () => {});
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: expect.stringContaining('updated') })
      );
    });
  });

  describe('deleteTemplate', () => {
    it('calls deleteReportTemplate with the id', async () => {
      const { result } = renderHook(() => useReportTemplates(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {});
      await act(async () => {
        result.current.deleteTemplate('t1');
      });

      await act(async () => {});
      expect(mockDeleteTemplate).toHaveBeenCalledWith('t1');
    });

    it('calls toast on delete success', async () => {
      const { result } = renderHook(() => useReportTemplates(), {
        wrapper: makeWrapper(),
      });

      await act(async () => {});
      await act(async () => {
        result.current.deleteTemplate('t1');
      });

      await act(async () => {});
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: expect.stringContaining('deleted') })
      );
    });
  });
});
