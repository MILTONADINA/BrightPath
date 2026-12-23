import {
  ExecutionContext,
  ForbiddenException,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { lastValueFrom, of, throwError } from 'rxjs';
import {
  PAYROLL_SANDBOX_EVIDENCE_KEY,
  sandboxEvidenceSignature,
} from './payroll-evidence';
import { PayrollLogInterceptor } from './payroll-log.interceptor';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  EMP1_USER,
  EMP2_USER,
  INITIATE_BODY,
  PAYROLL_ENV,
  PayrollFixture,
  PREPARER,
  RECOVERY,
  TENANT,
} from './payroll-test-fixture';
import { refusalOf } from './payroll-rows.spec-helper';

const SIGNER = 'sandbox-test-key';
const batch = (
  environment: 'SANDBOX' | 'LIVE' = 'SANDBOX',
  key: string = SIGNER,
) => ({
  batchId: 'batch-rows-029',
  evidenceRef: 'bank-ack-rows-029',
  environment,
  signature: sandboxEvidenceSignature(key, {
    batchId: 'batch-rows-029',
    evidenceRef: 'bank-ack-rows-029',
    environment,
  }),
});

describe('feature 29 requirement rows FR-023..FR-030', () => {
  let f: PayrollFixture;
  let runId: string;
  beforeEach(async () => {
    f = await createPayrollFixture();
    runId = (await f.controller.createRun(f.req(PREPARER), createRunDto()))
      .runId;
    await f.controller.calculate(f.req(PREPARER), runId);
  });
  afterEach(() => f.restoreEnv());

  it('BP-PAYROLL-PAYSLIP-ISSUE-001 FR-023: the payslip is a content-addressed minimum-data projection of the approved version, visible only to its employee and payroll roles', async () => {
    expect(
      (
        await refusalOf(() =>
          f.payslips.payslip(
            f.req(EMP1_USER),
            runId,
            'e1111111-1111-4111-8111-111111111111',
          ),
        )
      ).status,
    ).toBe(404);
    const { approval } = await f.controller.approve(f.req(APPROVER), runId);
    const slip = await f.payslips.payslip(
      f.req(EMP1_USER),
      runId,
      'e1111111-1111-4111-8111-111111111111',
    );
    expect(slip).toMatchObject({
      employeeId: 'e1111111-1111-4111-8111-111111111111',
      runVersion: 1,
      currency: 'ZAR',
      calculationDigest: approval.calculationDigest,
    });
    expect(slip.contentDigest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(Object.keys(slip).sort()).toEqual([
      'calculationDigest',
      'contentDigest',
      'currency',
      'employeeId',
      'kind',
      'lines',
      'runId',
      'runVersion',
    ]);
    const text = JSON.stringify(slip);
    expect(text).not.toContain('payee-acct');
    expect(text).not.toContain('e2222222-2222-4222-8222-222222222222');
    // An authorized payroll role reads it; the other employee and the preparer do not.
    expect(
      (
        await f.payslips.payslip(
          f.req(APPROVER),
          runId,
          'e1111111-1111-4111-8111-111111111111',
        )
      ).contentDigest,
    ).toBe(slip.contentDigest);
    for (const principal of [EMP2_USER, PREPARER, RECOVERY]) {
      expect(
        await refusalOf(() =>
          f.payslips.payslip(
            f.req(principal),
            runId,
            'e1111111-1111-4111-8111-111111111111',
          ),
        ),
      ).toEqual({ status: 404, code: 'NOT_FOUND' });
    }
  });

  it('BP-PAYROLL-PAYSLIP-ISSUE-001 FR-024: a payslip never claims initiation or settlement, and approval alone does not expose it to an unrelated employee', async () => {
    await f.controller.approve(f.req(APPROVER), runId);
    await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      INITIATE_BODY,
    );
    await f.controller.acceptBatch(f.req(APPROVER), runId, batch());
    const slip = await f.payslips.payslip(
      f.req(EMP1_USER),
      runId,
      'e1111111-1111-4111-8111-111111111111',
    );
    const text = JSON.stringify(slip).toLowerCase();
    for (const claim of ['settle', 'initiat', 'accepted', 'paid']) {
      expect(text).not.toContain(claim);
    }
    expect(
      await refusalOf(() =>
        f.payslips.payslip(
          f.req(EMP2_USER),
          runId,
          'e1111111-1111-4111-8111-111111111111',
        ),
      ),
    ).toEqual({ status: 404, code: 'NOT_FOUND' });
    // A source change invalidating approval withdraws the payslip altogether.
    await f.controller.sourceChange(f.req(PREPARER), runId, {
      members: createRunDto().members.map((m) =>
        m.employeeId === 'e1111111-1111-4111-8111-111111111111'
          ? { ...m, base: { amount: '1200.00', currency: 'ZAR' } }
          : m,
      ),
    });
    expect(
      (
        await refusalOf(() =>
          f.payslips.payslip(
            f.req(EMP1_USER),
            runId,
            'e1111111-1111-4111-8111-111111111111',
          ),
        )
      ).status,
    ).toBe(404);
  });

  it('BP-PAYROLL-POLICY-001 FR-025: payroll stays disabled without an approved profile and country rule set', async () => {
    const disabled = { status: 403, code: 'RELEASE.OPERATION.DISABLED' };
    for (const env of [
      { ...PAYROLL_ENV, PAYROLL_ENABLED: undefined },
      { ...PAYROLL_ENV, PAYROLL_APPROVED_PROFILE_REF: undefined },
    ]) {
      const g = await createPayrollFixture(env);
      try {
        expect(
          await refusalOf(() =>
            g.controller.createRun(g.req(PREPARER), createRunDto()),
          ),
        ).toEqual(disabled);
        expect(g.db.__tables.payroll_runs).toEqual([]);
      } finally {
        g.restoreEnv();
      }
    }
    // Enabled, but no rule set for the employer country: still unavailable.
    expect(
      await refusalOf(() =>
        f.controller.createRun(f.req(PREPARER), {
          ...createRunDto({ start: '2026-12-01', end: '2026-12-31' }),
          countryCode: 'KE',
          currency: 'KES',
        }),
      ),
    ).toEqual({ status: 422, code: 'payroll.rule_set_unavailable' });
  });

  it('BP-PAYROLL-POLICY-001 FR-026: expired or provenance-less rules refuse an authoritative run, name the gap and expose manual recovery', async () => {
    const dto = createRunDto({ start: '2027-11-01', end: '2027-11-30' });
    let expired: unknown;
    try {
      await f.controller.createRun(f.req(PREPARER), dto);
    } catch (e) {
      expired = (e as { getResponse: () => unknown }).getResponse();
    }
    expect(expired).toMatchObject({
      code: 'payroll.rule_set_unavailable',
      manualRecovery: 'MANUAL_PAYROLL_FALLBACK',
      gaps: [expect.objectContaining({ ruleSetId: 'rs-za-2026' })],
    });
    const base = createRunDto({ start: '2026-12-01', end: '2026-12-31' });
    let missing: unknown;
    try {
      await f.controller.createRun(f.req(PREPARER), {
        ...base,
        ruleSets: base.ruleSets.map((r) => ({ ...r, provenanceRef: null })),
      } as typeof base);
    } catch (e) {
      missing = (e as { getResponse: () => unknown }).getResponse();
    }
    expect(missing).toMatchObject({
      manualRecovery: 'MANUAL_PAYROLL_FALLBACK',
      gaps: [expect.objectContaining({ reason: 'PROVENANCE_MISSING' })],
    });
    // Only the original run exists: no run was created by either refusal.
    expect(f.db.__tables.payroll_runs).toHaveLength(1);
  });

  it('BP-PAYROLL-PRIVACY-001 FR-027: bank data is sealed at rest and the payroll log line carries no pay or bank values', async () => {
    await f.controller.approve(f.req(APPROVER), runId);
    await f.exports.generateBankFile(f.actor(APPROVER), runId);
    // D29-NOPAYEE-001: no bank data is stored; the file itself is sealed.
    expect(f.db.__tables.payroll_payee_accounts).toHaveLength(0);
    const sealed = String(f.db.__tables.payroll_exports[0].sealed_content);
    expect(sealed).toMatch(/^enc:v1:/);
    expect(sealed).not.toContain('e1111111-1111-4111-8111-111111111111');

    const lines: string[] = [];
    const spy = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation((m: unknown) => void lines.push(String(m)));
    try {
      const interceptor = new PayrollLogInterceptor();
      const ctx = {
        switchToHttp: () => ({
          getRequest: () => ({
            params: { runId },
            headers: { 'x-correlation-id': 'corr-rows' },
            body: { base: '1000.00', account: 'payee-acct-emp-1-7777' },
          }),
        }),
        getClass: () => ({ name: 'PayrollController' }),
        getHandler: () => ({ name: 'approve' }),
      } as unknown as ExecutionContext;
      await lastValueFrom(
        interceptor.intercept(ctx, { handle: () => of({ net: '895.00' }) }),
      );
      await lastValueFrom(
        interceptor.intercept(ctx, {
          handle: () =>
            throwError(
              () =>
                new ForbiddenException({ code: 'payroll.capability_missing' }),
            ),
        }),
      ).catch(() => undefined);
    } finally {
      spy.mockRestore();
    }
    const text = lines.join('\n');
    expect(lines).toHaveLength(2);
    expect(text).toContain('PayrollController.approve');
    expect(text).toContain('REFUSED:payroll.capability_missing');
    expect(text).toContain('corr-rows');
    for (const leaked of ['1000.00', '895.00', 'payee-acct']) {
      expect(text).not.toContain(leaked);
    }
  });

  it('BP-PAYROLL-PRIVACY-001 FR-028: aggregates are suppressed for small cohorts and denied for another purpose or tenant', async () => {
    const withThreshold = async (min: string) => {
      const g = await createPayrollFixture({
        ...PAYROLL_ENV,
        PAYROLL_DISCLOSURE_MIN_COHORT: min,
      });
      const run = await g.controller.createRun(g.req(PREPARER), createRunDto());
      await g.controller.calculate(g.req(PREPARER), run.runId);
      return { g, id: run.runId };
    };
    const small = await withThreshold('3');
    try {
      expect(
        await small.g.aggregates.aggregate(small.g.req(APPROVER), small.id, {
          purpose: 'payroll',
        }),
      ).toEqual({ status: 'SUPPRESSED', reason: 'SMALL_COHORT' });
    } finally {
      small.g.restoreEnv();
    }
    const ok = await withThreshold('2');
    try {
      const out = await ok.g.aggregates.aggregate(ok.g.req(APPROVER), ok.id, {
        purpose: 'payroll',
      });
      expect(out).toMatchObject({ status: 'OK', employeeCount: 2 });
      expect(JSON.stringify(out)).not.toContain(
        'e1111111-1111-4111-8111-111111111111',
      );
      expect(
        await refusalOf(() =>
          ok.g.aggregates.aggregate(ok.g.req(APPROVER), ok.id, {
            purpose: 'reporting',
          }),
        ),
      ).toEqual({ status: 403, code: 'payroll.aggregate_denied' });
      await expect(
        ok.g.aggregates.aggregate(
          ok.g.req(APPROVER, `${TENANT}-other`),
          ok.id,
          {
            purpose: 'payroll',
          },
        ),
      ).rejects.toThrow(NotFoundException);
    } finally {
      ok.g.restoreEnv();
    }
    // With no approved threshold the aggregate refuses instead of defaulting.
    await expect(
      f.aggregates.aggregate(f.req(APPROVER), runId, { purpose: 'payroll' }),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  async function initiated() {
    await f.controller.approve(f.req(APPROVER), runId);
    await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      INITIATE_BODY,
    );
  }
  const accepted = async () =>
    (await f.controller.paymentSummary(f.req(APPROVER), runId)).currencies.map(
      (c) => c.accepted,
    );

  it('BP-PAYROLL-PROVIDER-ACCEPT-001 FR-029: acceptance is recorded only from authenticated evidence of the right environment', async () => {
    await initiated();
    for (const body of [
      { ...batch(), signature: '' },
      { ...batch(), signature: 'deadbeef' },
      batch('SANDBOX', 'other-key'),
      batch('LIVE'),
    ]) {
      expect(
        (
          await refusalOf(() =>
            f.controller.acceptBatch(f.req(APPROVER), runId, body),
          )
        ).status,
      ).toBe(422);
    }
    expect(await accepted()).toEqual(['0.00']);
    const summary = await f.controller.acceptBatch(
      f.req(APPROVER),
      runId,
      batch(),
    );
    expect(summary.instructions.every((i) => i.state === 'ACCEPTED')).toBe(
      true,
    );
    expect(await accepted()).toEqual(['2690.00']);
  });

  it('BP-PAYROLL-PROVIDER-ACCEPT-001 FR-030: accepted instructions stay distinct from settled value, and a replay records nothing new', async () => {
    await initiated();
    await f.controller.acceptBatch(f.req(APPROVER), runId, batch());
    const before = f.db.__tables.payroll_instruction_facts.length;
    const again = await f.controller.acceptBatch(
      f.req(APPROVER),
      runId,
      batch(),
    );
    expect(f.db.__tables.payroll_instruction_facts).toHaveLength(before);
    expect(again.currencies).toEqual([
      {
        currency: 'ZAR',
        instructed: '2690.00',
        accepted: '2690.00',
        settled: '0.00',
      },
    ]);
    expect(f.db.__tables.payroll_settlements).toHaveLength(0);
    // Without evidence-signing configuration nothing authenticates in a fresh fixture.
    const g = await createPayrollFixture({
      ...PAYROLL_ENV,
      [PAYROLL_SANDBOX_EVIDENCE_KEY]: undefined,
    });
    try {
      const run = await g.controller.createRun(g.req(PREPARER), createRunDto());
      await g.controller.calculate(g.req(PREPARER), run.runId);
      await g.controller.approve(g.req(APPROVER), run.runId);
      await g.controller.createInstructions(
        g.req(APPROVER),
        run.runId,
        INITIATE_BODY,
      );
      expect(
        (
          await refusalOf(() =>
            g.controller.acceptBatch(g.req(APPROVER), run.runId, batch()),
          )
        ).status,
      ).toBe(422);
    } finally {
      g.restoreEnv();
    }
  });
});
