/**
 * Tests for useOrganizationBillingContact hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Mock dependencies
const mockFetchOrganizationBillingContact = vi.fn();
const mockUpsertOrganizationBillingContact = vi.fn();

vi.mock('@/lib/api/financial', () => ({
  fetchOrganizationBillingContact: (...args: unknown[]) =>
    mockFetchOrganizationBillingContact(...args),
  upsertOrganizationBillingContact: (...args: unknown[]) =>
    mockUpsertOrganizationBillingContact(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user-1', tenant_id: 'tenant-1' },
    user: { id: 'user-1' },
  }),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import { useOrganizationBillingContact } from '@/hooks/useOrganizationBillingContact';
import { toast } from 'sonner';

describe('useOrganizationBillingContact', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  describe('query — fetchOrganizationBillingContact', () => {
    it('returns contact data when organizationId is provided', async () => {
      const mockContact = {
        id: 'contact-1',
        organization_id: 'org-1',
        contact_email: 'billing@school.com',
        contact_name: 'John Doe',
        contact_phone: '+254700000000',
      };
      mockFetchOrganizationBillingContact.mockResolvedValue(mockContact);

      const { result } = renderHook(
        () => useOrganizationBillingContact('org-1'),
        { wrapper }
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.contact).toEqual(mockContact);
      expect(mockFetchOrganizationBillingContact).toHaveBeenCalledWith('org-1', 'tenant-1');
    });

    it('falls back to profile tenant_id when organizationId is undefined', async () => {
      mockFetchOrganizationBillingContact.mockResolvedValue(null);

      const { result } = renderHook(
        () => useOrganizationBillingContact(undefined),
        { wrapper }
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(mockFetchOrganizationBillingContact).toHaveBeenCalledWith(undefined, 'tenant-1');
    });

    it('returns undefined contact when API returns null', async () => {
      mockFetchOrganizationBillingContact.mockResolvedValue(null);

      const { result } = renderHook(
        () => useOrganizationBillingContact('org-1'),
        { wrapper }
      );

      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.contact).toBeNull();
    });
  });

  describe('mutation — upsertContact', () => {
    it('calls upsertOrganizationBillingContact and shows success toast', async () => {
      mockFetchOrganizationBillingContact.mockResolvedValue(null);
      mockUpsertOrganizationBillingContact.mockResolvedValue({ id: 'contact-1' });

      const { result } = renderHook(
        () => useOrganizationBillingContact('org-1'),
        { wrapper }
      );

      await act(async () => {
        await result.current.upsertContact.mutateAsync({
          organization_id: 'org-1',
          contact_email: 'new@school.com',
        });
      });

      expect(mockUpsertOrganizationBillingContact).toHaveBeenCalledWith({
        organization_id: 'org-1',
        contact_email: 'new@school.com',
      });
      expect(toast.success).toHaveBeenCalledWith('Billing contact updated');
    });

    it('shows error toast on upsert failure', async () => {
      mockFetchOrganizationBillingContact.mockResolvedValue(null);
      mockUpsertOrganizationBillingContact.mockRejectedValue(new Error('Network error'));

      const { result } = renderHook(
        () => useOrganizationBillingContact('org-1'),
        { wrapper }
      );

      await act(async () => {
        try {
          await result.current.upsertContact.mutateAsync({
            organization_id: 'org-1',
            contact_email: 'bad@school.com',
          });
        } catch {
          // expected
        }
      });

      expect(toast.error).toHaveBeenCalledWith(
        'Failed to update contact: Network error'
      );
    });
  });
});
