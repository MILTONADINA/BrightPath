/**
 * The write-scope guard's membership branch on a double. The route itself is
 * proved on the whole migration chain by withdrawal-route.repo-contract.test.ts.
 */
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { EnrollmentWriteScopeGuard } from '../enrollments/enrollment-write-scope.guard';
import { prismaDouble } from './enrolment-read-fake.spec-helper';

const ID = '11111111-1111-4111-8111-111111111111';

function harness(found = true) {
  const fakes = {
    enrolment_memberships: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          found ? { id: ID, organization_id: 'o1', learner_id: 'l1' } : null,
        ),
    },
    student_enrollments: { count: jest.fn().mockResolvedValue(0) },
    students: { count: jest.fn().mockResolvedValue(1) },
  };
  const guard = new EnrollmentWriteScopeGuard(prismaDouble(fakes));
  class Controller {}
  const can = (handler: () => void) => {
    const context = new ExecutionContextHost(
      [
        {
          params: { id: ID },
          user: { sub: 'a1', tenant_id: 't1' },
          organizationScope: { tenantWide: false, organizationIds: ['o1'] },
        },
      ],
      Controller,
      handler,
    );
    return guard.canActivate(context);
  };
  return { fakes, can };
}

const withdraw = () => undefined;
const update = () => undefined;

describe('FR-016 write-scope guard, membership ids', () => {
  it('AC4 the withdraw handler admits a membership of the tenant and school', async () => {
    const h = harness();
    await expect(h.can(withdraw)).resolves.toBe(true);
    expect(h.fakes.enrolment_memberships.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: ID, tenant_id: 't1', organization_id: { in: ['o1'] } },
      }),
    );
  });

  it('AC4 no other handler and no unknown id is admitted', async () => {
    const other = harness();
    await expect(other.can(update)).rejects.toMatchObject({ status: 404 });
    expect(other.fakes.enrolment_memberships.findFirst).not.toHaveBeenCalled();
    await expect(harness(false).can(withdraw)).rejects.toMatchObject({
      status: 404,
    });
  });
});
