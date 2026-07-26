import { Prisma, PrismaClient, payments } from '@prisma/client';
import { randomUUID } from 'crypto';

/**
 * High-entropy per-tenant receipt number.
 *
 * The old form (`RCP-${uuid.split('-')[0]}`) exposed only the first UUID group
 * — ~32 bits — against the `@@unique([tenant_id, receipt_number])` constraint
 * with NO retry, so a rare birthday collision 500'd a live payment. We now
 * combine a base36 millisecond timestamp (time-separates same-instant creates)
 * with 48 bits of `crypto.randomUUID()` randomness. Callers still pair this
 * with {@link createPaymentWithReceiptRetry} so a genuine collision regenerates
 * instead of failing the charge.
 */
export function generateReceiptNumber(prefix: string): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase();
  return `${prefix}-${ts}-${rand}`;
}

function isReceiptCollision(e: unknown): boolean {
  if (
    !(e instanceof Prisma.PrismaClientKnownRequestError) ||
    e.code !== 'P2002'
  ) {
    return false;
  }
  const target = e.meta?.target;
  const flat =
    typeof target === 'string'
      ? target
      : Array.isArray(target) &&
          target.every((part): part is string => typeof part === 'string')
        ? target.join(',')
        : target == null
          ? ''
          : null;
  // Undefined target (some drivers omit it) is treated as a receipt collision
  // so the retry still fires; a different named unique constraint is not.
  return flat !== null && (flat === '' || flat.includes('receipt_number'));
}

// Typed off PrismaClient so the real (overloaded) delegate — from either
// `prisma.payments` or a `$transaction` client's `tx.payments` — and the test
// mock both satisfy it.
type PaymentsCreateDelegate = Pick<PrismaClient['payments'], 'create'>;

/**
 * Create a payments row with a fresh high-entropy `receipt_number` (added to
 * `baseData` here), regenerating it on a P2002 collision up to `maxAttempts`
 * times (bounded). Any other error propagates unchanged.
 */
export async function createPaymentWithReceiptRetry(
  delegate: PaymentsCreateDelegate,
  prefix: string,
  baseData: Record<string, unknown>,
  options?: { select?: Record<string, unknown>; maxAttempts?: number },
): Promise<payments> {
  const maxAttempts = options?.maxAttempts ?? 3;
  let lastErr: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const data = {
        ...baseData,
        receipt_number: generateReceiptNumber(prefix),
      };
      const args =
        options?.select !== undefined
          ? { data, select: options.select }
          : { data };
      return await delegate.create(
        args as unknown as Prisma.paymentsCreateArgs,
      );
    } catch (e) {
      if (isReceiptCollision(e)) {
        lastErr = e;
        continue;
      }
      throw e;
    }
  }
  throw lastErr;
}
