import { HttpException } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { Readable } from 'stream';
import { ExportFormatsService } from '../../export/export-formats.service';
import { approveRun } from './payroll-approval';
import { generateBankExport } from './payroll-documents';
import { payrollDigest, sha256Text } from './payroll-digest';
import { payrollStoreIntegrity } from './payroll-errors';
import { isPayrollUuid } from './payroll-run-context';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  ORG,
  OTHER_ORG,
  PayrollFixture,
  PREPARER,
  seedPayrollStaff,
  STAFF1,
  STAFF2,
  TENANT,
} from './payroll-test-fixture';

const hostile = [
  'account,attacker,999999',
  'account\rattacker,bank,999999',
  'account\nattacker,bank,999999',
  'account\r\nattacker,bank,999999',
  'account"\r\nattacker,bank,999999',
  '=HYPERLINK("https://attacker.invalid","pay")',
  '+SUM(1,2)',
  '-1+2',
  '@SUM(1,2)',
  '\t=1+2',
  '\r=1+2',
  '\n=1+2',
  ' \t=1+2',
];

async function parseCsv(bytes: string) {
  return new ExcelJS.Workbook().csv.read(Readable.from([bytes]), {
    map: (value: string) => value,
  });
}

function bankFile(employeeId: string) {
  const run = {
    id: 'run-1',
    version: 1,
    cohortDigest: 'sha256:cohort',
    calculationDigest: 'sha256:calculation',
    currency: 'ZAR',
  };
  const approved = approveRun(
    {
      run,
      preparerId: 'prep',
      approverId: 'appr',
      approverCapabilities: ['payroll.approve'],
      policy: { separationOfDuties: true },
      approvedAt: '2026-11-30T12:00:00Z',
    },
    [],
  );
  if (!approved.ok) throw new Error('approval fixture');
  return generateBankExport({
    run,
    approvals: [approved.approval],
    members: [employeeId],
    netLines: [
      {
        employeeId,
        kind: 'NET',
        currency: 'ZAR',
        amount: '895.00',
        ruleId: null,
        sourceRef: 'net',
      },
    ],
  });
}

const literal = (value: string) =>
  /^[\s]*[=+\-@]|^[\t\r\n]/.test(value) ? `'${value}` : value;

// SEC-013 / FR-003 / INV-VERIFY-013: use the real CSV parser and XLSX reader,
// not delimiter counting (quoted CR/LF is allowed inside a single field).
describe('SEC-013 hostile payee text at spreadsheet sinks', () => {
  it.each(hostile)(
    'bank file contains hostile payee text as one literal cell: %p',
    async (payload) => {
      const result = bankFile(payload);
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error(result.code);
      const sheet = await parseCsv(
        result.export.bytes.slice(result.export.bytes.indexOf('\n') + 1),
      );
      expect(sheet.rowCount).toBe(2);
      expect(sheet.getRow(2).actualCellCount).toBe(3);
      expect(sheet.getRow(2).getCell(1).value).toBe(literal(payload));
      expect(sheet.getRow(2).getCell(3).value).toBe('895.00');
      expect(result.export.contentDigest).toBe(sha256Text(result.export.bytes));
      expect(bankFile(payload)).toEqual(result);
    },
  );

  it.each(hostile)(
    'CSV and XLSX exports neutralise every payee text field: %p',
    async (payload) => {
      const formats = new ExportFormatsService();
      const keys = ['employeeId', 'payeeAccountId', 'accountMask'];
      const data = [Object.fromEntries(keys.map((key) => [key, payload]))];
      const csv = await parseCsv(formats.exportToCSV(data, keys));
      const xlsx = await formats.exportToExcel(
        data,
        keys.map((key) => ({ header: key, key })),
      );
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(xlsx);
      for (const [index, sheet] of [csv, workbook.worksheets[0]].entries()) {
        expect(sheet.rowCount).toBe(2);
        expect(sheet.getRow(2).actualCellCount).toBe(3);
        for (const column of [1, 2, 3]) {
          // XML normalises CR/CRLF to LF on XLSX read; CSV preserves them exactly.
          const expected =
            index === 0
              ? literal(payload)
              : literal(payload).replace(/\r\n?/g, '\n');
          expect(sheet.getRow(2).getCell(column).value).toBe(expected);
          expect(sheet.getRow(2).getCell(column).type).toBe(
            ExcelJS.ValueType.String,
          );
        }
      }
    },
  );
});

const OTHER_STAFF = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

async function refusal(fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    return { status: error.getStatus(), body: error.getResponse() };
  }
  throw new Error('attack accepted');
}

const NOT_FOUND = { status: 404, body: { code: 'NOT_FOUND' } };

// D29-NOPAYEE-002: the staff id is the only identity the bank file carries, so
// it must name a current staff record of this tenant and school.
describe('SEC-013 cohort members resolve only within tenant, school and staff', () => {
  let f: PayrollFixture;
  beforeEach(async () => {
    f = await createPayrollFixture();
  });
  afterEach(() => {
    jest.restoreAllMocks();
    f.restoreEnv();
  });

  function staffOnlyDto() {
    const dto = createRunDto();
    for (const [index, member] of dto.members.entries()) {
      member.employeeId = [STAFF1, STAFF2][index];
      Reflect.deleteProperty(member, 'payeeAccountId');
    }
    return dto;
  }

  function staffRow(id: string) {
    const row = f.db.__tables.staff.find((s) => s.id === id);
    if (!row) throw new Error('staff fixture');
    return row;
  }

  function expectNothingWritten() {
    expect(f.db.__tables.payroll_runs).toHaveLength(0);
    expect(f.db.__tables.payroll_cohort_members).toHaveLength(0);
    expect(f.db.__tables.payroll_exports).toHaveLength(0);
    expect(f.db.__tables.audit_logs).toHaveLength(0);
  }

  it.each(['missing', 'tenant', 'school', 'deleted', 'row-injection'])(
    'refuses %s staff at freeze with uniform 404 and no partial effect',
    async (attack) => {
      const dto = staffOnlyDto();
      if (attack === 'missing') dto.members[1].employeeId = OTHER_STAFF;
      if (attack === 'tenant') staffRow(STAFF2).tenant_id = 'other-tenant';
      if (attack === 'school') staffRow(STAFF2).organization_id = OTHER_ORG;
      if (attack === 'deleted') staffRow(STAFF2).deleted_at = new Date();
      if (attack === 'row-injection')
        dto.members[1].employeeId = 'staff\r\nattacker,bank,999999';
      expect(
        await refusal(() => f.controller.createRun(f.req(PREPARER), dto)),
      ).toEqual(NOT_FOUND);
      expectNothingWritten();
    },
  );

  it('source changes cannot add another school staff member or invalidate the approved predecessor', async () => {
    const dto = staffOnlyDto();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);
    seedPayrollStaff(f.db, [OTHER_STAFF]);
    staffRow(OTHER_STAFF).organization_id = OTHER_ORG;
    dto.members.push({ ...dto.members[1], employeeId: OTHER_STAFF });
    expect(
      await refusal(() =>
        f.controller.sourceChange(f.req(PREPARER), run.runId, {
          members: dto.members,
        }),
      ),
    ).toEqual(NOT_FOUND);
    expect(f.db.__tables.payroll_runs).toHaveLength(1);
    expect(f.db.__tables.payroll_approval_invalidations).toHaveLength(0);
    expect(f.db.__tables.payroll_exports).toHaveLength(0);
  });

  it.each(['staff\r\nattacker,bank,999999', `${STAFF1}\n`, `${STAFF1}\r\n`])(
    'malformed staff identifiers never reach the database UUID cast: %p',
    async (payload) => {
      const dto = staffOnlyDto();
      dto.members[0].employeeId = payload;
      const lookup = jest.spyOn(f.db.staff, 'findFirst');
      expect(
        await refusal(() => f.controller.createRun(f.req(PREPARER), dto)),
      ).toEqual(NOT_FOUND);
      // Every id is checked for shape before any lookup starts.
      expect(lookup).not.toHaveBeenCalled();
      expect(f.db.__tables.payroll_runs).toHaveLength(0);
      expect(isPayrollUuid(payload)).toBe(false);
    },
  );

  it('AC-J167-3: every staff lookup names the tenant, the school and live records', async () => {
    const lookup = jest.spyOn(f.db.staff, 'findFirst');
    await f.controller.createRun(f.req(PREPARER), staffOnlyDto());
    expect(lookup).toHaveBeenCalled();
    for (const [args] of lookup.mock.calls)
      expect(args).toMatchObject({
        where: {
          tenant_id: TENANT,
          organization_id: ORG,
          deleted_at: null,
        },
      });
  });

  it('AC-J167-3: a staff record lost before the write transaction stops the freeze', async () => {
    const found = f.db.staff.findFirst;
    let reads = 0;
    jest.spyOn(f.db.staff, 'findFirst').mockImplementation((args) => {
      reads += 1;
      return reads > 2 ? Promise.resolve(null) : found(args);
    });
    expect(
      await refusal(() =>
        f.controller.createRun(f.req(PREPARER), staffOnlyDto()),
      ),
    ).toEqual(NOT_FOUND);
    expectNothingWritten();
  });

  it('AC-J167-4: the stored id is the database spelling, never the caller spelling', async () => {
    const dto = staffOnlyDto();
    dto.members[0].employeeId = STAFF1.toUpperCase();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    expect(
      f.db.__tables.payroll_cohort_members
        .filter((m) => m.run_id === run.runId)
        .map((m) => m.employee_id),
    ).toEqual([STAFF1, STAFF2]);
  });

  it('AC-J167-4: two spellings of one person are one person, refused as a duplicate', async () => {
    const dto = staffOnlyDto();
    dto.members[1].employeeId = STAFF1.toUpperCase();
    expect(
      await refusal(() => f.controller.createRun(f.req(PREPARER), dto)),
    ).toEqual({ status: 422, body: { code: 'payroll.cohort_duplicate' } });
    expectNothingWritten();
  });

  it('legacy plaintext-as-identifier snapshot hashes cannot generate or retrieve a payroll export', async () => {
    const dto = staffOnlyDto();
    const created = await f.controller.createRun(f.req(PREPARER), dto);
    await f.controller.calculate(f.req(PREPARER), created.runId);
    await f.controller.approve(f.req(APPROVER), created.runId);
    const file = await f.exports.generateBankFile(
      f.actor(APPROVER),
      created.runId,
    );
    const scope = {
      tenantId: f.actor(APPROVER).tenantId,
      organizationIds: [
        ...(f.actor(APPROVER).organizationScope.organizationIds ?? []),
      ],
    };
    const stored = await f.store.find(scope, created.runId);
    if (!stored) throw new Error('legacy snapshot fixture');
    const row = f.db.__tables.payroll_runs.find(
      (run) => run.id === created.runId,
    );
    if (!row) throw new Error('legacy run fixture');
    // Old rows hashed the decrypted bank text, although the cohort FK held a UUID.
    row.cohort_digest = payrollDigest(
      stored.snapshot.members.map((member, index) => ({
        ...member,
        payeeAccountId: `bank-account-${index}-7777`,
      })),
    );
    const exportsBefore = f.db.__tables.payroll_exports.length;
    const auditBefore = f.db.__tables.audit_logs.length;
    await expect(f.store.find(scope, created.runId)).rejects.toEqual(
      payrollStoreIntegrity(),
    );
    await expect(
      f.exports.generateBankFile(f.actor(APPROVER), created.runId),
    ).rejects.toEqual(payrollStoreIntegrity());
    await expect(
      f.exports.retrieveBankFile(
        f.actor(APPROVER),
        created.runId,
        file.exportId,
        'payroll.bank_file',
      ),
    ).rejects.toEqual(payrollStoreIntegrity());
    expect(f.db.__tables.payroll_exports).toHaveLength(exportsBefore);
    expect(f.db.__tables.audit_logs).toHaveLength(auditBefore);
  });
});
