/** F03: real module composition must preserve CONTROL_PLANE job semantics. */
import { type INestApplication, type Provider } from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request = require('supertest');
import { TertiaryNoticeDispatchCronController } from '../attendance/tertiary-notice-dispatch-cron.controller';
import { TertiaryNoticeDispatchService } from '../attendance/tertiary-notice-dispatch.service';
import { CommonModule } from '../common/common.module';
import { EncryptionService } from '../common/encryption.service';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { SentryService } from '../common/monitoring/sentry.service';
import { PrismaService } from '../prisma/prisma.service';
import { createProductionBootProbe } from './production-boot-probe.helper';
import { installProductionBoot } from './production-boot-policy.loader';
import { productionInterceptors } from './production-response-chain.spec-helper';
import { ReleaseAuthorityBootInstallationStore } from './release-authority-boot-installation.service';
import { RELEASE_AUTHORITY_BOOT } from './release-authority-gate.helper';
import { ReleaseAuthorityModule } from './release-authority.module';
import { generatePractice } from './testing/practice-generated-root.fixtures';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from './testing/release-authority-pglite.fixtures';

jest.setTimeout(120_000);

// Imported modules own their real providers. Only root registrations are copied
// from the source-bound production chain; do not install a repaired test order.
function rootInterceptors(): Provider[] {
  const imported = [CommonModule, ReleaseAuthorityModule].flatMap(
    (module): Provider[] =>
      Reflect.getMetadata(MODULE_METADATA.PROVIDERS, module),
  );
  return productionInterceptors().filter(
    (provider) => !imported.includes(provider),
  );
}

describe('F03 production scheduler response composition', () => {
  const env = { ...process.env };
  let app: INestApplication;
  let db: ReleaseAuthorityDb;
  const dispatchDue = jest.fn(async () => ({
    skipped: 'schema_pending',
    scopes: 3,
    claimed: 2,
    providerConfigured: false,
    private_payload: 'must-not-escape',
  }));
  const counters = { scopes: 3, claimed: 2, providerConfigured: false };

  beforeAll(async () => {
    const practice = generatePractice(
      'practice-f03-scheduler',
      'practice-local',
      'v3',
    );
    db = await startReleaseAuthorityDb();
    // The scheduler run re-reads the emergency state uncached and fails closed when it
    // is unreadable (SEC-109); give this throwaway database the enabled state row.
    await db.prisma.$executeRaw`CREATE TABLE public.release_control_state (
      id integer PRIMARY KEY, emergency_disabled boolean NOT NULL DEFAULT false
    )`;
    await db.prisma
      .$executeRaw`INSERT INTO public.release_control_state (id) VALUES (1)`;
    const probe = await createProductionBootProbe(practice.env, db.prisma, {
      artifactRoot: practice.artifact_root,
    });
    const installed = await installProductionBoot(
      practice.env,
      probe,
      new ReleaseAuthorityBootInstallationStore(db.prisma),
    );
    expect(installed.findings).toEqual([]);
    process.env.NODE_ENV = 'production';
    process.env.CRON_SECRET = 'test-token-1';
    const module = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
        CommonModule,
        ReleaseAuthorityModule,
      ],
      controllers: [TertiaryNoticeDispatchCronController],
      providers: [
        { provide: TertiaryNoticeDispatchService, useValue: { dispatchDue } },
        { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
        ...rootInterceptors(),
      ],
    })
      // Unrelated health/control-plane adapters are not exercised by this job.
      .useMocker(() => ({}))
      .overrideProvider(PrismaService)
      .useValue(db.prisma)
      .overrideProvider(RELEASE_AUTHORITY_BOOT)
      .useValue(installed.source)
      .overrideProvider(EncryptionService)
      .useValue({})
      .overrideProvider(SentryService)
      .useValue({ setUser: () => undefined, clearUser: () => undefined })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    await db?.stop();
    process.env = env;
  });

  it('keeps schema-pending outcome, terminal audit and exact closed counters through the production chain', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/internal/cron/tertiary-notice-dispatch')
      .set('Authorization', 'Bearer test-token-1')
      .expect(200);
    const result = response.body.data ?? response.body;
    const facts = await db.prisma.control_plane_audit_facts.findMany({
      where: { resource_type: 'scheduled_control_plane_run' },
      orderBy: { created_at: 'asc' },
    });
    // Independent assertions expose all three symptoms in the failing run.
    expect({
      outcome: result.outcome,
      ok: result.ok,
      audit: facts.map((fact) => fact.outcome_code),
      counters: result.counters,
    }).toEqual({
      outcome: 'SCHEMA_PENDING',
      ok: false,
      audit: ['STARTED', 'SCHEMA_PENDING'],
      counters,
    });
    expect(result.outcome).not.toBe('SUCCEEDED');
    expect(facts[1].outcome_code).toBe(result.outcome);
    expect(facts[1].details).toMatchObject(counters);
    expect(JSON.stringify(facts)).not.toContain('must-not-escape');
    expect(response.body).toEqual({
      success: true,
      data: {
        ok: false,
        receipt_id: expect.any(String),
        outcome: 'SCHEMA_PENDING',
        counters,
      },
      meta: { timestamp: expect.any(String) },
    });
    expect(dispatchDue).toHaveBeenCalledTimes(1);
    const replay = await request(app.getHttpServer())
      .get('/api/v1/internal/cron/tertiary-notice-dispatch')
      .set('Authorization', 'Bearer test-token-1')
      .expect(200);
    expect(replay.body.data).toEqual({ ...result, replayed: true });
    expect(dispatchDue).toHaveBeenCalledTimes(1);
    process.stdout.write(
      'F03_SCHEDULER outcome=SCHEMA_PENDING ok=false audit=STARTED,SCHEMA_PENDING counters=exact replay_effects=0\n',
    );
  });
});
