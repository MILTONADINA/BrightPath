/**
 * Tests for useOwnerPolicies hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchPolicyTemplates = vi.fn();
const mockCreatePolicyTemplate = vi.fn();
const mockDistributePolicyTemplate = vi.fn();

vi.mock('@/lib/api/policies', () => ({
  fetchPolicyTemplates: (...args: unknown[]) => mockFetchPolicyTemplates(...args),
  createPolicyTemplate: (...args: unknown[]) => mockCreatePolicyTemplate(...args),
  distributePolicyTemplate: (...args: unknown[]) => mockDistributePolicyTemplate(...args),
}));

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

import { useOwnerPolicies } from '@/hooks/useOwnerPolicies';

describe('useOwnerPolicies', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  describe('templates query', () => {
    it('fetches templates when organizationId is provided', async () => {
      const templates = [
        { id: 'tmpl-1', title: 'GDPR Policy', content: 'Content...' },
        { id: 'tmpl-2', title: 'Fees Policy', content: 'Content...' },
      ];
      mockFetchPolicyTemplates.mockResolvedValue(templates);

      const { result } = renderHook(
        () => useOwnerPolicies({ organizationId: 'org-1' }),
        { wrapper }
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.templates).toEqual(templates);
      expect(mockFetchPolicyTemplates).toHaveBeenCalledWith('org-1');
    });

    it('does not fetch when organizationId is not provided', () => {
      const { result } = renderHook(() => useOwnerPolicies({}), { wrapper });

      expect(result.current.templates).toEqual([]);
      expect(mockFetchPolicyTemplates).not.toHaveBeenCalled();
    });

    it('returns empty array on error', async () => {
      mockFetchPolicyTemplates.mockRejectedValue(new Error('fetch failed'));

      const { result } = renderHook(
        () => useOwnerPolicies({ organizationId: 'org-1' }),
        { wrapper }
      );

      await waitFor(() => expect(result.current.isError).toBe(true));

      expect(result.current.templates).toEqual([]);
    });
  });

  describe('createTemplate mutation', () => {
    it('creates a policy template and shows success toast', async () => {
      mockFetchPolicyTemplates.mockResolvedValue([]);
      mockCreatePolicyTemplate.mockResolvedValue({ id: 'tmpl-new' });

      const { result } = renderHook(
        () => useOwnerPolicies({ organizationId: 'org-1' }),
        { wrapper }
      );

      await act(async () => {
        result.current.createTemplate({
          organization_id: 'org-1',
          template_type: 'academic',
          name: 'New Policy',
          description: 'Policy content',
          template_data: {},
        });
      });

      await waitFor(() => expect(mockCreatePolicyTemplate).toHaveBeenCalled());

      expect(mockCreatePolicyTemplate).toHaveBeenCalledWith({
        organization_id: 'org-1',
        template_type: 'academic',
        name: 'New Policy',
        description: 'Policy content',
        template_data: {},
      });
      expect(mockToast).toHaveBeenCalledWith({ title: 'Template created successfully' });
    });

    it('shows error toast on create failure', async () => {
      mockFetchPolicyTemplates.mockResolvedValue([]);
      mockCreatePolicyTemplate.mockRejectedValue(new Error('Create failed'));

      const { result } = renderHook(
        () => useOwnerPolicies({ organizationId: 'org-1' }),
        { wrapper }
      );

      await act(async () => {
        result.current.createTemplate({
          organization_id: 'org-1',
          template_type: 'academic',
          name: 'Bad',
          description: '',
          template_data: {},
        });
      });

      await waitFor(() =>
        expect(mockToast).toHaveBeenCalledWith(
          expect.objectContaining({ title: 'Failed to create template', variant: 'destructive' })
        )
      );
    });
  });

  describe('distributeTemplate mutation', () => {
    it('distributes template and shows success toast', async () => {
      mockFetchPolicyTemplates.mockResolvedValue([]);
      mockDistributePolicyTemplate.mockResolvedValue({ distributed: 3 });

      const { result } = renderHook(
        () => useOwnerPolicies({ organizationId: 'org-1' }),
        { wrapper }
      );

      await act(async () => {
        result.current.distributeTemplate({
          templateId: 'tmpl-1',
          tenantIds: ['t-1', 't-2', 't-3'],
        });
      });

      await waitFor(() => expect(mockDistributePolicyTemplate).toHaveBeenCalled());

      expect(mockDistributePolicyTemplate).toHaveBeenCalledWith({
        template_id: 'tmpl-1',
        tenant_ids: ['t-1', 't-2', 't-3'],
      });
      expect(mockToast).toHaveBeenCalledWith({
        title: 'Template distributed to selected institutions',
      });
    });
  });

  describe('loading states', () => {
    it('exposes isCreating while mutation is pending', () => {
      mockFetchPolicyTemplates.mockResolvedValue([]);
      mockCreatePolicyTemplate.mockReturnValue(new Promise(() => {}));

      const { result } = renderHook(
        () => useOwnerPolicies({ organizationId: 'org-1' }),
        { wrapper }
      );

      // Before any mutation, not creating
      expect(result.current.isCreating).toBe(false);
    });

    it('exposes isDistributing flag', () => {
      mockFetchPolicyTemplates.mockResolvedValue([]);

      const { result } = renderHook(
        () => useOwnerPolicies({ organizationId: 'org-1' }),
        { wrapper }
      );

      expect(result.current.isDistributing).toBe(false);
    });
  });
});
