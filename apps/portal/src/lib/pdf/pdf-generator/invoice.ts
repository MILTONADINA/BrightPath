/**
 * A5: invoice disclosure/preview and artifact custody await owner approval.
 * Do not fetch speculative report data or fabricate a printable invoice.
 */
export async function generateInvoice(_invoiceId: string): Promise<Blob> {
  throw new Error('Invoice PDF is not available.');
}
