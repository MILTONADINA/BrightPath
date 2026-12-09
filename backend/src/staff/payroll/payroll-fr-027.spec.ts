import { ExecutionContext, INestApplication, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { execFileSync } from 'node:child_process';
import { EncryptionService } from '../../common/encryption.service';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { type RoleScopedRequest } from '../../auth/roles.guard';
import { PayrollController } from '../payroll.controller';
import { PayrollApprovalService } from './payroll-approval.service';
import {
  PayrollBankFileAdapter,
  SandboxBankFileAdapter,
} from './payroll-bank-file.adapter';
import { PayrollCapabilityGuard } from './payroll-capability.guard';
import { PayrollExportService } from './payroll-export.service';
import {
  PayrollInitiationAdapter,
  SandboxInitiationAdapter,
} from './payroll-initiation.adapter';
import { memoryPayrollPrisma } from './payroll-memory-prisma.fixture';
import { PayrollPayeeVault } from './payroll-payee-vault';
import { PayrollPaymentService } from './payroll-payment.service';
import { PayrollProfileService } from './payroll-profile';
import { PayrollRunService } from './payroll-run.service';
import { PayrollSandboxStore } from './payroll-run-context';
import {
  PayrollPrincipalLimitGuard,
  PAYROLL_PRINCIPAL_COUNTER,
} from './payroll-principal-limit';
import { PAYROLL_STEP_UP_READER, PayrollStepUpGuard } from './payroll-step-up';
import {
  APPROVER,
  createRunDto,
  memoryPrincipalCounter,
  ORG,
  PAYROLL_ENV,
  PREPARER,
  TENANT,
  testEncryption,
  seedPayrollPayees,
} from './payroll-test-fixture';

const scope = { tenantWide: false, organizationIds: [ORG] };
const readScope = { tenantId: TENANT, organizationIds: [ORG] };
const PAYEE_ACCOUNT = 'payee-acct-emp-1-7777';

describe('FR-027: bank data is sealed at rest and payroll logs carry no pay values', () => {
  let app: INestApplication;
  let db: ReturnType<typeof memoryPayrollPrisma>;
  const saved = Object.fromEntries(
    Object.keys(PAYROLL_ENV).map((k) => [k, process.env[k]]),
  );
  const logged: string[] = [];
  const spies: jest.SpyInstance[] = [];

  beforeEach(async () => {
    for (const [k, v] of Object.entries(PAYROLL_ENV)) process.env[k] = v;
    logged.length = 0;
    for (const level of ['log', 'warn', 'error', 'debug', 'verbose'] as const) {
      spies.push(
        jest
          .spyOn(Logger.prototype, level)
          .mockImplementation((...args: unknown[]) => {
            logged.push(args.map((a) => JSON.stringify(a)).join(' '));
          }),
      );
    }
    db = memoryPayrollPrisma();
    await seedPayrollPayees(db);
    const module = await Test.createTestingModule({
      controllers: [PayrollController],
      providers: [
        { provide: EncryptionService, useFactory: () => testEncryption() },
        { provide: PrismaService, useValue: db },
        PayrollPayeeVault,
        PayrollSandboxStore,
        PayrollProfileService,
        PayrollRunService,
        PayrollApprovalService,
        PayrollExportService,
        { provide: PayrollBankFileAdapter, useClass: SandboxBankFileAdapter },
        PayrollPaymentService,
        {
          provide: PayrollInitiationAdapter,
          useClass: SandboxInitiationAdapter,
        },
        PayrollStepUpGuard,
        {
          provide: PAYROLL_STEP_UP_READER,
          useValue: {
            latestReauthAt: () => Promise.resolve(new Date().toISOString()),
          },
        },
        PayrollPrincipalLimitGuard,
        { provide: ConfigService, useValue: new ConfigService() },
        {
          provide: PAYROLL_PRINCIPAL_COUNTER,
          useValue: memoryPrincipalCounter(),
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          const r = ctx
            .switchToHttp()
            .getRequest<
              RoleScopedRequest & { headers: Record<string, string> }
            >();
          r.user = {
            sub: r.headers['x-principal'],
            tenant_id: TENANT,
            sessionId: 'session-under-test',
          };
          r.organizationScope = scope;
          return true;
        },
      })
      .overrideGuard(PayrollCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    spies.splice(0).forEach((s) => s.mockRestore());
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  const post = (path: string, principal: string, body: object = {}) =>
    request(app.getHttpServer())
      .post(path)
      .set('x-principal', principal)
      .set('x-correlation-id', 'corr-27')
      .send(body);

  it('SEC-013: HTTP uppercase payee UUIDs survive PostgreSQL round trips for initial and linked snapshots', async () => {
    // Separate Node loads PGlite WASM without Jest's dynamic-import VM hooks.
    const suppliedIds = createRunDto().members.map((m) =>
      m.payeeAccountId.toUpperCase(),
    );
    const converted: string[] = JSON.parse(
      execFileSync(
        process.execPath,
        [
          '-e',
          `const { PGlite } = require('@electric-sql/pglite');
      (async () => { const pg = new PGlite();
        try { const result = await pg.query('SELECT id::uuid::text AS id FROM unnest($1::text[]) AS id', [JSON.parse(process.argv[1])]);
          console.log(JSON.stringify(result.rows.map(row => row.id)));
        } finally { await pg.close(); }
      })().catch(error => { console.error(error); process.exitCode = 1; });`,
          JSON.stringify(suppliedIds),
        ],
        { encoding: 'utf8' },
      ),
    );
    const lookup = db.payroll_payee_accounts.findFirst;
    const insert = db.payroll_cohort_members.create;
    const canonical = (id: string): string => {
      const index = suppliedIds.indexOf(id.toUpperCase());
      if (index < 0) throw new Error('Unexpected UUID in round-trip fixture');
      return converted[index];
    };
    jest
      .spyOn(db.payroll_payee_accounts, 'findFirst')
      .mockImplementation(async (args) =>
        lookup({
          ...args,
          where: { ...args.where, id: await canonical(args.where.id) },
        }),
      );
    jest
      .spyOn(db.payroll_cohort_members, 'create')
      .mockImplementation(async (args) =>
        insert({
          ...args,
          data: {
            ...args.data,
            payee_account_id: await canonical(args.data.payee_account_id),
          },
        }),
      );
    {
      const dto = createRunDto();
      const storedIds = dto.members.map((m) => m.payeeAccountId);
      for (const member of dto.members)
        member.payeeAccountId = member.payeeAccountId.toUpperCase();
      expect(dto.members[0].payeeAccountId).not.toBe(storedIds[0]);
      const created = await post('/payroll/runs', PREPARER, dto).expect(201);
      const runId: string = created.body.runId;
      await post(`/payroll/runs/${runId}/calculations`, PREPARER).expect(201);
      const unchanged = await post(
        `/payroll/runs/${runId}/source-changes`,
        PREPARER,
        { members: dto.members },
      ).expect(201);
      expect(unchanged.body.changed).toBe(false);
      dto.members[0].inputsDigest = 'updated-inputs';
      const linked = await post(
        `/payroll/runs/${runId}/source-changes`,
        PREPARER,
        { members: dto.members },
      ).expect(201);
      expect(linked.body.changed).toBe(true);
      await post(
        `/payroll/runs/${linked.body.run.runId}/calculations`,
        PREPARER,
      ).expect(201);
      const hydrated = await app
        .get(PayrollSandboxStore)
        .find(readScope, linked.body.run.runId);
      expect(hydrated?.members.map((m) => m.payeeAccountId)).toEqual(storedIds);
      expect(hydrated?.snapshot.members.map((m) => m.payeeAccountId)).toEqual(
        storedIds,
      );
      expect(
        db.__tables.payroll_cohort_members.map((m) => m.payee_account_id),
      ).toEqual([...storedIds, ...storedIds]);
    }
  }, 30000);

  it('FR-027: the payee bank account is not held in plaintext, yet the approved run still resolves it for the bank file', async () => {
    const created = await post('/payroll/runs', PREPARER, createRunDto());
    const runId = created.body.runId as string;

    const store = app.get(PayrollSandboxStore);
    const atRest = await store.sealedPayees(readScope, runId);
    expect(atRest).toHaveLength(2);
    for (const sealed of atRest) {
      expect(sealed).toMatch(/^enc:v1:/);
      expect(sealed).not.toContain('payee-acct');
      expect(sealed).not.toContain('7777');
    }
    expect(
      (await store.find(readScope, runId))?.members[0].payeeAccountId,
    ).toBe(createRunDto().members[0].payeeAccountId);
    expect(
      (await store.find(readScope, runId))?.snapshot.members[0].payeeAccountId,
    ).toBe(createRunDto().members[0].payeeAccountId);

    // Durable rows: the payee column is sealed and no table holds the account
    // number in plaintext, anywhere in any column.
    for (const row of db.__tables.payroll_payee_accounts) {
      expect(String(row.encrypted_account)).toMatch(/^enc:v1:/);
    }
    const everyRow = JSON.stringify(db.__tables, (_k, v: unknown) =>
      typeof v === 'bigint' ? v.toString() : v,
    );
    expect(everyRow).not.toContain(PAYEE_ACCOUNT);
  });

  it('FR-027: a run outside the reader scope resolves nothing, not even sealed payees', async () => {
    const created = await post('/payroll/runs', PREPARER, createRunDto());
    const runId = created.body.runId as string;
    const store = app.get(PayrollSandboxStore);
    const otherSchool = {
      tenantId: TENANT,
      organizationIds: ['00000000-0000-4000-8000-0000000000ff'],
    };
    const otherTenant = {
      tenantId: '00000000-0000-4000-8000-0000000000fe',
      organizationIds: [ORG],
    };
    expect(await store.find(otherSchool, runId)).toBeNull();
    expect(await store.find(otherTenant, runId)).toBeNull();
    expect(await store.sealedPayees(otherSchool, runId)).toEqual([]);
    expect(
      await store.find({ tenantId: TENANT, organizationIds: [] }, runId),
    ).toBeNull();
  });

  it('FR-027: a payroll route logs only operation, run id, outcome and correlation id, for success and refusal alike', async () => {
    const created = await post('/payroll/runs', PREPARER, createRunDto());
    const runId = created.body.runId as string;
    await post(`/payroll/runs/${runId}/calculations`, PREPARER).expect(201);
    // The preparer holds no approval capability on this run: refused.
    await post(`/payroll/runs/${runId}/approvals`, PREPARER).expect(403);
    await post(`/payroll/runs/${runId}/approvals`, APPROVER).expect(201);

    const text = logged.join('\n');
    for (const leaked of [
      '1000.00',
      '2000.00',
      '895.00',
      PAYEE_ACCOUNT,
      'payee-acct',
      'inputs-emp',
    ]) {
      expect(text).not.toContain(leaked);
    }
    expect(text).toContain('PayrollController.createRun');
    expect(text).toContain('PayrollController.calculate');
    expect(text).toContain('REFUSED:payroll.capability_missing');
    expect(text).toContain(runId);
    expect(text).toContain('corr-27');
  });
});
