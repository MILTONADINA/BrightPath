import type { PrismaService } from '../prisma/prisma.service';
import { AUTHENTIC_PAYMENT_STATES } from '../finance/restricted-fund-settlement.helper';
import { schoolTimezone } from './alumni-event-model.helper';
import {
  timezoneCalendarVersion,
  timezoneRuleVersion,
} from './alumni-event-local-time.helper';
import type { FinanceLinkPorts } from './alumni-finance-link.helper';
import type { LinkFinanceContributionDto } from './dto/alumni-contribution-model.dto';

/** PROVISIONAL: accept only the original onboarding binding and an exact,
 * manually recorded collection. A date-only legacy payment cannot prove a
 * settlement instant. No mandate or provider settlement is inferred. */
export function financeLinkReaders(
  db: PrismaService,
  school: string | null,
  body: LinkFinanceContributionDto,
): FinanceLinkPorts {
  const relationship = async (tenant_id: string) => {
    if (!school) return null;
    const scope = { tenant_id, organization_id: school };
    const alumnus = await db.alumni.findFirst({
      where: {
        ...scope,
        id: body.alumni_id,
        status: 'active',
        students: { is: { ...scope, deleted_at: null } },
      },
      select: { student_id: true },
    });
    if (!alumnus) return null;
    return db.alumni_identity_bindings.findFirst({
      where: {
        ...scope,
        id: body.relationship_version_id,
        student_id: alumnus.student_id,
        version: 1,
        OR: [
          { alumni_profile_id: null },
          { alumni_profile_id: body.alumni_id },
        ],
      },
      select: { student_id: true },
    });
  };
  return {
    async relationshipFacts(tenant, id) {
      if (id !== body.relationship_version_id || !(await relationship(tenant)))
        return null;
      return { alumnus_id: body.alumni_id, status: 'current' };
    },
    async financeSettlement(tenant_id, id) {
      const binding = await relationship(tenant_id);
      if (!school || !binding || id !== body.finance_settlement_id) return null;
      const scope = {
        tenant_id,
        organization_id: school,
        student_id: binding.student_id,
      };
      const payment = await db.payments.findFirst({
        where: {
          ...scope,
          id,
          deleted_at: null,
          status: { in: AUTHENTIC_PAYMENT_STATES },
        },
        select: { amount: true, currency: true },
      });
      if (!payment?.currency || !payment.amount.gt(0)) return null;
      const rows = await db.collection_settlements.findMany({
        where: { ...scope, source_payment_id: id },
        take: 2,
      });
      const row = rows[0];
      if (
        rows.length !== 1 ||
        row.state !== 'manual' ||
        row.origin !== 'manual' ||
        row.currency !== payment.currency ||
        !row.amount.eq(payment.amount)
      )
        return null;
      return {
        status: 'settled',
        amount: row.amount.toFixed(),
        currency: row.currency,
        settled_at: row.created_at,
      };
    },
    async schoolCalendar(tenant, id) {
      if (!school || id !== school) return null;
      const timezone = await schoolTimezone(db, tenant);
      const rules = timezoneRuleVersion();
      return timezone && rules
        ? {
            timezone,
            timezone_calendar_version: timezoneCalendarVersion(timezone, rules),
          }
        : null;
    },
    financeReference: () => Promise.resolve(null),
  };
}
