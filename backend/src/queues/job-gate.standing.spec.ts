import { SchoolStanding } from '../school-standing/school-standing.service';
import {
  account,
  scope,
} from '../tenancy-lifecycle/trial-lifecycle.spec-helper';
import { gatherGateFacts } from './job-gate.helper';
import { QUEUE_NAMES } from './queue.constants';

const ended = account().endsAt;
const job = {
  id: 'job',
  queue: QUEUE_NAMES.EMAIL,
  tenant_id: scope.tenantId,
  organization_id: null,
  actor_user_id: null,
};

function standing(at: Date, admitted = true, row: object | null = account()) {
  return new SchoolStanding(
    {
      $queryRaw: ((statement: { text?: string }) =>
        Promise.resolve(
          !row
            ? []
            : String(statement.text).includes('SELECT school_id')
              ? [{ school_id: scope.schoolId }]
              : [row],
        )) as never,
    },
    {
      assertPractice: () => {
        if (!admitted) throw new Error('not practice');
      },
    },
    { now: () => at },
  );
}

/** The subscription row of a school that paid once; null during a trial. */
const open = async (subscription: object | null, held?: SchoolStanding) =>
  (
    await gatherGateFacts(
      {
        tenants: {
          findFirst: () => Promise.resolve({ id: scope.tenantId }),
        },
        tenant_subscription: {
          findUnique: () => Promise.resolve(subscription),
        },
      } as never,
      job,
      new Date(),
      held,
    )
  ).entitlementOpen;

describe('INV-AUTHZ-559 queued jobs follow the school standing', () => {
  const lapsed = { status: 'active', current_period_end: null };

  it('runs a job of a school in its trial, which has no subscription', async () => {
    await expect(open(null, standing(account().startsAt))).resolves.toBe(true);
  });

  it('blocks a read-only school whatever its subscription row says', async () => {
    await expect(open(null, standing(ended))).resolves.toBe(false);
    await expect(open(lapsed, standing(ended))).resolves.toBe(false);
  });

  it.each([
    ['without a trial record', standing(ended, true, null)],
    ['outside a practice runtime', standing(ended, false)],
    ['with no standing bound', undefined],
  ])('keeps the subscription rule %s', async (_name, held) => {
    await expect(open(lapsed, held)).resolves.toBe(true);
    await expect(open(null, held)).resolves.toBe(false);
  });
});
