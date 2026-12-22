import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  SECURITY_TENANT,
  securityRouteAuthentication,
  securityRoutePrisma,
} from '../common/testing/security-route-principal.spec-helper';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { SettingsAiService } from './settings-ai.service';
import { SettingsCommsService } from './settings-comms.service';

type Statement = { text: string; values: unknown[] };
type Settings = {
  prefix: string | null;
  suffix: string | null;
  padding: number | null;
};

/** Host-only: extracts the real table/index DDL from the baseline without applying a migration. */
describe('SEC-050 tenant-root admission-number HTTP request with actual SQL', () => {
  let app: INestApplication;
  let statements: Statement[] = [];
  const prisma = {
    ...securityRoutePrisma(),
    admission_number_settings: { findUnique: findSettings },
  };
  const baseline = readFileSync(
    join(__dirname, '../../../supabase/migrations/20260117000000_baseline.sql'),
    'utf8',
  );
  const table = baseline.match(
    /CREATE TABLE "public"\."admission_number_settings" \([\s\S]*?\n\);/,
  )?.[0];
  const index = baseline.match(
    /CREATE UNIQUE INDEX "admission_number_settings_tenant_id_key"[^;]*;/,
  )?.[0];

  function execute(statement: Statement): Record<string, unknown>[] {
    if (!table || !index)
      throw new Error('Admission number migration DDL missing');
    statements.push({ text: statement.text, values: statement.values });
    return JSON.parse(
      execFileSync(
        process.execPath,
        [join(__dirname, 'admission-number.SEC-050.pglite-runner.mjs')],
        {
          input: JSON.stringify({ ddl: `${table}\n${index}`, statements }),
          timeout: 240_000,
          maxBuffer: 16 * 1024 * 1024,
        },
      ).toString(),
    );
  }

  async function findSettings({
    where,
  }: {
    where: { tenant_id: string };
  }): Promise<Settings | null> {
    const rows = execute({
      text: 'SELECT prefix, suffix, padding FROM public.admission_number_settings WHERE tenant_id = $1::uuid',
      values: [where.tenant_id],
    });
    const row = rows[0];
    return row
      ? {
          prefix: typeof row.prefix === 'string' ? row.prefix : null,
          suffix: typeof row.suffix === 'string' ? row.suffix : null,
          padding: typeof row.padding === 'number' ? row.padding : null,
        }
      : null;
  }

  beforeAll(async () => {
    // R3-admin-01: a tenant-wide counter now requires tenant-root authority.
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', tenant_id: SECURITY_TENANT, organization_id: null },
    ]);
    const assuranceRead = prisma.$queryRaw.getMockImplementation();
    prisma.$queryRaw.mockImplementation((query: Statement) => {
      if (query.text.includes('admission_number_settings'))
        return Promise.resolve(execute(query));
      return assuranceRead?.(query);
    });
    const mod = await Test.createTestingModule({
      controllers: [SettingsController],
      providers: [
        SettingsService,
        SettingsAiService,
        { provide: SettingsCommsService, useValue: {} },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(securityRouteAuthentication)
      .compile();
    app = mod.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });
  afterAll(async () => app?.close());
  beforeEach(() => {
    statements = [];
    jest.clearAllMocks();
  });

  it('SEC-050 missing settings row seeds and advances for a tenant-root admin, never 500', async () => {
    const first = await request(app.getHttpServer())
      .get('/api/v1/settings/admission-numbers/next')
      .expect(200);
    const second = await request(app.getHttpServer())
      .get('/api/v1/settings/admission-numbers/next')
      .expect(200);
    expect(first.text).toBe('0001');
    expect(second.text).toBe('0002');
    expect(prisma.user_roles.findMany).toHaveBeenCalledTimes(2);
    expect(
      execute({
        text: 'SELECT tenant_id, current_number FROM public.admission_number_settings',
        values: [],
      }),
    ).toEqual([{ tenant_id: SECURITY_TENANT, current_number: 3 }]);
  }, 260_000);

  it('SEC-050 configured tenant-root request preserves formatting and increments the actual counter', async () => {
    execute({
      text: 'INSERT INTO public.admission_number_settings (tenant_id, prefix, suffix, padding, current_number) VALUES ($1::uuid, $2, $3, $4, $5)',
      values: [SECURITY_TENANT, 'ADM-', '/26', 5, 42],
    });
    const res = await request(app.getHttpServer())
      .get('/api/v1/settings/admission-numbers/next')
      .expect(200);
    expect(res.text).toBe('ADM-00042/26');
    expect(
      execute({
        text: 'SELECT current_number FROM public.admission_number_settings',
        values: [],
      }),
    ).toEqual([{ current_number: 43 }]);
  }, 260_000);
});
