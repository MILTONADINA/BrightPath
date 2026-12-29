/**
 * D29-APPROVER (BP-PAYROLL-APPROVAL-001, BM-018): who approves a payroll run is
 * a stored school nomination, never a field of the run request.
 */
import { HttpException, ValidationPipe } from '@nestjs/common';
import { PayrollRunCreateDto } from '../dto/payroll.dto';
import { world } from '../../approver-grants/approver-grants.spec-helper';
import {
  at,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  FOREIGN,
} from '../../approver-grants/approver-grants.spec-helper';
import { approverOperation } from '../../approver-grants/approver-families';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { PayrollApprovalService } from './payroll-approval.service';
import { PayrollCorrectionService } from './payroll-correction.service';
import {
  createPayrollFixture,
  createRunDto,
  runRequest,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';

const FAMILY = 'payroll.run_approval';

async function refusalOf(fn: () => unknown): Promise<string | undefined> {
  try {
    await fn();
  } catch (error) {
    if (error instanceof HttpException)
      return (error.getResponse() as { code?: string }).code;
    throw error;
  }
  return 'ADMITTED';
}

describe('D29-APPROVER: the run request names no authority', () => {
  let f: PayrollFixture;
  afterEach(() => f?.restoreEnv());

  async function runNaming(principalId: string, capability: string) {
    f = await createPayrollFixture();
    const dto = {
      ...createRunDto(),
      grants: [{ principalId, capabilities: [capability] }],
    };
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    await f.controller.calculate(f.req(PREPARER), run.runId);
    return run.runId;
  }

  it('[D29-APPROVER] a body-named approver who holds no nomination is refused', async () => {
    const runId = await runNaming('body-named', 'payroll.approve');
    expect(
      await refusalOf(() => f.controller.approve(f.req('body-named'), runId)),
    ).toBe('APPROVER_NOT_NAMED');
  });

  it('[D29-APPROVER] a body-named exporter is refused', async () => {
    const runId = await runNaming('body-named', 'payroll.export');
    await f.controller.approve(f.req('appr-1'), runId);
    expect(
      await refusalOf(() =>
        f.exports.generateBankFile(f.actor('body-named'), runId),
      ),
    ).toBe('payroll.capability_missing');
  });
});

describe('D29-APPROVER: the wire request carries no authority', () => {
  it('[D29-APPROVER] a request naming grants is refused as an unknown field', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const refused = pipe.transform(
      {
        ...runRequest(createRunDto()),
        grants: [
          { principalId: 'body-named', capabilities: ['payroll.approve'] },
        ],
      },
      { type: 'body', metatype: PayrollRunCreateDto },
    );
    await expect(refused).rejects.toMatchObject({
      status: 400,
      response: { message: ['property grants should not exist'] },
    });
  });
});

/** The real nomination check over its own stored rows. */
function approval(school = SCHOOL, preparerId = OTHER) {
  const nominations = world();
  const named = new NamedApproverService(nominations.prisma, {
    user: { tenant_id: TENANT },
  });
  const run = {
    id: 'run-1',
    tenantId: TENANT,
    organizationId: school,
    preparerId,
    status: 'CALCULATED',
    snapshot: { version: 1, cohortDigest: 'sha256:cohort' },
    calculation: { contentDigest: 'sha256:calculation' },
    approvals: [],
    versions: [],
    separationRequired: true,
  };
  const written: unknown[] = [];
  const store = {
    find: () => Promise.resolve(run),
    put: async (
      next: unknown,
      _actor: string,
      authorize?: (tx: never) => Promise<void>,
    ) => {
      await nominations.db.$transaction(async (tx) => {
        await authorize?.(tx as never);
        written.push(next);
      });
      return next;
    },
  };
  const profiles = {
    current: () => ({ payrollEnabled: true, separationOfDuties: true }),
  };
  const service = new PayrollApprovalService(
    store as never,
    profiles as never,
    named,
  );
  const actor = {
    tenantId: TENANT,
    principalId: PERSON,
    organizationScope: {
      tenantWide: false,
      organizationIds: [SCHOOL, SIBLING],
    },
    stepUpAt: new Date().toISOString(),
  };
  const name = (row: Record<string, unknown> = {}) =>
    nominations.nominated({
      operations: [approverOperation(FAMILY)],
      ...row,
    });
  const approve = () =>
    refusalOf(() => service.approve(actor as never, run.id));
  return { nominations, name, approve, written };
}

describe('D29-APPROVER: the stored nomination decides', () => {
  it('[D29-APPROVER] a person the school named approves its run', async () => {
    const a = approval();
    a.name();
    expect(await a.approve()).toBe('ADMITTED');
    expect(a.written).toHaveLength(1);
  });

  it.each([
    ['holds no nomination', null],
    ['is named at the sibling school only', { organization_id: SIBLING }],
    ['is named in another tenant', { tenant_id: FOREIGN }],
    [
      'had a nomination that ended',
      { effective_from: at(-2), effective_to: at(-1) },
    ],
    [
      'is named for another family',
      { operations: [approverOperation('employment.assignments')] },
    ],
  ])('[D29-APPROVER] a person who %s is refused', async (_why, row) => {
    const a = approval();
    if (row) a.name(row);
    expect(await a.approve()).toMatch(/^APPROVER_NOT_NAMED/);
    expect(a.written).toHaveLength(0);
  });

  it('[D29-APPROVER] a nomination revoked before the write records nothing', async () => {
    const a = approval();
    const row = a.name();
    const outside = a.nominations.db.$transaction;
    a.nominations.db.$transaction = ((fn: never) => {
      a.nominations.db.access_grant_revocations.rows.push({
        id: 'rev-1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        grant_id: row.id,
        effective_at: at(-1),
      });
      return outside(fn);
    }) as never;
    expect(await a.approve()).toMatch(/^APPROVER_NOT_NAMED/);
    expect(a.written).toHaveLength(0);
  });

  it('[D29-APPROVER] a named preparer cannot approve their own run', async () => {
    const a = approval(SCHOOL, PERSON.toUpperCase());
    a.name();
    expect(await a.approve()).toBe('payroll.self_approval_denied');
    expect(a.written).toHaveLength(0);
  });

  it('[D29-APPROVER] a correction is approved only by a named person', async () => {
    const nominations = world();
    const named = new NamedApproverService(nominations.prisma, {
      user: { tenant_id: TENANT },
    });
    const service = new PayrollCorrectionService(
      {
        find: () =>
          Promise.resolve({
            id: 'run-1',
            tenantId: TENANT,
            organizationId: SCHOOL,
            versions: [],
          }),
      } as never,
      { current: () => ({ payrollEnabled: true }) } as never,
      named,
    );
    const actor = {
      tenantId: TENANT,
      principalId: PERSON,
      organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
      stepUpAt: new Date().toISOString(),
    };
    expect(
      await refusalOf(() =>
        service.approveCorrection(actor as never, 'run-1', 'correction-1'),
      ),
    ).toMatch(/^APPROVER_NOT_NAMED/);
  });
});
