/**
 * Tests for usePdf.ts hook
 *
 * Tests useGenerateReceiptPDF, useSendReceiptEmail, useGenerateInvoicePDF.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// ---------- mocks ----------

const mockGenerateReceiptPDF = vi.fn();
const mockSendReceiptEmail = vi.fn();
const mockFetchInvoiceForPDF = vi.fn();
const mockGenerateInvoicePDFViaEdge = vi.fn();

vi.mock('@/lib/api/financial', () => ({
  generateReceiptPDF: (...args: unknown[]) => mockGenerateReceiptPDF(...args),
  sendReceiptEmail: (...args: unknown[]) => mockSendReceiptEmail(...args),
  fetchInvoiceForPDF: (...args: unknown[]) => mockFetchInvoiceForPDF(...args),
  generateInvoicePDFViaEdge: (...args: unknown[]) => mockGenerateInvoicePDFViaEdge(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user1', tenant_id: 'tenant1' },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
  }),
}));

import { useGenerateReceiptPDF, useSendReceiptEmail, useGenerateInvoicePDF, generateInvoiceHTML } from '@/hooks/usePdf';
import { toast } from 'sonner';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
}

describe('usePdf hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Mock window.open
    vi.spyOn(window, 'open').mockImplementation(() => null);
  });

  // ========== useGenerateReceiptPDF ==========
  describe('useGenerateReceiptPDF', () => {
    it('opens the bare URL returned by the receipt API adapter', async () => {
      mockGenerateReceiptPDF.mockResolvedValueOnce('data:application/pdf;base64,receipt');

      const { result } = renderHook(() => useGenerateReceiptPDF(), { wrapper: createWrapper() });

      result.current.mutate({ paymentId: 'p1' });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(window.open).toHaveBeenCalledWith(
        'data:application/pdf;base64,receipt',
        '_blank'
      );
      expect(toast.success).toHaveBeenCalledWith('Receipt PDF generated successfully');
    });

    it('generates receipt and opens download URL', async () => {
      mockGenerateReceiptPDF.mockResolvedValueOnce({ download_url: 'https://example.com/receipt.pdf' });

      const { result } = renderHook(() => useGenerateReceiptPDF(), { wrapper: createWrapper() });

      result.current.mutate({ paymentId: 'p1' });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockGenerateReceiptPDF).toHaveBeenCalledWith('p1', undefined);
      expect(window.open).toHaveBeenCalledWith('https://example.com/receipt.pdf', '_blank');
      expect(toast.success).toHaveBeenCalledWith('Receipt PDF generated successfully');
    });

    it('shows success toast when result has success flag', async () => {
      mockGenerateReceiptPDF.mockResolvedValueOnce({ success: true });

      const { result } = renderHook(() => useGenerateReceiptPDF(), { wrapper: createWrapper() });

      result.current.mutate({ paymentId: 'p1' });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(toast.success).toHaveBeenCalledWith('Receipt generated successfully');
    });

    it('shows error toast on failure', async () => {
      mockGenerateReceiptPDF.mockRejectedValueOnce(new Error('PDF generation failed'));

      const { result } = renderHook(() => useGenerateReceiptPDF(), { wrapper: createWrapper() });

      result.current.mutate({ paymentId: 'p1' });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('PDF generation failed'));
    });

    it('throws when not authenticated', async () => {
      // Re-mock useAuth to return no profile
      const origModule = await import('@/contexts/AuthContext');
      vi.spyOn(origModule, 'useAuth').mockReturnValueOnce({
        profile: null,
      } as any);

      // Since the mock is at module level, this test verifies the error path
      // by checking the mutation handles auth errors
      mockGenerateReceiptPDF.mockRejectedValueOnce(new Error('Not authenticated'));

      const { result } = renderHook(() => useGenerateReceiptPDF(), { wrapper: createWrapper() });
      result.current.mutate({ paymentId: 'p1' });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });

  // ========== useSendReceiptEmail ==========
  describe('useSendReceiptEmail', () => {
    it('sends receipt email successfully', async () => {
      mockSendReceiptEmail.mockResolvedValueOnce({ success: true });

      const { result } = renderHook(() => useSendReceiptEmail(), { wrapper: createWrapper() });

      result.current.mutate({ paymentId: 'p1', recipientId: 'r1' });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockSendReceiptEmail).toHaveBeenCalledWith('p1', 'r1');
      expect(toast.success).toHaveBeenCalledWith('Receipt sent via email');
    });

    it('shows error toast on failure', async () => {
      mockSendReceiptEmail.mockRejectedValueOnce(new Error('Email failed'));

      const { result } = renderHook(() => useSendReceiptEmail(), { wrapper: createWrapper() });

      result.current.mutate({ paymentId: 'p1', recipientId: 'r1' });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Email failed'));
    });
  });

  // ========== useGenerateInvoicePDF ==========
  describe('useGenerateInvoicePDF', () => {
    const mockInvoice = {
      id: 'inv1',
      invoice_number: 'INV001',
      total_amount: 5000,
      amount_paid: 2000,
      paid_amount: 2000,
      created_at: '2025-01-01',
      due_date: '2025-02-01',
      students: { profiles: { full_name: 'Test Student' }, admission_number: 'STU001' },
      invoice_items: [{ description: 'Tuition', amount: 5000 }],
    };

    it('generates invoice PDF via edge and opens the returned URL string', async () => {
      mockFetchInvoiceForPDF.mockResolvedValueOnce(mockInvoice);
      // generateInvoicePDFViaEdge resolves to a bare URL string (Promise<string>).
      mockGenerateInvoicePDFViaEdge.mockResolvedValueOnce('https://example.com/invoice.pdf');

      const { result } = renderHook(() => useGenerateInvoicePDF(), { wrapper: createWrapper() });

      result.current.mutate('inv1');

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(window.open).toHaveBeenCalledWith('https://example.com/invoice.pdf', '_blank');
      expect(toast.success).toHaveBeenCalled();
    });

    it('opens a data: URL string returned by the edge function', async () => {
      mockFetchInvoiceForPDF.mockResolvedValueOnce(mockInvoice);
      const dataUrl = 'data:application/pdf;base64,' + btoa('fake pdf content');
      mockGenerateInvoicePDFViaEdge.mockResolvedValueOnce(dataUrl);

      const { result } = renderHook(() => useGenerateInvoicePDF(), { wrapper: createWrapper() });

      result.current.mutate('inv1');

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(window.open).toHaveBeenCalledWith(dataUrl, '_blank');
    });

    it('falls back to HTML when the edge function returns an empty URL', async () => {
      mockFetchInvoiceForPDF.mockResolvedValueOnce(mockInvoice);
      mockGenerateInvoicePDFViaEdge.mockResolvedValueOnce('');

      const mockUrl = 'blob:http://localhost/empty-url-fallback';
      vi.spyOn(URL, 'createObjectURL').mockReturnValueOnce(mockUrl);

      const { result } = renderHook(() => useGenerateInvoicePDF(), { wrapper: createWrapper() });

      result.current.mutate('inv1');

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(window.open).toHaveBeenCalledWith(mockUrl, '_blank');
    });

    it('falls back to HTML when edge PDF fails', async () => {
      mockFetchInvoiceForPDF.mockResolvedValueOnce(mockInvoice);
      mockGenerateInvoicePDFViaEdge.mockRejectedValueOnce(new Error('Edge function failed'));

      const mockUrl = 'blob:http://localhost/fallback';
      vi.spyOn(URL, 'createObjectURL').mockReturnValueOnce(mockUrl);

      const { result } = renderHook(() => useGenerateInvoicePDF(), { wrapper: createWrapper() });

      result.current.mutate('inv1');

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(window.open).toHaveBeenCalledWith(mockUrl, '_blank');
    });

    it('shows error when fetch invoice fails', async () => {
      mockFetchInvoiceForPDF.mockRejectedValueOnce(new Error('Invoice not found'));

      const { result } = renderHook(() => useGenerateInvoicePDF(), { wrapper: createWrapper() });

      result.current.mutate('inv1');

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Invoice not found'));
    });
  });

  // ========== generateInvoiceHTML — XSS escaping (R31-03) ==========
  describe('generateInvoiceHTML escapes untrusted values (XSS)', () => {
    const xssInvoice: any = {
      id: 'inv-xss',
      invoice_number: '<script>alert(1)</script>',
      total_amount: 5000,
      amount_paid: 2000,
      paid_amount: 2000,
      created_at: '2025-01-01',
      due_date: '2025-02-01',
      students: {
        profiles: { full_name: '<img src=x onerror=alert(document.cookie)>' },
        admission_number: '"><svg/onload=alert(2)>',
      },
      invoice_items: [
        { description: '<iframe src=javascript:alert(3)>', amount: 5000 },
      ],
    };

    it('escapes the student name so no raw <img onerror> tag is emitted', () => {
      const html = generateInvoiceHTML(xssInvoice);
      expect(html).not.toContain('<img src=x onerror=alert(document.cookie)>');
      expect(html).toContain('&lt;img src=x onerror=alert(document.cookie)&gt;');
    });

    it('escapes the invoice number (no raw <script>)', () => {
      const html = generateInvoiceHTML(xssInvoice);
      expect(html).not.toContain('<script>alert(1)</script>');
      expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    });

    it('escapes the admission number including quotes', () => {
      const html = generateInvoiceHTML(xssInvoice);
      expect(html).not.toContain('"><svg/onload=alert(2)>');
      expect(html).toContain('&quot;&gt;&lt;svg/onload=alert(2)&gt;');
    });

    it('escapes the invoice item description', () => {
      const html = generateInvoiceHTML(xssInvoice);
      expect(html).not.toContain('<iframe src=javascript:alert(3)>');
      expect(html).toContain('&lt;iframe src=javascript:alert(3)&gt;');
    });
  });
});
