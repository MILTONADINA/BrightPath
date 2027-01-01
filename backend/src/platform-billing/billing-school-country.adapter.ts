// CTO ruling 2026-12-30: the calendar's country is the school's own stored
// country profile selection. It is never guessed.
import type { BillingSql } from './billing-database';
import type { BillingScopePort } from './billing-period.ports';
import type { SchoolBillingScope } from './billing-period.types';
import { refuse } from './billing-period.types';

/** Every other billing fact of a school, from its own persisted record. */
export type BillingScopeFacts = Omit<SchoolBillingScope, 'country'>;

export class SchoolCountryBillingScope implements BillingScopePort {
  constructor(
    private readonly sql: BillingSql,
    private readonly facts: {
      resolve(tenantId: string, schoolId: string): Promise<BillingScopeFacts>;
    },
  ) {}

  async resolve(
    tenantId: string,
    schoolId: string,
  ): Promise<SchoolBillingScope> {
    const facts = await this.facts.resolve(tenantId, schoolId);
    const result = await this.sql.query<{ country_code: string }>(
      `SELECT country_code FROM public.tenant_country_profile_selections
       WHERE tenant_id=$1 AND organization_id=$2 AND effective_from <= now()
       ORDER BY effective_from DESC LIMIT 1`,
      [tenantId, schoolId],
    );
    const country = result.rows[0]?.country_code;
    if (!country) refuse('BILLING_SCHOOL_COUNTRY_UNRECORDED');
    return { ...facts, country };
  }
}
