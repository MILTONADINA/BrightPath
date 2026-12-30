import type { BillingDatabase } from './billing-database';
import type { ActiveStudentCountPort } from './billing-period.ports';
import type { CountSnapshot, SchoolBillingScope } from './billing-period.types';
import { refuse } from './billing-period.types';
import { instant } from './billing-period-policy.helper';
import { LEARNER_COUNT_SQL } from './billing-learner-count.sql';

interface Row {
  school: boolean;
  counted: number;
  digest: string;
  unsettled: boolean;
}

/** BOR-1: the billed count, read from the enrolment rows of one school. */
export class EnrolmentStoreLearnerCount implements ActiveStudentCountPort {
  constructor(private readonly db: BillingDatabase) {}

  async count(
    scope: Pick<SchoolBillingScope, 'tenantId' | 'schoolId'>,
    cutoff: string,
  ): Promise<CountSnapshot> {
    const day = instant(cutoff).toISOString().slice(0, 10);
    const { rows } = await this.db.transaction((sql) =>
      sql.query<Row & Record<string, unknown>>(LEARNER_COUNT_SQL, [
        scope.tenantId,
        scope.schoolId,
        day,
      ]),
    );
    const [row] = rows;
    if (!row?.school) refuse('BILLING_SCOPE_MISMATCH');
    if (row.unsettled) refuse('BILLING_ENROLMENT_UNSETTLED');
    return {
      count: row.counted,
      cutoff,
      sourceVersion: 'enrolment-store-v1',
      evidenceRef: `learner-set:${row.digest}`,
    };
  }
}
