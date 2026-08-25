import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { VoidInvoiceDto } from './dto/void-invoice.dto';
import { applyInvoiceCancel } from './invoice-cancel-guard';

/**
 * Void / write off an invoice. The void reason is folded into notes because
 * invoices has no JSON metadata field. Guard and authoritative audit share one
 * transaction, so audit persistence failure rolls the cancellation back.
 */
export async function voidInvoiceWithAudit(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  invoiceId: string,
  dto: VoidInvoiceDto,
  actorScope?: ActorOrganizationScope,
) {
  const reason =
    dto.metadata && typeof dto.metadata.voided_reason === 'string'
      ? dto.metadata.voided_reason
      : undefined;
  // Void's ONLY coherent outcome is 'cancelled' — never client-supplied, so a
  // void cannot forge a money-bearing status on an unpaid invoice.
  const data: { status: string; updated_at: Date; notes?: string } = {
    status: 'cancelled',
    updated_at: new Date(),
  };
  if (reason) data.notes = `Voided: ${reason}`;

  await prisma.$transaction(async (tx) => {
    await applyInvoiceCancel(tx, tenantId, invoiceId, data, actorScope);
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        action: 'UPDATE',
        resource_type: 'Invoice',
        resource_id: invoiceId,
        changes: {
          action: 'void-invoice',
          newStatus: 'cancelled',
          reason: reason ?? null,
        },
        status: 'success',
      },
    });
  });
  return { success: true, id: invoiceId, status: data.status };
}
