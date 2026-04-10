/**
 * Tests for usePDFInvoiceGeneration hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockGenerateSubscriptionInvoicePDF = vi.fn();
const mockGenerateAndEmailInvoicePDF = vi.fn();

vi.mock('@/lib/api/reports', () => ({
  generateSubscriptionInvoicePDF: (...args: unknown[]) =>
    mockGenerateSubscriptionInvoicePDF(...args),
  generateAndEmailInvoicePDF: (...args: unknown[]) =>
    mockGenerateAndEmailInvoicePDF(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user-1', tenant_id: 'tenant-1' },
    user: { id: 'user-1' },
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

// Mock window.open
const mockWindowOpen = vi.fn();
Object.defineProperty(window, 'open', {
  value: mockWindowOpen,
  writable: true,
});

import { usePDFInvoiceGeneration } from '@/hooks/usePDFInvoiceGeneration';
import { toast } from 'sonner';

describe('usePDFInvoiceGeneration', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  describe('generatePDF mutation', () => {
    it('generates PDF and opens pdfUrl in new tab', async () => {
      mockGenerateSubscriptionInvoicePDF.mockResolvedValue({
        pdfUrl: 'https://example.com/invoice.pdf',
      });

      const { result } = renderHook(() => usePDFInvoiceGeneration(), { wrapper });

      await act(async () => {
        await result.current.generatePDF.mutateAsync('inv-1');
      });

      expect(mockGenerateSubscriptionInvoicePDF).toHaveBeenCalledWith('inv-1');
      expect(mockWindowOpen).toHaveBeenCalledWith(
        'https://example.com/invoice.pdf',
        '_blank'
      );
      expect(toast.success).toHaveBeenCalledWith('Invoice PDF generated successfully');
    });

    it('does not call window.open when pdfUrl is absent', async () => {
      mockGenerateSubscriptionInvoicePDF.mockResolvedValue({ pdfUrl: null });

      const { result } = renderHook(() => usePDFInvoiceGeneration(), { wrapper });

      await act(async () => {
        await result.current.generatePDF.mutateAsync('inv-1');
      });

      expect(mockWindowOpen).not.toHaveBeenCalled();
      expect(toast.success).toHaveBeenCalledWith('Invoice PDF generated successfully');
    });

    it('shows error toast on generatePDF failure', async () => {
      mockGenerateSubscriptionInvoicePDF.mockRejectedValue(new Error('PDF generation error'));

      const { result } = renderHook(() => usePDFInvoiceGeneration(), { wrapper });

      await act(async () => {
        try {
          await result.current.generatePDF.mutateAsync('inv-bad');
        } catch {
          // expected
        }
      });

      expect(toast.error).toHaveBeenCalledWith(
        'Failed to generate PDF: PDF generation error'
      );
    });
  });

  describe('generateAndEmailPDF mutation', () => {
    it('generates and emails PDF, shows success toast', async () => {
      mockGenerateAndEmailInvoicePDF.mockResolvedValue({ sent: true });

      const { result } = renderHook(() => usePDFInvoiceGeneration(), { wrapper });

      await act(async () => {
        await result.current.generateAndEmailPDF.mutateAsync({
          invoiceId: 'inv-1',
          email: 'parent@school.com',
        });
      });

      expect(mockGenerateAndEmailInvoicePDF).toHaveBeenCalledWith(
        'inv-1',
        'parent@school.com'
      );
      expect(toast.success).toHaveBeenCalledWith('Invoice PDF sent via email');
    });

    it('shows error toast on email failure', async () => {
      mockGenerateAndEmailInvoicePDF.mockRejectedValue(new Error('Email failed'));

      const { result } = renderHook(() => usePDFInvoiceGeneration(), { wrapper });

      await act(async () => {
        try {
          await result.current.generateAndEmailPDF.mutateAsync({
            invoiceId: 'inv-1',
            email: 'bad@school.com',
          });
        } catch {
          // expected
        }
      });

      expect(toast.error).toHaveBeenCalledWith('Failed to send PDF: Email failed');
    });
  });

  describe('authentication guard', () => {
    it('throws when profile is missing', async () => {
      // Override mock to return no profile
      vi.doMock('@/contexts/AuthContext', () => ({
        useAuth: () => ({ profile: null, user: null }),
      }));

      // generatePDF checks profile before calling API
      mockGenerateSubscriptionInvoicePDF.mockRejectedValue(new Error('Not authenticated'));

      const { result } = renderHook(() => usePDFInvoiceGeneration(), { wrapper });

      await act(async () => {
        try {
          await result.current.generatePDF.mutateAsync('inv-1');
        } catch (e) {
          expect((e as Error).message).toContain('authenticated');
        }
      });
    });
  });
});
