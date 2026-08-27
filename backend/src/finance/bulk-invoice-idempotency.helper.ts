import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { TERMINAL_CREDIT_STATUSES } from './invoice-status';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';

// RFC 4122's standard URL namespace; avoids a project-specific magic UUID.
const URL_NAMESPACE = Buffer.from('6ba7b8119dad11d180b400c04fd430c8', 'hex');

function stableUuid(name: string): string {
  const bytes = createHash('sha1')
    .update(URL_NAMESPACE)
    .update(name)
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Stable invoice PK for one student's logical obligation in a bulk run. */
export function bulkInvoiceRequestId(args: {
  tenantId: string;
  studentId: string;
  academicYearId: string;
  termId?: string;
  dueDate: string;
  feeStructureIds: string[];
  feeAmountsById?: Record<string, unknown>;
}): string {
  const feeIds = [...args.feeStructureIds].sort();
  const key = JSON.stringify([
    args.tenantId,
    args.studentId,
    args.academicYearId,
    args.termId ?? null,
    args.dueDate,
    feeIds,
  ]);
  return stableUuid(key);
}

/** Resolve the immutable key for one logical bulk-billing obligation. */
export function resolveBulkInvoiceRequestId(
  _prisma: PrismaService,
  args: Omit<
    Parameters<typeof bulkInvoiceRequestId>[0],
    'feeStructureIds' | 'feeAmountsById'
  > & {
    feeStructures: Array<{ id: string; amount: unknown }>;
  },
): Promise<string> {
  const feeStructureIds = args.feeStructures.map(({ id }) => id);
  return Promise.resolve(bulkInvoiceRequestId({ ...args, feeStructureIds }));
}

export function isTerminalBulkInvoice(row: unknown): boolean {
  if (!row || typeof row !== 'object' || !('status' in row)) return false;
  const status = typeof row.status === 'string' ? row.status : '';
  return TERMINAL_CREDIT_STATUSES.includes(status);
}

/** Recover the winning row after a concurrent insert loses the stable-PK race. */
export async function isBulkInvoiceReplay(
  prisma: PrismaService,
  tenantId: string,
  requestId: string,
  error: unknown,
  actorScope?: ActorOrganizationScope,
): Promise<boolean> {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== 'P2002'
  ) {
    return false;
  }
  return prisma.$transaction(async (tx) => {
    try {
      await lockAndAssertInvoiceRelations(tx, {
        tenantId,
        invoiceId: requestId,
        context: 'Bulk invoice insert replay',
        actorScope,
      });
    } catch {
      // A missing, outside-scope, deleted, or relationally poisoned winner is
      // never an acknowledged replay. The original create remains a failure.
      return false;
    }
    const existing = await tx.invoices.findFirst({
      where: {
        id: requestId,
        tenant_id: tenantId,
        deleted_at: null,
        status: { notIn: TERMINAL_CREDIT_STATUSES },
      },
      select: { id: true },
    });
    return existing !== null;
  });
}
