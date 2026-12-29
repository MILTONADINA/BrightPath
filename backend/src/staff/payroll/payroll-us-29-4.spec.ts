import {
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { type RoleScopedRequest } from '../../auth/roles.guard';
import { PAYROLL_EXPORT_NOTICE } from '../payroll.export.controller';
import { PAYROLL_PAYSLIP_NOTICE } from './payroll-payslip-issue.service';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  EMP1_USER,
  EMP2_USER,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';

const UNRELATED_USER = 'user-unrelated';
const OTHER_SCHOOL = '22222222-2222-4222-8222-222222222222';
const PURPOSE = 'payroll.bank_file';

function statusOf(error: unknown): number | null {
  return error instanceof HttpException ? error.getStatus() : null;
}

async function refusal(run: () => Promise<unknown>): Promise<unknown> {
  try {
    await run();
  } catch (error) {
    return error;
  }
  throw new Error('expected a refusal');
}

/**
 * US-29.4 (BP-PAYROLL-DOCUMENT-AC-001, BP-PAYROLL-PAYSLIP-ISSUE-AC-001,
 * BP-PAYROLL-BANK-EXPORT-AC-001) through the payslip and bank-export routes:
 * only the approved snapshot yields a scoped, content-addressed, sealed
 * document; reads are relationship-scoped with a non-disclosing 404; no
 * document marks a wage paid. Also FR-003, FR-004, FR-009 and FR-023.
 */
describe('US-29.4: payslips and bank exports are scoped durable documents, never proof of payment', () => {
  let f: PayrollFixture;
  let runId: string;

  beforeEach(async () => {
    f = await createPayrollFixture();
    runId = (await f.controller.createRun(f.req(PREPARER), createRunDto()))
      .runId;
    await f.controller.calculate(f.req(PREPARER), runId);
  });

  afterEach(() => f.restoreEnv());

  const approve = () => f.controller.approve(f.req(APPROVER), runId);
  const issue = (intentId = 'intent-payslips-01') =>
    f.documents.issue(f.req(APPROVER), runId, { intentId });
  const generate = (intentId = 'intent-export-01') =>
    f.bankExports.generate(f.req(APPROVER), runId, { intentId });

  describe('payslips (FR-009, FR-023)', () => {
    it('FR-023: an unapproved snapshot issues no payslip and writes nothing', async () => {
      const error = await refusal(() => issue());
      expect(statusOf(error)).toBe(409);
      expect(error).toMatchObject({ code: 'PAYROLL.PAYSLIP.NOT_ISSUABLE' });
      expect(f.db.__tables.payroll_payslips).toEqual([]);
    });

    it('FR-023: the approved snapshot issues one sealed payslip per employee; a replay issues nothing new', async () => {
      await approve();
      const first = await issue();
      expect(first).toMatchObject({
        runId,
        issued: 2,
        notice: PAYROLL_PAYSLIP_NOTICE,
      });
      const rows = f.db.__tables.payroll_payslips;
      expect(rows).toHaveLength(2);
      for (const row of rows) {
        expect(String(row.sealed_document)).toMatch(/^enc:v1:/);
        expect(String(row.sealed_document)).not.toContain(
          'e1111111-1111-4111-8111-111111111111',
        );
        expect(row.tenant_id).toBe('tenant-a');
        expect(typeof row.organization_id).toBe('string');
      }
      const again = await issue();
      expect(again.issued).toBe(0);
      expect(again.payslips.map((p) => p.payslipId)).toEqual(
        first.payslips.map((p) => p.payslipId),
      );
      expect(f.db.__tables.payroll_payslips).toHaveLength(2);
    });

    it('FR-009: the employee concerned reads their payslip; an unrelated employee gets the same 404 as a missing one', async () => {
      await approve();
      const issued = await issue();
      const own = issued.payslips.find(
        (p) => p.employeeId === 'e1111111-1111-4111-8111-111111111111',
      );
      if (!own)
        throw new Error('no payslip for e1111111-1111-4111-8111-111111111111');

      const mine = await f.documents.read(f.req(EMP1_USER), own.payslipId);
      expect(mine).toMatchObject({
        payslipId: own.payslipId,
        employeeId: 'e1111111-1111-4111-8111-111111111111',
        currency: 'ZAR',
        contentDigest: own.contentDigest,
        notice: PAYROLL_PAYSLIP_NOTICE,
      });
      // Never claims bank initiation or settlement: apart from the non-payment
      // notice, no field carries payment-status wording.
      const fields = Object.fromEntries(
        Object.entries(mine).filter(([key]) => key !== 'notice'),
      );
      expect(JSON.stringify(fields)).not.toMatch(
        /\b(paid|settled|initiated)\b/i,
      );

      const sibling = {
        ...f.req(EMP1_USER),
        organizationScope: {
          tenantWide: false,
          organizationIds: [OTHER_SCHOOL],
        },
      } as RoleScopedRequest;
      for (const probe of [
        () => f.documents.read(f.req(EMP2_USER), own.payslipId),
        () => f.documents.read(f.req(UNRELATED_USER), own.payslipId),
        () => f.documents.read(f.req(EMP1_USER, 'tenant-b'), own.payslipId),
        () => f.documents.read(sibling, own.payslipId),
        () =>
          f.documents.read(
            f.req(EMP1_USER),
            '00000000-0000-4000-8000-000000000000',
          ),
      ]) {
        await expect(probe()).rejects.toBeInstanceOf(NotFoundException);
      }
    });

    it('FR-023: "my payslips" lists only the caller\'s own approved payslips, without amounts', async () => {
      await approve();
      await issue();
      const mine = await f.documents.listMine(f.req(EMP1_USER), {});
      expect(mine.items).toHaveLength(1);
      expect(mine.items[0]).toMatchObject({
        runId,
        employeeId: 'e1111111-1111-4111-8111-111111111111',
      });
      expect(mine.nextCursor).toBeNull();
      expect(JSON.stringify(mine)).not.toContain('1000.00');
      expect(
        (await f.documents.listMine(f.req(UNRELATED_USER), {})).items,
      ).toEqual([]);
      expect(
        (await f.documents.listMine(f.req(EMP1_USER, 'tenant-b'), {})).items,
      ).toEqual([]);
    });

    it('FR-009: once the approval is no longer current the payslip is neither readable nor listed', async () => {
      await approve();
      const issued = await issue();
      const own = issued.payslips.find(
        (p) => p.employeeId === 'e1111111-1111-4111-8111-111111111111',
      );
      if (!own)
        throw new Error('no payslip for e1111111-1111-4111-8111-111111111111');
      const members = createRunDto().members;
      members[0].base.amount = '1100.00';
      await f.controller.sourceChange(f.req(PREPARER), runId, { members });
      await expect(
        f.documents.read(f.req(EMP1_USER), own.payslipId),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect((await f.documents.listMine(f.req(EMP1_USER), {})).items).toEqual(
        [],
      );
    });
  });

  describe('bank exports (FR-003, FR-004)', () => {
    it('FR-003: an unapproved snapshot produces no bank file', async () => {
      await expect(generate()).rejects.toBeInstanceOf(ConflictException);
      expect(f.db.__tables.payroll_exports).toEqual([]);
    });

    it('FR-003: generation binds the approved snapshot, is sealed at rest, replays by intent and never marks paid', async () => {
      await approve();
      const before = await f.runsRead.get(f.req(APPROVER), runId);
      const created = await generate();
      expect(created).toMatchObject({
        runId,
        purpose: PURPOSE,
        currency: 'ZAR',
        employeeCount: 2,
        fileRef: null,
        notice: PAYROLL_EXPORT_NOTICE,
      });
      expect(created.contentDigest).toMatch(/^sha256:/);
      const rows = f.db.__tables.payroll_exports;
      expect(rows).toHaveLength(1);
      expect(String(rows[0].sealed_content)).toMatch(/^enc:v1:/);
      expect(String(rows[0].sealed_content)).not.toContain('payee-acct');
      expect(rows[0].file_ref ?? null).toBeNull();

      const replay = await generate();
      expect(replay.exportId).toBe(created.exportId);
      expect(f.db.__tables.payroll_exports).toHaveLength(1);

      const after = await f.runsRead.get(f.req(APPROVER), runId);
      expect(after.status).toBe(before.status);
      expect(after.instructionCount).toBe(0);
      expect(f.db.__tables.payroll_instructions).toEqual([]);
    });

    it('FR-004: retrieval is a separate call that re-authorizes purpose and object and writes a receipt', async () => {
      await approve();
      const created = await generate();
      const audits = f.db.__tables.audit_logs.length;
      const file = await f.bankExports.retrieve(
        f.req(APPROVER),
        runId,
        created.exportId,
        {
          purpose: PURPOSE,
        },
      );
      expect(file).toMatchObject({
        exportId: created.exportId,
        contentDigest: created.contentDigest,
        fileRef: null,
        notice: PAYROLL_EXPORT_NOTICE,
      });
      expect(typeof file.bytes).toBe('string');
      expect(f.db.__tables.audit_logs.length).toBe(audits + 1);
      expect(JSON.stringify(f.db.__tables.audit_logs)).not.toContain(
        'payee-acct',
      );

      const wrongPurpose = await refusal(() =>
        f.bankExports.retrieve(f.req(APPROVER), runId, created.exportId, {
          purpose: 'payroll.tax_file',
        }),
      );
      expect(wrongPurpose).toBeInstanceOf(ForbiddenException);
      await expect(
        f.bankExports.retrieve(
          f.req(APPROVER),
          runId,
          '00000000-0000-4000-8000-000000000000',
          {
            purpose: PURPOSE,
          },
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        f.bankExports.retrieve(
          f.req(APPROVER, 'tenant-b'),
          runId,
          created.exportId,
          {
            purpose: PURPOSE,
          },
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('FR-004: a stale approval blocks retrieval of an earlier export', async () => {
      await approve();
      const created = await generate();
      const members = createRunDto().members;
      members[1].base.amount = '2100.00';
      await f.controller.sourceChange(f.req(PREPARER), runId, { members });
      await expect(
        f.bankExports.retrieve(f.req(APPROVER), runId, created.exportId, {
          purpose: PURPOSE,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('OWNER-EXPORT-001: without the export admission in the profile neither generation nor retrieval runs', async () => {
      await approve();
      const created = await generate();
      const saved = process.env.PAYROLL_EXPORT_ADMISSION_REF;
      delete process.env.PAYROLL_EXPORT_ADMISSION_REF;
      try {
        await expect(generate('intent-export-02')).rejects.toBeInstanceOf(
          ForbiddenException,
        );
        await expect(
          f.bankExports.retrieve(f.req(APPROVER), runId, created.exportId, {
            purpose: PURPOSE,
          }),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(f.db.__tables.payroll_exports).toHaveLength(1);
      } finally {
        if (saved !== undefined)
          process.env.PAYROLL_EXPORT_ADMISSION_REF = saved;
      }
    });
  });
});
