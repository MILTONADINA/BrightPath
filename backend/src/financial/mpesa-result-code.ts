/**
 * R18-08: classification of a Daraja STK-push query ResultCode for the
 * user-facing status poll.
 *
 * A poll must NOT collapse every non-zero ResultCode to a terminal 'failed':
 * the authoritative async webhook (and the cleanup cron) only ever credit /
 * resolve a row that is still 'pending', so a premature 'failed' permanently
 * blocks a still-settling payment from being credited even though M-Pesa
 * already debited the customer.
 *
 * This shares the NON-terminal handling of the sibling reconciliation paths
 * (both keep a reconcilable 'pending' for still-settling codes):
 *  - finance/payment-provider-query.service.ts (5-min cleanup cron)
 *  - supabase/functions/mpesa-webhook parsePaymentStatus
 *
 * NOTE (vocabulary): the poll + cleanup cron deliberately use a COARSER terminal
 * vocabulary than the async webhook. Here every definitively-terminal non-zero
 * code maps to 'failed' (the cron buckets on completed/failed/pending only). The
 * authoritative webhook additionally distinguishes 'cancelled' for 1032/1037.
 * Both are terminal, non-crediting states; whichever path CAS-flips 'pending'
 * first wins, so a user-cancel can persist as 'failed' or 'cancelled'. This is
 * intentional — the poll does NOT try to reproduce the webhook's finer labels.
 *
 * Terminal failure codes that may flip 'pending' -> 'failed':
 *  - 1    insufficient balance
 *  - 1032 request cancelled by user
 *  - 1037 timeout / unreachable (DS timeout)
 *  - 2001 wrong PIN / invalid initiator
 * Every other non-zero code (e.g. transient "still processing" / unknown) is
 * left for the webhook/cron to resolve.
 */
export const TERMINAL_FAILURE_CODES: ReadonlySet<string> = new Set([
  '1',
  '1032',
  '1037',
  '2001',
]);

export type MpesaPollStatus = 'completed' | 'failed' | 'pending';

/**
 * Map a Daraja query ResultCode to a poll status.
 *   '0'                          -> completed
 *   terminal failure code        -> failed
 *   any other non-zero / unknown -> pending (stays reconcilable)
 */
export function classifyMpesaResultCode(
  resultCode: string | number | null | undefined,
): MpesaPollStatus {
  const code = String(resultCode ?? '');
  if (code === '0') return 'completed';
  if (TERMINAL_FAILURE_CODES.has(code)) return 'failed';
  return 'pending';
}
