import { Prisma, PrismaClient, invoices } from '@prisma/client';
import { randomUUID } from 'crypto';

/**
 * High-entropy invoice number + bounded P2002 regenerate-retry, mirroring
 * {@link ../financial/financial-receipt-number.helper}.
 *
 * The old form (`INV-${uuid.split('-')[0]}`) exposed only ~32 bits against
 * `@@unique([tenant_id, invoice_number])` with NO retry, so a rare birthday
 * collision 500'd a live invoice. We now combine a base36 millisecond
 * timestamp (time-separates same-instant creates) with 48 bits of
 * `crypto.randomUUID()` randomness, and regenerate on collision.
 */
export function generateInvoiceNumber(prefix = 'INV'): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase();
  return `${prefix}-${ts}-${rand}`;
}

function isInvoiceNumberCollision(e: unknown): boolean {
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
  // Undefined target (some drivers omit it) is treated as an invoice_number
  // collision so the retry still fires; a different named unique constraint
  // (e.g. the client_request_id PK) must NOT be silently regenerated.
  return flat !== null && (flat === '' || flat.includes('invoice_number'));
}

// Typed off PrismaClient so the real (overloaded) delegate and the test mock
// both satisfy it.
type InvoicesCreateDelegate = Pick<PrismaClient['invoices'], 'create'>;

/**
 * Create an invoices row with a fresh high-entropy `invoice_number` (overriding
 * whatever `baseData` carries), regenerating it on a P2002 invoice_number
 * collision up to `maxAttempts` times. Any other error propagates unchanged.
 */
export async function createInvoiceWithNumberRetry(
  delegate: InvoicesCreateDelegate,
  baseData: Record<string, unknown>,
  options?: { include?: Record<string, unknown>; maxAttempts?: number },
): Promise<invoices> {
  const maxAttempts = options?.maxAttempts ?? 3;
  let lastErr: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const data = { ...baseData, invoice_number: generateInvoiceNumber() };
      const args =
        options?.include !== undefined
          ? { data, include: options.include }
          : { data };
      return await delegate.create(
        args as unknown as Prisma.invoicesCreateArgs,
      );
    } catch (e) {
      if (isInvoiceNumberCollision(e)) {
        lastErr = e;
        continue;
      }
      throw e;
    }
  }
  throw lastErr;
}
