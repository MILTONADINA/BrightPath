import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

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
}): string {
  const key = JSON.stringify([
    args.tenantId,
    args.studentId,
    args.academicYearId,
    args.termId ?? null,
    args.dueDate,
    [...args.feeStructureIds].sort(),
  ]);
  return stableUuid(key);
}

/** Recover the winning row after a concurrent insert loses the stable-PK race. */
export async function isBulkInvoiceReplay(
  prisma: PrismaService,
  tenantId: string,
  requestId: string,
  error: unknown,
): Promise<boolean> {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== 'P2002'
  ) {
    return false;
  }
  const existing = await prisma.invoices.findFirst({
    where: { id: requestId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  return existing !== null;
}
