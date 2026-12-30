/**
 * Feature 25 FR-002/FR-004, BP-ERROR-CONTRACT-001,
 * BP-BLUEPRINT-0389-AC-001; INV-AUTHZ-048 (extended): finance refusals
 * carry a registered code, never the unregistered FORBIDDEN status
 * fallback. The scan reads the real non-test source of finance, finance-*
 * and financial, so a new bare refusal fails here.
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ErrorCode } from '../common/errors/error-codes';
import { registryEntryFor } from '../common/errors/error-contract.registry';
import { filterException } from '../common/filters/error-envelope.fixture';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { FinanceGatewaysService } from './finance-gateways.service';
import { resolveStatementStudentScope } from './finance-statement-students-scope.helper';
import { financeForbidden } from './finance-refusal';
import {
  codeOf,
  throwArguments,
} from '../common/testing/finance-refusal-source-scan';
import { FinanceGatewaySettingsController } from './finance-gateway-settings.controller';
import { FinanceStudentsController } from './finance-students.controller';
import { FinanceStudentsService } from './finance-students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { EntitlementsService } from '../entitlements/entitlements.service';

const SRC = join(__dirname, '..');
const MODULES = readdirSync(SRC).filter(
  (d) =>
    (d === 'financial' || d.startsWith('finance')) &&
    statSync(join(SRC, d)).isDirectory(),
);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return name.endsWith('.ts') && !/\.(spec|test)\.ts$/.test(name)
      ? [path]
      : [];
  });
}

const files = [
  ...MODULES.flatMap((d) => sourceFiles(join(SRC, d))),
  join(SRC, 'finance.controller.ts'),
];

describe('INV-AUTHZ-048 finance refusals carry a registered code', () => {
  it('scans the finance modules and finds the throw sites', () => {
    expect(MODULES).toEqual(
      expect.arrayContaining(['finance', 'finance-collection', 'financial']),
    );
    const sites = files.flatMap((f) => throwArguments(readFileSync(f, 'utf8')));
    expect(sites.length).toBeGreaterThan(0);
  });

  it('no new ForbiddenException( in finance source lacks a registered code argument', () => {
    const offenders: string[] = [];
    for (const file of files) {
      for (const arg of throwArguments(readFileSync(file, 'utf8'))) {
        const code = codeOf(arg);
        if (code === null || registryEntryFor(code)?.status !== 403) {
          offenders.push(
            `${file.slice(SRC.length + 1)}: ${arg.trim().slice(0, 60)}`,
          );
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('financeForbidden answers 403 OPERATION.NOT_PERMITTED, keeps the message, adds no details', () => {
    const error = financeForbidden('No tenant context');
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(error.getStatus()).toBe(403);
    expect(error.getResponse()).toEqual({
      statusCode: 403,
      error: 'Forbidden',
      code: ErrorCode.OPERATION_NOT_PERMITTED,
      message: 'No tenant context',
    });
    expect(registryEntryFor(ErrorCode.OPERATION_NOT_PERMITTED)).not.toBeNull();
  });

  it('the FEATURE_NOT_ENTITLED code the mobile-money guard already sends is registered, still 403', () => {
    expect(registryEntryFor('FEATURE_NOT_ENTITLED')?.status).toBe(403);
  });

  it('detects whitespace, aliased and namespace constructors without matching comments or strings', () => {
    expect(
      throwArguments(`
      import { ForbiddenException as Denied } from '@nestjs/common';
      import * as Nest from '@nestjs/common';
      // new ForbiddenException('comment');
      const text = "new ForbiddenException('string')";
      new ForbiddenException ('plain');
      new Denied('alias');
      new Nest.ForbiddenException('namespace');
    `),
    ).toEqual(["'plain'", "'alias'", "'namespace'"]);
    expect(
      codeOf("{ message: 'code: ErrorCode.OPERATION_NOT_PERMITTED' }"),
    ).toBeNull();
    expect(codeOf("{ details: { code: 'FEATURE_NOT_ENTITLED' } }")).toBeNull();
    expect(codeOf('{ code: ErrorCode.OPERATION_NOT_PERMITTED }')).toBe(
      ErrorCode.OPERATION_NOT_PERMITTED,
    );
    expect(codeOf('{ "code": "FEATURE_NOT_ENTITLED" }')).toBe(
      'FEATURE_NOT_ENTITLED',
    );
    expect(registryEntryFor('NOT_A_REGISTERED_CODE')).toBeNull();
  });

  it('serializes a registered, non-retryable denial through the real filter', () => {
    const result = filterException(
      financeForbidden('No tenant context'),
      '/api/v1/finance/gateways',
    );
    expect(result.status).toBe(403);
    expect(result.body.error).toMatchObject({
      code: ErrorCode.OPERATION_NOT_PERMITTED,
      message_key: registryEntryFor(ErrorCode.OPERATION_NOT_PERMITTED)
        ?.message_key,
      retryable: false,
      client_transition: registryEntryFor(ErrorCode.OPERATION_NOT_PERMITTED)
        ?.client_transition,
    });
    expect(result.body.error).not.toHaveProperty('details');
    expect(result.body.error.correlation_id).toEqual(expect.any(String));
  });

  it('the gateway refuses missing tenant context with a registered code before reads or writes', async () => {
    const prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue(null) },
      payment_gateways: { findFirst: jest.fn() },
    };
    const settings = { upsertForTenant: jest.fn() };
    const module = await Test.createTestingModule({
      providers: [
        FinanceGatewaysService,
        { provide: PrismaService, useValue: prisma },
        { provide: FinanceGatewaySettingsService, useValue: settings },
      ],
    }).compile();
    const error: unknown = await module
      .get(FinanceGatewaysService)
      .toggle('caller', 'gateway', true)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(
      filterException(error, '/api/v1/finance/gateways').body.error,
    ).toMatchObject({
      code: ErrorCode.OPERATION_NOT_PERMITTED,
      message_key: registryEntryFor(ErrorCode.OPERATION_NOT_PERMITTED)
        ?.message_key,
    });
    expect(prisma.payment_gateways.findFirst).not.toHaveBeenCalled();
    expect(settings.upsertForTenant).not.toHaveBeenCalled();
    await module.close();
  });

  it.each(['explicit school', 'ambiguous inferred school'])(
    'wraps shared school-scope refusals without adding record details or reading students: %s',
    async (scenario) => {
      const inferred = scenario === 'ambiguous inferred school';
      const prisma = {
        profiles: {
          findUnique: jest.fn().mockResolvedValue({
            tenant_id: 'tenant',
            organization_id: inferred ? null : 'school-a',
          }),
        },
        organizations: {
          findFirst: jest.fn().mockResolvedValue({ id: 'school-b' }),
          findMany: jest
            .fn()
            .mockResolvedValue([{ id: 'school-a' }, { id: 'school-b' }]),
        },
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue(
              inferred
                ? [{ role: 'admin', organization_id: null }]
                : [{ role: 'bursar', organization_id: 'school-a' }],
            ),
        },
        students: { findMany: jest.fn() },
      };
      const module = await Test.createTestingModule({
        providers: [{ provide: PrismaService, useValue: prisma }],
      }).compile();
      const error: unknown = await resolveStatementStudentScope(
        module.get(PrismaService),
        'caller',
        inferred ? undefined : 'school-b',
      ).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ForbiddenException);
      expect(
        filterException(error, '/api/v1/finance/students/list-for-statements')
          .body.error,
      ).toMatchObject({
        code: ErrorCode.OPERATION_NOT_PERMITTED,
        message_key: registryEntryFor(ErrorCode.OPERATION_NOT_PERMITTED)
          ?.message_key,
      });
      expect(filterException(error).body.error).not.toHaveProperty('details');
      expect(prisma.students.findMany).not.toHaveBeenCalled();
      await module.close();
    },
  );

  it.each(['missing tenant', 'explicit school', 'ambiguous inferred school'])(
    'HTTP refusal uses the registered error contract before effects: %s',
    async (scenario) => {
      const missingTenant = scenario === 'missing tenant';
      const inferred = scenario === 'ambiguous inferred school';
      const prisma = {
        profiles: {
          findUnique: jest.fn().mockResolvedValue(
            missingTenant
              ? null
              : {
                  tenant_id: 'tenant',
                  organization_id: inferred ? null : 'school-a',
                },
          ),
        },
        organizations: {
          findFirst: jest.fn().mockResolvedValue({ id: 'school-b' }),
          findMany: jest
            .fn()
            .mockResolvedValue([{ id: 'school-a' }, { id: 'school-b' }]),
        },
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue(
              inferred
                ? [{ role: 'admin', organization_id: null }]
                : [{ role: 'bursar', organization_id: 'school-a' }],
            ),
        },
        students: { findMany: jest.fn(), count: jest.fn() },
        payment_gateways: { findFirst: jest.fn() },
      };
      const settings = { upsertForTenant: jest.fn() };
      const testing = await Test.createTestingModule({
        controllers: [
          FinanceGatewaySettingsController,
          FinanceStudentsController,
        ],
        providers: [
          FinanceGatewaysService,
          FinanceStudentsService,
          { provide: PrismaService, useValue: prisma },
          { provide: FinanceGatewaySettingsService, useValue: settings },
          { provide: EntitlementsService, useValue: {} },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({
          canActivate(context: ExecutionContext) {
            Object.assign(context.switchToHttp().getRequest(), {
              user: { sub: 'caller' },
              organizationScope: { tenantWide: true, organizationIds: [] },
            });
            return true;
          },
        })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .compile();
      const app = testing.createNestApplication({ logger: false });
      app.setGlobalPrefix('api/v1');
      app.useGlobalFilters(new HttpExceptionFilter());
      try {
        await app.init();
        const response = missingTenant
          ? await request(app.getHttpServer())
              .post(
                '/api/v1/finance/payment-gateways/00000000-0000-4000-8000-000000000001/toggle',
              )
              .send({ enabled: true })
          : await request(app.getHttpServer())
              .get('/api/v1/finance/students/list-for-statements')
              .query(inferred ? {} : { school_id: 'school-b' });
        expect(response.status).toBe(403);
        expect(response.body.error).toMatchObject({
          code: ErrorCode.OPERATION_NOT_PERMITTED,
          message_key: registryEntryFor(ErrorCode.OPERATION_NOT_PERMITTED)
            ?.message_key,
          retryable: false,
          client_transition: registryEntryFor(ErrorCode.OPERATION_NOT_PERMITTED)
            ?.client_transition,
        });
        expect(response.body.error).not.toHaveProperty('details');
        expect(response.body.error.correlation_id).toEqual(expect.any(String));
        expect(prisma.students.findMany).not.toHaveBeenCalled();
        expect(prisma.students.count).not.toHaveBeenCalled();
        expect(prisma.payment_gateways.findFirst).not.toHaveBeenCalled();
        expect(settings.upsertForTenant).not.toHaveBeenCalled();
      } finally {
        await app.close();
      }
    },
  );
});
