import { ValidationPipe } from '@nestjs/common';
import {
  PayrollRunCreateDto,
  PayrollSourceChangeDto,
} from '../dto/payroll.dto';
import { sha256Text } from './payroll-digest';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  EMP1_USER,
  PayrollFixture,
  PREPARER,
  seedPayrollStaff,
  STAFF1,
  STAFF2,
  STAFF3,
} from './payroll-test-fixture';

/** The fixture run as a school with no payee account would submit it. */
function staffOnlyDto(ids: readonly string[] = [STAFF1, STAFF2]) {
  const dto = createRunDto();
  for (const [index, member] of dto.members.entries()) {
    member.employeeId = ids[index];
    Reflect.deleteProperty(member, 'payeeAccountId');
  }
  return dto;
}

const NOT_FOUND = { status: 404, response: { code: 'NOT_FOUND' } };

// Feature 29 D29-NOPAYEE-001 to 004 (J167): no payee account exists anywhere.
describe('payroll without stored payee accounts', () => {
  let f: PayrollFixture;
  beforeEach(async () => {
    f = await createPayrollFixture();
    f.db.__tables.payroll_payee_accounts.length = 0;
  });
  afterEach(() => {
    jest.restoreAllMocks();
    f.restoreEnv();
  });

  function forbidPayeeTable() {
    const table = f.db.payroll_payee_accounts;
    const refuse = () => {
      throw new Error('payee account table touched');
    };
    return [
      jest.spyOn(table, 'findFirst').mockImplementation(refuse),
      jest.spyOn(table, 'findMany').mockImplementation(refuse),
      jest.spyOn(table, 'create').mockImplementation(refuse),
      jest.spyOn(table, 'createMany').mockImplementation(refuse),
    ];
  }

  async function approvedRun() {
    const run = await f.controller.createRun(f.req(PREPARER), staffOnlyDto());
    await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);
    return run;
  }

  async function bankFile(runId: string) {
    const made = await f.exports.generateBankFile(f.actor(APPROVER), runId);
    return f.exports.retrieveBankFile(
      f.actor(APPROVER),
      runId,
      made.exportId,
      'payroll.bank_file',
    );
  }

  it('AC-J167-1: a school with no payee account freezes, calculates, approves and exports a run', async () => {
    const run = await approvedRun();
    const file = await bankFile(run.runId);
    expect(file.employeeCount).toBe(2);
    expect(file.contentDigest).toBe(sha256Text(file.bytes));
    await expect(
      f.payslips.payslip(f.req(EMP1_USER), run.runId, STAFF1),
    ).resolves.toMatchObject({ employeeId: STAFF1 });
  });

  it('[D29-SELF-ID] the staff record, never the request, names who reads a payslip as their own', async () => {
    const dto = staffOnlyDto();
    dto.members[0].userId = 'someone-else';
    const run = await f.controller.createRun(f.req(PREPARER), dto);
    await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);
    const read = (who: string) =>
      f.payslips.payslip(f.req(who), run.runId, STAFF1);
    await expect(read('someone-else')).rejects.toMatchObject(NOT_FOUND);
    await expect(read(EMP1_USER)).resolves.toMatchObject({
      employeeId: STAFF1,
    });
    // A linked version keeps what the predecessor froze, whatever is sent.
    dto.members[0].base.amount = '1100.00';
    await f.controller.sourceChange(f.req(PREPARER), run.runId, {
      members: dto.members,
    });
    const users = f.db.__tables.payroll_cohort_members
      .filter((row) => row.employee_id === STAFF1)
      .map((row) => row.user_id);
    expect(users).toEqual([EMP1_USER, EMP1_USER]);
  });

  it('AC-J167-2: no payee account is read or written anywhere in that path', async () => {
    const spies = forbidPayeeTable();
    const run = await approvedRun();
    await bankFile(run.runId);
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    expect(f.db.__tables.payroll_payee_accounts).toHaveLength(0);
    for (const row of f.db.__tables.payroll_cohort_members)
      expect(row.payee_account_id ?? null).toBeNull();
  });

  it.each([
    ['freeze', PayrollRunCreateDto],
    ['source change', PayrollSourceChangeDto],
  ])(
    'AC-J167-2: a %s request carrying payeeAccountId is refused',
    async (_name, metatype) => {
      const dto = staffOnlyDto();
      const body =
        metatype === PayrollRunCreateDto ? dto : { members: dto.members };
      const pipe = new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });
      const plain: unknown = JSON.parse(JSON.stringify(body));
      await expect(
        pipe.transform(plain, { type: 'body', metatype }),
      ).resolves.toBeDefined();
      Reflect.set(dto.members[0], 'payeeAccountId', STAFF3);
      const attack: unknown = JSON.parse(JSON.stringify(body));
      await expect(
        pipe.transform(attack, { type: 'body', metatype }),
      ).rejects.toMatchObject({
        response: {
          message: ['members.0.property payeeAccountId should not exist'],
        },
      });
    },
  );

  it('AC-J167-5: a linked version keeps an already frozen member who has since left', async () => {
    const run = await approvedRun();
    f.db.__tables.staff.find((s) => s.id === STAFF2)!.deleted_at = new Date();
    const dto = staffOnlyDto();
    dto.members[0].base.amount = '1100.00';
    const changed = await f.controller.sourceChange(
      f.req(PREPARER),
      run.runId,
      { members: dto.members },
    );
    expect(changed.changed).toBe(true);
    expect(changed.run?.memberCount).toBe(2);
  });

  it('AC-J167-5: a member new to a linked version is checked against current staff', async () => {
    const run = await approvedRun();
    const dto = staffOnlyDto();
    dto.members.push({ ...dto.members[1], employeeId: STAFF3, userId: null });
    const attempt = () =>
      f.controller.sourceChange(f.req(PREPARER), run.runId, {
        members: dto.members,
      });
    await expect(attempt()).rejects.toMatchObject(NOT_FOUND);
    expect(f.db.__tables.payroll_runs).toHaveLength(1);
    seedPayrollStaff(f.db, [STAFF3]);
    await expect(attempt()).resolves.toMatchObject({ changed: true });
    expect(f.db.__tables.payroll_runs).toHaveLength(2);
  });

  it('AC-J167-6: the bank file identifies each person by staff id only', async () => {
    const run = await approvedRun();
    const file = await bankFile(run.runId);
    const [, columns, ...rows] = file.bytes.trimEnd().split('\n');
    expect(columns).toBe('staff_id,currency,net_amount');
    expect(rows.map((row) => row.split(','))).toEqual([
      [STAFF1, 'ZAR', expect.stringMatching(/^\d+\.\d{2}$/)],
      [STAFF2, 'ZAR', expect.stringMatching(/^\d+\.\d{2}$/)],
    ]);
  });
});
