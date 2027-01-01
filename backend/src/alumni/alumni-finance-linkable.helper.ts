import type { PrismaService } from '../prisma/prisma.service';
import { AUTHENTIC_PAYMENT_STATES } from '../finance/restricted-fund-settlement.helper';
import type { LinkablePaymentPageView } from './dto/alumni-finance-linkable.dto';

/**
 * J175: the manually collected payments of one school that a contribution can
 * still be linked to, for the picker. A hint only: the link reads every fact
 * again. The cursor walks the school's settlements, so a page may be short.
 */
export async function listLinkablePayments(
  db: PrismaService,
  tenantId: string,
  school: string,
  actorId: string,
  query: { after?: string; limit?: number },
): Promise<LinkablePaymentPageView> {
  const limit = Math.min(query.limit ?? 25, 100);
  const scope = { tenant_id: tenantId, organization_id: school };
  const found = await db.collection_settlements.findMany({
    where: {
      ...scope,
      state: 'manual',
      origin: 'manual',
      source_payment_id: { not: null },
      ...(query.after && { id: { gt: query.after } }),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = found.slice(0, limit);
  const paymentIds = page.map((row) => row.source_payment_id as string);
  const studentIds = page.map((row) => row.student_id);
  const [payments, siblings, linked, alumni, bindings] = await Promise.all([
    db.payments.findMany({
      where: {
        ...scope,
        id: { in: paymentIds },
        deleted_at: null,
        status: { in: AUTHENTIC_PAYMENT_STATES },
      },
      take: limit,
    }),
    db.collection_settlements.findMany({
      where: { ...scope, source_payment_id: { in: paymentIds } },
      take: limit * 2 + 1,
    }),
    db.alumni_contribution_families.findMany({
      where: {
        tenant_id: tenantId,
        finance_settlement_id: { in: paymentIds },
      },
      select: { finance_settlement_id: true },
      take: limit,
    }),
    db.alumni.findMany({
      where: {
        ...scope,
        student_id: { in: studentIds },
        status: 'active',
        students: { is: { ...scope, deleted_at: null } },
      },
      select: { id: true, student_id: true, full_name: true },
      take: limit,
    }),
    db.alumni_identity_bindings.findMany({
      where: { ...scope, student_id: { in: studentIds }, version: 1 },
      take: limit,
    }),
  ]);
  const taken = new Set(linked.map((row) => row.finance_settlement_id));
  const data = page.flatMap((row) => {
    const id = row.source_payment_id as string;
    const payment = payments.find((each) => each.id === id);
    const alumnus = alumni.find((each) => each.student_id === row.student_id);
    const binding = bindings.find((each) => each.student_id === row.student_id);
    if (
      !payment?.currency ||
      !payment.amount.gt(0) ||
      taken.has(id) ||
      siblings.filter((each) => each.source_payment_id === id).length !== 1 ||
      row.currency !== payment.currency ||
      !row.amount.eq(payment.amount) ||
      !alumnus ||
      !binding ||
      binding.principal_id === actorId ||
      (binding.alumni_profile_id !== null &&
        binding.alumni_profile_id !== alumnus.id)
    )
      return [];
    return [
      {
        finance_settlement_id: id,
        alumni_id: alumnus.id,
        alumni_name: alumnus.full_name,
        relationship_version_id: binding.id,
        receipt_number: payment.receipt_number,
        payment_date: payment.payment_date.toISOString().slice(0, 10),
        amount: payment.amount.toFixed(2),
        currency: payment.currency,
      },
    ];
  });
  return {
    pagination: 'LIVE_KEYSET',
    data,
    next_cursor: found.length > limit ? page[page.length - 1].id : null,
  };
}
