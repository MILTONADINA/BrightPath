import { ExecutionContext, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { ThrottlerException } from '@nestjs/throttler';
import { PostgresThrottlerStorage } from '../../cache/postgres-throttler.storage';
import { PrismaService } from '../../prisma/prisma.service';
import { PayrollController } from '../payroll.controller';
import { PayrollExportController } from '../payroll.export.controller';
import { StaffModule } from '../staff.module';
import { PAYROLL_REGISTER_CELLS } from './payroll-register-cells.generated';
import {
  activationBlockers,
  PAYROLL_AC_CELLS,
  PAYROLL_APPLICABILITY_CELL,
  payrollRegisterBlockers,
} from './payroll-register-gate';
import { PayrollProfileService } from './payroll-profile';
import {
  PAYROLL_PRINCIPAL_COUNTER,
  PayrollPrincipalLimitGuard,
} from './payroll-principal-limit';
import { PayrollStepUpGuard } from './payroll-step-up';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  INITIATE_BODY,
  memoryPrincipalCounter,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';
import { refusalOf } from './payroll-rows.spec-helper';

const OWNED_ROWS = [
  'BP-PAYROLL-APPROVAL-001',
  'BP-PAYROLL-BANK-EXPORT-001',
  'BP-PAYROLL-COHORT-001',
  'BP-PAYROLL-CORRECTION-001',
  'BP-PAYROLL-DOCUMENT-001',
  'BP-PAYROLL-EXACT-LINE-001',
  'BP-PAYROLL-INPUT-VALIDATION-001',
  'BP-PAYROLL-PAYMENT-INITIATE-001',
  'BP-PAYROLL-PAYMENT-RECONCILE-001',
  'BP-PAYROLL-PAYMENT-RETURN-001',
  'BP-PAYROLL-PAYMENT-SETTLE-001',
  'BP-PAYROLL-PAYSLIP-ISSUE-001',
  'BP-PAYROLL-POLICY-001',
  'BP-PAYROLL-PRIVACY-001',
  'BP-PAYROLL-PROVIDER-ACCEPT-001',
];

const handlerContext = (
  handler: object,
  principal: string,
  tenant = 'tenant-a',
) =>
  ({
    getHandler: () => handler,
    switchToHttp: () => ({
      getRequest: () => ({ user: { sub: principal, tenant_id: tenant } }),
    }),
  }) as unknown as ExecutionContext;

describe('feature 29 requirement rows FR-031..FR-032', () => {
  let f: PayrollFixture;
  afterEach(() => f?.restoreEnv());

  it('BP-PAYROLL-* BP-GLOBAL-AC-013 FR-031: every owned row has AC-001..012 PENDING and 013 APPLIES, PENDING blocks activation, and the AC-002/003/004 behaviours hold', async () => {
    for (const id of OWNED_ROWS) {
      const row = PAYROLL_REGISTER_CELLS.find((r) => r.requirement_id === id);
      if (!row) throw new Error(`register row missing for ${id}`);
      for (const cell of PAYROLL_AC_CELLS)
        expect(row.cells[cell]).toBe('PENDING');
      expect(row.cells[PAYROLL_APPLICABILITY_CELL]).toBe('APPLIES');
      expect(activationBlockers(row.cells)).toEqual([...PAYROLL_AC_CELLS]);
    }
    expect(payrollRegisterBlockers()).toContain(
      'BP-PAYROLL-APPROVAL-001:BP_GLOBAL_AC_001',
    );
    // Production refuses activation while any cell is PENDING.
    const keys = [
      'PAYROLL_ENABLED',
      'PAYROLL_APPROVED_PROFILE_REF',
      'VERCEL_ENV',
    ];
    const saved = keys.map((k) => process.env[k]);
    process.env.PAYROLL_ENABLED = 'true';
    process.env.PAYROLL_APPROVED_PROFILE_REF = 'profile:sandbox@v1';
    process.env.VERCEL_ENV = 'production';
    try {
      expect(() => new PayrollProfileService().current()).toThrow(
        ServiceUnavailableException,
      );
    } finally {
      keys.forEach((k, i) => {
        if (saved[i] === undefined) delete process.env[k];
        else process.env[k] = saved[i];
      });
    }

    // AC-002: malicious input is refused with no partial effect.
    f = await createPayrollFixture();
    const dto = createRunDto();
    const bad = await f.controller.createRun(f.req(PREPARER), {
      ...dto,
      members: dto.members.map((m) =>
        m.employeeId === 'e1111111-1111-4111-8111-111111111111'
          ? { ...m, base: { amount: '-1.00', currency: 'ZAR' } }
          : m,
      ),
    });
    expect(
      (
        await refusalOf(() =>
          f.controller.calculate(f.req(PREPARER), bad.runId),
        )
      ).code,
    ).toBe('payroll.input_invalid');
    expect(f.db.__tables.payroll_calculations).toEqual([]);
    expect(f.db.__tables.payroll_lines).toEqual([]);

    // AC-003: another tenant never sees the run.
    expect(
      (
        await refusalOf(() =>
          f.controller.approve(f.req(APPROVER, 'tenant-b'), bad.runId),
        )
      ).status,
    ).toBeGreaterThanOrEqual(403);
    // AC-004: one intent id replays to one instruction set.
    const ok = await f.controller.createRun(
      f.req(PREPARER),
      createRunDto({ start: '2026-12-01', end: '2026-12-31' }),
    );
    await f.controller.calculate(f.req(PREPARER), ok.runId);
    await f.controller.approve(f.req(APPROVER), ok.runId);
    await f.controller.approve(f.req(APPROVER), ok.runId);
    expect(
      f.db.__tables.payroll_approvals.filter((a) => a.run_id === ok.runId),
    ).toHaveLength(1);
    await f.controller.createInstructions(
      f.req(APPROVER),
      ok.runId,
      INITIATE_BODY,
    );
    await f.controller.createInstructions(
      f.req(APPROVER),
      ok.runId,
      INITIATE_BODY,
    );
    expect(
      f.db.__tables.payroll_instructions.filter((i) => i.run_id === ok.runId),
    ).toHaveLength(2);
  });

  it('BP-PAYROLL-PAYMENT-INITIATE-001 BP-PAYROLL-BANK-EXPORT-001 BP-PAYROLL-APPROVAL-001 FR-032: approval, export and initiation need a fresh step-up and a per-principal hourly limit on the shared throttler', async () => {
    f = await createPayrollFixture();
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    await f.controller.calculate(f.req(PREPARER), run.runId);
    const stale = (principal: string) => ({
      ...f.actor(principal),
      stepUpAt: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
    });
    const none = { ...f.actor(APPROVER), stepUpAt: undefined };

    // Services refuse a stale or absent step-up even without the route guard.
    const approvals = f.db.__tables.payroll_approvals.length;
    for (const actor of [stale(APPROVER), none]) {
      expect(
        (
          await refusalOf(() =>
            f.controller.approve(
              { ...f.req(APPROVER), payrollStepUpAt: actor.stepUpAt } as never,
              run.runId,
            ),
          )
        ).status,
      ).toBe(403);
    }
    expect(f.db.__tables.payroll_approvals).toHaveLength(approvals);
    await f.controller.approve(f.req(APPROVER), run.runId);
    expect(
      (
        await refusalOf(() =>
          f.exports.generateBankFile(stale(APPROVER), run.runId),
        )
      ).status,
    ).toBe(403);
    const meta = await f.exports.generateBankFile(f.actor(APPROVER), run.runId);
    expect(
      (
        await refusalOf(() =>
          f.exports.retrieveBankFile(
            stale(APPROVER),
            run.runId,
            meta.exportId,
            'payroll.bank_file',
          ),
        )
      ).status,
    ).toBe(403);
    expect(f.db.__tables.payroll_instructions).toHaveLength(0);

    // Routes carry the step-up guard and the matching per-principal limit.
    const limitOf = (proto: object, name: string) =>
      Reflect.getMetadata(
        'payroll:principal-limit',
        Reflect.get(proto, name) as object,
      );
    const guardsOf = (proto: object, name: string) =>
      (Reflect.getMetadata('__guards__', Reflect.get(proto, name) as object) ??
        []) as unknown[];
    expect(limitOf(PayrollController.prototype, 'approve')).toBe('approve');
    expect(limitOf(PayrollController.prototype, 'createInstructions')).toBe(
      'initiate',
    );
    expect(limitOf(PayrollExportController.prototype, 'generate')).toBe(
      'export',
    );
    expect(limitOf(PayrollExportController.prototype, 'retrieve')).toBe(
      'export',
    );
    for (const [proto, name] of [
      [PayrollController.prototype, 'approve'],
      [PayrollController.prototype, 'createInstructions'],
      [PayrollExportController.prototype, 'generate'],
      [PayrollExportController.prototype, 'retrieve'],
    ] as const) {
      expect(guardsOf(proto, name)).toContain(PayrollStepUpGuard);
    }

    // The real guard counts per tenant and principal: 10 approvals pass, the 11th is limited.
    const guard = new PayrollPrincipalLimitGuard(
      new Reflector(),
      new ConfigService(),
      memoryPrincipalCounter() as never,
    );
    const approveCtx = (p: string) =>
      handlerContext(
        Reflect.get(PayrollController.prototype, 'approve') as object,
        p,
      );
    for (let i = 0; i < 10; i += 1) {
      expect(await guard.canActivate(approveCtx(APPROVER))).toBe(true);
    }
    await expect(guard.canActivate(approveCtx(APPROVER))).rejects.toThrow(
      ThrottlerException,
    );
    expect(await guard.canActivate(approveCtx('appr-other'))).toBe(true);
    const initCtx = handlerContext(
      Reflect.get(PayrollController.prototype, 'createInstructions') as object,
      APPROVER,
    );
    for (let i = 0; i < 5; i += 1)
      expect(await guard.canActivate(initCtx)).toBe(true);
    await expect(guard.canActivate(initCtx)).rejects.toThrow(
      ThrottlerException,
    );

    // The production counter is the shared PostgresThrottlerStorage.
    const providers = Reflect.getMetadata('providers', StaffModule) as Array<{
      provide?: unknown;
      useFactory?: (p: PrismaService) => unknown;
    }>;
    const counter = providers.find(
      (p) => p.provide === PAYROLL_PRINCIPAL_COUNTER,
    );
    expect(counter?.useFactory?.({} as PrismaService)).toBeInstanceOf(
      PostgresThrottlerStorage,
    );
  });
});
