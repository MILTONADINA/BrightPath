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
  OTHER_ORG,
  PayrollFixture,
  PREPARER,
  testEncryption,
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

function bankFile(
  employeeId: string,
  payeeAccountId: string,
  accountMask: string,
) {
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
    payees: [{ employeeId, payeeAccountId, accountMask }],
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
      for (const column of [0, 1, 2]) {
        const cells = ['employee', 'account', '****7777'];
        cells[column] = payload;
        const result = bankFile(cells[0], cells[1], cells[2]);
        expect(result.ok).toBe(true);
        if (!result.ok) throw new Error(result.code);
        const sheet = await parseCsv(
          result.export.bytes.slice(result.export.bytes.indexOf('\n') + 1),
        );
        expect(sheet.rowCount).toBe(2);
        expect(sheet.getRow(2).actualCellCount).toBe(5);
        expect(sheet.getRow(2).getCell(column + 1).value).toBe(
          literal(payload),
        );
        expect(sheet.getRow(2).getCell(5).value).toBe('895.00');
        expect(result.export.contentDigest).toBe(
          sha256Text(result.export.bytes),
        );
        expect(bankFile(cells[0], cells[1], cells[2])).toEqual(result);
      }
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

const ids = [
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaa7777',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbb7777',
];

async function refusal(fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    return { status: error.getStatus(), body: error.getResponse() };
  }
  throw new Error('attack accepted');
}

describe('SEC-013 payee identifiers resolve only within tenant, school and staff', () => {
  let f: PayrollFixture;
  beforeEach(async () => {
    f = await createPayrollFixture();
  });
  afterEach(() => f.restoreEnv());

  async function seededDto() {
    const dto = createRunDto();
    for (const [index, member] of dto.members.entries()) {
      member.payeeAccountId = ids[index];
      const row = f.db.__tables.payroll_payee_accounts.find(
        (p) => p.id === ids[index],
      );
      if (!row) throw new Error('payee fixture');
      row.encrypted_account = `enc:v1:${testEncryption().encrypt(`bank-account-${index}-7777`)}`;
    }
    return dto;
  }

  it.each(['missing', 'tenant', 'school', 'staff', 'row-injection'])(
    'refuses %s payee at freeze with uniform 404 and no partial effect',
    async (attack) => {
      const dto = await seededDto();
      const row = f.db.__tables.payroll_payee_accounts.find(
        (p) => p.id === ids[1],
      );
      if (!row) throw new Error('payee fixture');
      if (attack === 'missing')
        dto.members[1].payeeAccountId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
      if (attack === 'tenant') row.tenant_id = 'other-tenant';
      if (attack === 'school') row.organization_id = OTHER_ORG;
      if (attack === 'staff') row.employee_id = 'other-staff';
      if (attack === 'row-injection')
        dto.members[1].payeeAccountId = 'account\r\nattacker,bank,999999';
      expect(
        await refusal(() => f.controller.createRun(f.req(PREPARER), dto)),
      ).toEqual({ status: 404, body: { code: 'NOT_FOUND' } });
      expect(f.db.__tables.payroll_runs).toHaveLength(0);
      expect(f.db.__tables.payroll_cohort_members).toHaveLength(0);
      expect(f.db.__tables.payroll_exports).toHaveLength(0);
      expect(f.db.__tables.audit_logs).toHaveLength(0);
      expect(f.db.__tables.payroll_payee_accounts).toHaveLength(2);
    },
  );

  it('source changes cannot substitute another staff member payee or invalidate the approved predecessor', async () => {
    const dto = await seededDto();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);
    dto.members[0].payeeAccountId = ids[1];
    expect(
      await refusal(() =>
        f.controller.sourceChange(f.req(PREPARER), run.runId, {
          members: dto.members,
        }),
      ),
    ).toEqual({ status: 404, body: { code: 'NOT_FOUND' } });
    expect(f.db.__tables.payroll_runs).toHaveLength(1);
    expect(f.db.__tables.payroll_approval_invalidations).toHaveLength(0);
    expect(f.db.__tables.payroll_exports).toHaveLength(0);
  });

  it.each(['account\r\nattacker,bank,999999', `${ids[0]}\n`, `${ids[0]}\r\n`])(
    'malformed payee identifiers never reach the database UUID cast: %p',
    async (payload) => {
      const dto = await seededDto();
      dto.members[0].payeeAccountId = payload;
      const lookup = jest.spyOn(f.db.payroll_payee_accounts, 'findFirst');
      expect(
        await refusal(() => f.controller.createRun(f.req(PREPARER), dto)),
      ).toEqual({ status: 404, body: { code: 'NOT_FOUND' } });
      expect(lookup).not.toHaveBeenCalled();
      expect(f.db.__tables.payroll_runs).toHaveLength(0);
      expect(isPayrollUuid(payload)).toBe(false);
    },
  );

  it('a legitimate reference is retained, never copied into a new account or replaced by plaintext bank details', async () => {
    const dto = await seededDto();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);
    const metadata = await f.exports.generateBankFile(
      f.actor(APPROVER),
      run.runId,
    );
    const file = await f.exports.retrieveBankFile(
      f.actor(APPROVER),
      run.runId,
      metadata.exportId,
      'payroll.bank_file',
    );
    const rows = f.db.__tables.payroll_cohort_members.filter(
      (m) => m.run_id === run.runId,
    );
    expect(rows.map((m) => m.payee_account_id)).toEqual(ids);
    expect(f.db.__tables.payroll_payee_accounts).toHaveLength(2);
    const sheet = await parseCsv(
      file.bytes.slice(file.bytes.indexOf('\n') + 1),
    );
    expect(sheet.rowCount).toBe(3);
    for (const [index, id] of ids.entries()) {
      expect(sheet.getRow(index + 2).getCell(2).value).toBe(id);
      expect(sheet.getRow(index + 2).getCell(3).value).toBe('****7777');
    }
    expect(file.bytes).not.toContain('bank-account-');
    expect(file.contentDigest).toBe(sha256Text(file.bytes));
  });

  it('export rechecks the payee staff relationship and writes nothing if it no longer resolves', async () => {
    const dto = await seededDto();
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);
    for (const row of f.db.__tables.payroll_payee_accounts)
      row.employee_id = 'other-staff';
    const scope = {
      tenantId: f.actor(APPROVER).tenantId,
      organizationIds: [
        ...(f.actor(APPROVER).organizationScope.organizationIds ?? []),
      ],
    };
    expect(await refusal(() => f.store.find(scope, run.runId))).toEqual({
      status: 404,
      body: { code: 'NOT_FOUND' },
    });
    expect(await refusal(() => f.store.sealedPayees(scope, run.runId))).toEqual(
      { status: 404, body: { code: 'NOT_FOUND' } },
    );
    expect(
      await refusal(() =>
        f.exports.generateBankFile(f.actor(APPROVER), run.runId),
      ),
    ).toEqual({ status: 404, body: { code: 'NOT_FOUND' } });
    expect(f.db.__tables.payroll_exports).toHaveLength(0);
  });

  it('legacy plaintext-as-identifier snapshot hashes cannot generate or retrieve a payroll export', async () => {
    const dto = await seededDto();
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
