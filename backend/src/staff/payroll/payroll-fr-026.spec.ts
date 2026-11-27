import { HttpException } from '@nestjs/common';
import {
  createPayrollFixture,
  createRunDto,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';

async function refusalOf(fn: () => unknown): Promise<Record<string, unknown>> {
  try {
    await fn();
  } catch (err) {
    if (err instanceof HttpException) {
      return { status: err.getStatus(), ...(err.getResponse() as object) };
    }
    throw err;
  }
  throw new Error('expected a refusal');
}

describe('calculation refuses missing or expired rule provenance (FR-026)', () => {
  let f: PayrollFixture;

  beforeEach(async () => {
    f = await createPayrollFixture();
  });

  afterEach(() => f.restoreEnv());

  it('FR-026: BP-PAYROLL-POLICY-AC-001 refuses an expired rule set, names it and exposes manual recovery, with no run created', async () => {
    const dto = createRunDto();
    // The fixture rule set ends 2026-12-31; a 2027 pay period finds it expired.
    const expired = {
      ...dto,
      periodStart: '2027-11-01',
      periodEnd: '2027-11-30',
    };

    expect(
      await refusalOf(() => f.controller.createRun(f.req(PREPARER), expired)),
    ).toMatchObject({
      status: 422,
      code: 'payroll.rule_set_unavailable',
      manualRecovery: 'MANUAL_PAYROLL_FALLBACK',
      gaps: [expect.objectContaining({ ruleSetId: 'rs-za-2026' })],
    });
  });

  it('FR-026: BP-PAYROLL-POLICY-AC-001 refuses a rule set with missing provenance and names the missing input', async () => {
    const dto = createRunDto();
    const unprovenanced = {
      ...dto,
      ruleSets: dto.ruleSets.map((r) => ({ ...r, provenanceRef: null })),
    } as typeof dto;

    expect(
      await refusalOf(() =>
        f.controller.createRun(f.req(PREPARER), unprovenanced),
      ),
    ).toMatchObject({
      status: 422,
      code: 'payroll.rule_set_unavailable',
      gaps: [
        expect.objectContaining({
          reason: 'PROVENANCE_MISSING',
          ruleSetId: 'rs-za-2026',
        }),
      ],
      manualRecovery: 'MANUAL_PAYROLL_FALLBACK',
    });
  });

  it('FR-026: BP-PAYROLL-POLICY-AC-001 control: complete, current, approved provenance is not refused', async () => {
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    expect(run).toMatchObject({ status: 'FROZEN', version: 1 });
  });
});
