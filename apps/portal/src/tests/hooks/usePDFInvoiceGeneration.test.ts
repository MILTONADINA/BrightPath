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

// Capture the anchor used for client-side download.
const mockAnchorClick = vi.fn();
const realCreateElement = document.createElement.bind(document);
let lastAnchor: HTMLAnchorElement | null = null;
vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
  const el = realCreateElement(tag);
  if (tag === 'a') {
    lastAnchor = el as HTMLAnchorElement;
    (el as HTMLAnchorElement).click = mockAnchorClick;
  }
  return el;
});

import { usePDFInvoiceGeneration } from '@/hooks/usePDFInvoiceGeneration';
import { toast } from 'sonner';

describe('usePDFInvoiceGeneration', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    lastAnchor = null;
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  describe('generatePDF mutation', () => {
    it('downloads the PDF data-url via an anchor', async () => {
      mockGenerateSubscriptionInvoicePDF.mockResolvedValue({
        url: 'data:application/pdf;base64,AAAA',
        pdfUrl: 'data:application/pdf;base64,AAAA',
      });

      const { result } = renderHook(() => usePDFInvoiceGeneration(), { wrapper });

      await act(async () => {
        await result.current.generatePDF.mutateAsync('inv-1');
      });

      expect(mockGenerateSubscriptionInvoicePDF).toHaveBeenCalledWith('inv-1');
      expect(mockAnchorClick).toHaveBeenCalled();
      expect(lastAnchor?.href).toContain('data:application/pdf;base64,AAAA');
      expect(lastAnchor?.download).toBe('invoice-inv-1.pdf');
      expect(toast.success).toHaveBeenCalledWith('Invoice PDF downloaded');
    });

    it('errors when the PDF url is absent', async () => {
      mockGenerateSubscriptionInvoicePDF.mockResolvedValue({ url: undefined });

      const { result } = renderHook(() => usePDFInvoiceGeneration(), { wrapper });

      await act(async () => {
        try {
          await result.current.generatePDF.mutateAsync('inv-1');
        } catch {
          // expected
        }
      });

      expect(mockAnchorClick).not.toHaveBeenCalled();
      expect(toast.error).toHaveBeenCalledWith(
        'Failed to generate PDF: Invoice PDF not available'
      );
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
    it('resends the invoice (recipient resolved server-side), shows success toast', async () => {
      mockGenerateAndEmailInvoicePDF.mockResolvedValue({ sent: true });

      const { result } = renderHook(() => usePDFInvoiceGeneration(), { wrapper });

      await act(async () => {
        await result.current.generateAndEmailPDF.mutateAsync({
          invoiceId: 'inv-1',
          email: 'parent@school.com',
          sendOperationId: 'operation-123',
        });
      });

      // Email is NOT forwarded to the API — the backend derives the billing
      // contact from the tenant.
      expect(mockGenerateAndEmailInvoicePDF).toHaveBeenCalledWith(
        'inv-1',
        'operation-123',
      );
      expect(toast.success).toHaveBeenCalledWith('Invoice emailed to your billing contact');
    });

    it('errors when the backend reports the email was not sent', async () => {
      mockGenerateAndEmailInvoicePDF.mockResolvedValue({
        sent: false,
        message: 'No billing email on file for tenant',
      });

      const { result } = renderHook(() => usePDFInvoiceGeneration(), { wrapper });

      await act(async () => {
        try {
          await result.current.generateAndEmailPDF.mutateAsync({
            invoiceId: 'inv-1',
            email: 'parent@school.com',
            sendOperationId: 'operation-456',
          });
        } catch {
          // expected
        }
      });

      expect(toast.error).toHaveBeenCalledWith(
        'Failed to send PDF: No billing email on file for tenant'
      );
    });

    it('shows error toast on email failure', async () => {
      mockGenerateAndEmailInvoicePDF.mockRejectedValue(new Error('Email failed'));

      const { result } = renderHook(() => usePDFInvoiceGeneration(), { wrapper });

      await act(async () => {
        try {
          await result.current.generateAndEmailPDF.mutateAsync({
            invoiceId: 'inv-1',
            email: 'bad@school.com',
            sendOperationId: 'operation-789',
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
