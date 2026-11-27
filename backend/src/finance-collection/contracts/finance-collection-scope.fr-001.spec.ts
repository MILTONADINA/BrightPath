/**
 * FR-001 (BP-GLOBAL-AC-003): tenant, school (ADR-006 leaf) and actor come from
 * the verified server principal; client-supplied scope is never authority;
 * every feature-19 Prisma query predicates tenant (and school where the model
 * carries one) because Prisma runs as service_role and bypasses RLS; a
 * cross-tenant or cross-school id is answered with a non-leaking not-found
 * and the denial log carries no identifier.
 */
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  ExecutionContext,
  ForbiddenException,
  HttpException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { getMetadataStorage, validate } from 'class-validator';
import { FinanceCollectionCapabilityGuard } from '../finance-collection-capability.guard';
import { FinanceWaiverService } from '../finance-waiver.service';
import { FinanceWaiverRequestDto } from '../dto/finance-waiver.dto';
import { isFinanceMutationMethod } from './finance-collection-operation.catalogue';
import {
  financeRoutes,
  financeSourceFiles,
  FINANCE_COLLECTION_ROOT,
} from './finance-collection-routes.spec-helper';

jest.mock('../../finance/finance-exact-relation-guard.helper', () => ({
  ...jest.requireActual('../../finance/finance-exact-relation-guard.helper'),
  lockFinanceTenantWriter: jest.fn().mockResolvedValue(undefined),
}));

const PRINCIPAL_TENANT = '11111111-1111-4111-8111-111111111111';
const PRINCIPAL_ACTOR = '22222222-2222-4222-8222-222222222222';
const PRINCIPAL_SCHOOL = '33333333-3333-4333-8333-333333333333';
const FOREIGN_TENANT = '44444444-4444-4444-8444-444444444444';
const FOREIGN_SCHOOL = '55555555-5555-4555-8555-555555555555';
const FOREIGN_INVOICE = '66666666-6666-4666-8666-666666666666';
const ALL_IDS = [
  PRINCIPAL_TENANT,
  PRINCIPAL_ACTOR,
  PRINCIPAL_SCHOOL,
  FOREIGN_TENANT,
  FOREIGN_SCHOOL,
  FOREIGN_INVOICE,
];

function guardContext(req: Record<string, unknown>): ExecutionContext {
  class Ctl {
    handle() {
      return null;
    }
  }
  Reflect.defineMetadata(
    'financeCollectionCapability',
    'finance.waiver.apply',
    Ctl.prototype.handle,
  );
  return {
    getClass: () => Ctl,
    getHandler: () => Ctl.prototype.handle,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

function forgedRequest() {
  return {
    user: { tenant_id: PRINCIPAL_TENANT, sub: PRINCIPAL_ACTOR },
    headers: {
      'x-tenant-id': FOREIGN_TENANT,
      'x-organization-id': FOREIGN_SCHOOL,
    },
    query: { tenant_id: FOREIGN_TENANT, organization_id: FOREIGN_SCHOOL },
    body: {
      tenant_id: FOREIGN_TENANT,
      organization_id: FOREIGN_SCHOOL,
      school_id: FOREIGN_SCHOOL,
    },
    params: { tenantId: FOREIGN_TENANT },
  } as Record<string, unknown>;
}

describe('FR-001 scope comes from the verified principal', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  it('derives tenant and actor from req.user and ignores every client-supplied scope', async () => {
    const capability = {
      organizationsWith: jest.fn().mockResolvedValue([PRINCIPAL_SCHOOL]),
    };
    const guard = new FinanceCollectionCapabilityGuard(
      new Reflector(),
      capability as never,
    );
    const req = forgedRequest();
    await expect(guard.canActivate(guardContext(req))).resolves.toBe(true);
    expect(capability.organizationsWith).toHaveBeenCalledWith(
      PRINCIPAL_TENANT,
      PRINCIPAL_ACTOR,
      'finance.waiver.apply',
    );
    expect(
      JSON.stringify(capability.organizationsWith.mock.calls),
    ).not.toContain(FOREIGN_TENANT);
    expect(req.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [PRINCIPAL_SCHOOL],
    });
    expect(JSON.stringify(req.organizationScope)).not.toContain(FOREIGN_SCHOOL);
  });

  it('never grants tenant-wide scope from a capability', async () => {
    const capability = {
      organizationsWith: jest.fn().mockResolvedValue([PRINCIPAL_SCHOOL]),
    };
    const guard = new FinanceCollectionCapabilityGuard(
      new Reflector(),
      capability as never,
    );
    const req = forgedRequest();
    await guard.canActivate(guardContext(req));
    expect((req.organizationScope as { tenantWide: boolean }).tenantWide).toBe(
      false,
    );
  });

  it('refuses a request with no principal tenant or actor (no scope is invented)', async () => {
    const capability = { organizationsWith: jest.fn() };
    const guard = new FinanceCollectionCapabilityGuard(
      new Reflector(),
      capability as never,
    );
    for (const user of [
      undefined,
      { sub: PRINCIPAL_ACTOR },
      { tenant_id: PRINCIPAL_TENANT },
    ]) {
      const req = { ...forgedRequest(), user };
      await expect(guard.canActivate(guardContext(req))).rejects.toBeInstanceOf(
        HttpException,
      );
    }
    expect(capability.organizationsWith).not.toHaveBeenCalled();
  });

  it('denies a principal with the capability in no school, with an identifier-free log', async () => {
    const capability = { organizationsWith: jest.fn().mockResolvedValue([]) };
    const guard = new FinanceCollectionCapabilityGuard(
      new Reflector(),
      capability as never,
    );
    let thrown: unknown;
    try {
      await guard.canActivate(guardContext(forgedRequest()));
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(ForbiddenException);
    const logged = warn.mock.calls.map((c) => String(c[0])).join('\n');
    const responded = JSON.stringify((thrown as HttpException).getResponse());
    for (const id of ALL_IDS) {
      expect(logged).not.toContain(id);
      expect(responded).not.toContain(id);
    }
  });
});

describe('FR-001 cross-scope ids answer a non-leaking not-found', () => {
  function prismaReturning() {
    const tx = {
      finance_waivers: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      invoices: { findFirst: jest.fn().mockResolvedValue(null) },
      audit_logs: { create: jest.fn() },
      $executeRaw: jest.fn(),
      $queryRaw: jest.fn(),
    };
    const prisma = {
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    return { prisma, tx };
  }

  it('looks the obligation up only inside the principal tenant and schools', async () => {
    const { prisma, tx } = prismaReturning();
    const service = new FinanceWaiverService(prisma as never);
    const forgedDto = {
      intent_id: '77777777-7777-4777-8777-777777777777',
      invoice_id: FOREIGN_INVOICE,
      amount: '10.00',
      currency: 'GHS',
      reason: 'hardship',
      policy_reference: 'POL-1',
      tenant_id: FOREIGN_TENANT,
      organization_id: FOREIGN_SCHOOL,
    } as unknown as FinanceWaiverRequestDto;
    let thrown: unknown;
    try {
      await service.request(
        PRINCIPAL_TENANT,
        { tenantWide: false, organizationIds: [PRINCIPAL_SCHOOL] },
        PRINCIPAL_ACTOR,
        forgedDto,
      );
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(NotFoundException);
    const body = JSON.stringify((thrown as HttpException).getResponse());
    for (const id of ALL_IDS) expect(body).not.toContain(id);
    const replayWhere = JSON.stringify(
      tx.finance_waivers.findFirst.mock.calls[0][0].where,
    );
    expect(replayWhere).toContain(PRINCIPAL_TENANT);
    expect(replayWhere).toContain(PRINCIPAL_SCHOOL);
    const invoiceWhere = JSON.stringify(
      tx.invoices.findFirst.mock.calls[0][0].where,
    );
    expect(invoiceWhere).toContain(PRINCIPAL_TENANT);
    expect(invoiceWhere).toContain(PRINCIPAL_SCHOOL);
    for (const forged of [FOREIGN_TENANT, FOREIGN_SCHOOL]) {
      expect(replayWhere).not.toContain(forged);
      expect(invoiceWhere).not.toContain(forged);
    }
    expect(tx.finance_waivers.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('answers a missing and a foreign id with the same response', async () => {
    const a = prismaReturning();
    const b = prismaReturning();
    const run = async (
      p: ReturnType<typeof prismaReturning>,
      invoiceId: string,
    ) => {
      try {
        await new FinanceWaiverService(p.prisma as never).request(
          PRINCIPAL_TENANT,
          { tenantWide: false, organizationIds: [PRINCIPAL_SCHOOL] },
          PRINCIPAL_ACTOR,
          {
            intent_id: '88888888-8888-4888-8888-888888888888',
            invoice_id: invoiceId,
            amount: '1.00',
            currency: 'GHS',
            reason: 'r',
            policy_reference: 'p',
          } as FinanceWaiverRequestDto,
        );
      } catch (e) {
        return {
          status: (e as HttpException).getStatus(),
          body: (e as HttpException).getResponse(),
        };
      }
      return null;
    };
    expect(await run(a, FOREIGN_INVOICE)).toEqual(
      await run(b, '99999999-9999-4999-8999-999999999999'),
    );
  });
});

describe('FR-001 client-supplied scope is rejected at the DTO boundary', () => {
  const forbiddenScopeFields = [
    'tenant_id',
    'tenantId',
    'actor_id',
    'requested_by',
    'user_id',
  ];

  it('no feature-19 mutation body DTO declares a tenant or actor field', () => {
    const offenders: string[] = [];
    for (const r of financeRoutes().filter(
      (x) => isFinanceMutationMethod(x.method) && x.bodyType,
    )) {
      const declared = getMetadataStorage()
        .getTargetValidationMetadatas(r.bodyType as Function, '', true, false)
        .map((m) => m.propertyName);
      for (const field of forbiddenScopeFields) {
        if (declared.includes(field))
          offenders.push(`${r.bodyType?.name}.${field}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('forbidNonWhitelisted refuses a forged tenant_id on every mutation body', async () => {
    expect(
      Array.from(
        financeRoutes().filter(
          (x) => isFinanceMutationMethod(x.method) && x.bodyType,
        ),
      ).length,
    ).toBeGreaterThan(0);
    for (const r of financeRoutes().filter(
      (x) => isFinanceMutationMethod(x.method) && x.bodyType,
    )) {
      const dto = plainToInstance(r.bodyType as new () => object, {
        tenant_id: FOREIGN_TENANT,
      });
      const errors = await validate(dto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      const forged = errors.find((e) => e.property === 'tenant_id');
      expect({
        dto: r.bodyType?.name,
        refused: Boolean(forged?.constraints?.whitelistValidation),
      }).toEqual({
        dto: r.bodyType?.name,
        refused: true,
      });
    }
  });
});

/**
 * Static sweep: every Prisma call in feature-19 production source carries a
 * tenant predicate, and a school predicate when the model has an
 * `organization_id` column. A `where` built in a local `const x = { ... }`
 * is resolved; a where received as a typed parameter is the caller's
 * responsibility and is checked at the caller.
 */
describe('FR-001 every feature-19 query is tenant and school predicated', () => {
  const schema = readFileSync(
    path.resolve(FINANCE_COLLECTION_ROOT, '../../prisma/schema.prisma'),
    'utf8',
  );
  const modelsWithOrg = new Set<string>();
  for (const m of schema.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)) {
    if (/^\s+organization_id\s+String/m.test(m[2])) modelsWithOrg.add(m[1]);
  }
  const CALL =
    /\b(?:tx|this\.prisma|prisma|client|db)\.([a-z_]+)\.(findFirst|findFirstOrThrow|findMany|findUnique|findUniqueOrThrow|update|updateMany|delete|deleteMany|count|aggregate|groupBy|upsert)\(/g;

  function argumentText(src: string, start: number): string {
    let depth = 1;
    let i = start;
    while (depth > 0 && i < src.length) {
      if (src[i] === '(') depth += 1;
      else if (src[i] === ')') depth -= 1;
      i += 1;
    }
    return src.slice(start, i - 1);
  }

  function resolved(src: string, arg: string): string {
    let text = arg;
    // `...name` / `...name(` spread a local object or a local scope helper;
    // a bare `where,` shorthand refers to a local `const where`. The shorthand
    // never captures the NEXT property name (e.g. `where,\n _sum`).
    for (const ref of arg.matchAll(
      /\.\.\.\s*([A-Za-z_]\w*)|\bwhere\s*[,}\n]/g,
    )) {
      const name = ref[1] ?? 'where';
      const def =
        new RegExp(
          `const\\s+${name}\\s*(?::[^=]+)?=\\s*\\{([\\s\\S]{0,400}?)\\};`,
        ).exec(src) ??
        new RegExp(
          `function\\s+${name}\\s*\\([^)]*\\)[^{]*\\{\\s*return\\s*\\{([\\s\\S]{0,400}?)\\};`,
        ).exec(src);
      if (def) text += def[1];
    }
    return text;
  }

  function delegated(src: string, arg: string): boolean {
    return (
      /^\s*\{\s*where\s*,/.test(arg) &&
      /\bwhere:\s*Prisma\.\w+WhereInput/.test(src)
    );
  }

  it('finds no unscoped query', () => {
    const gaps: string[] = [];
    for (const file of financeSourceFiles()) {
      const src = readFileSync(file, 'utf8');
      for (const m of src.matchAll(CALL)) {
        const model = m[1];
        const arg = argumentText(src, (m.index ?? 0) + m[0].length);
        if (delegated(src, arg)) continue;
        if (model === 'tenants' && /where:\s*\{\s*id:\s*tenantId/.test(arg))
          continue;
        const text = resolved(src, arg);
        const line = src.slice(0, m.index).split('\n').length;
        const where = `${path.relative(FINANCE_COLLECTION_ROOT, file)}:${line} ${model}.${m[2]}`;
        if (!/tenant_id/.test(text)) gaps.push(`${where} missing tenant_id`);
        else if (
          modelsWithOrg.has(model) &&
          !/organization_id|OrganizationWhere\(|organizationIds/.test(text)
        ) {
          gaps.push(`${where} missing organization_id`);
        }
      }
    }
    expect(gaps).toEqual([]);
  });
});
