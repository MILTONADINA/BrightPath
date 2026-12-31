/**
 * Wave f registration: the aggregate module boots with the real providers of
 * every wave module and resolves each controller and provider of each.
 */
import 'reflect-metadata';
import type { Type } from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { ConfigModule } from '@nestjs/config';
import { ContextIdFactory } from '@nestjs/core';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { GovernedKcseAnalyticsService } from '../analytics/governed-kcse-analytics.service';
import { KcseResultsModule } from '../analytics/governed-kcse-results.module';
import { GOVERNED_KCSE_ROWS } from '../analytics/governed-kcse-rows.helper';
import { KcseAnalyticsModule } from '../analytics/kcse-analytics.module';
import { KcseAnalyticsService } from '../analytics/kcse-analytics.service';
import { TertiaryAttendanceDecisionsModule } from '../attendance/tertiary-attendance-decisions.module';
import { AuditModule } from '../audit/audit.module';
import { CacheModule } from '../cache/cache.module';
import { CommonModule } from '../common/common.module';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { EvidenceHoldsModule } from '../files/usage/governed-evidence-holds.module';
import { ProviderCallbackAccountsModule } from '../integrations/governed-callback-accounts.module';
import { GOVERNED_CALLBACK_ROUTES } from '../integrations/governed-callback-routes.helper';
import { IntegrationsModule } from '../integrations/integrations.module';
import { LmsAccessGrantsModule } from '../lms/access-grants/lms-access-grants.module';
import { LmsEvidenceModule } from '../lms/evidence/lms-evidence.module';
import { LmsGovernanceModule } from '../lms/governance/lms-governance.module';
import { LmsGovernedRecordsModule } from '../lms/governed-records/lms-governed-records.module';
import { LmsApproverBindingsModule } from '../lms/lms-approver-bindings.module';
import { PrismaService } from '../prisma/prisma.service';
import { JobRetentionPoliciesModule } from '../queues/governed-job-retention.module';
import { WebhookRetentionPoliciesModule } from '../queues/governed-webhook-retention.module';
import { OperationCatalogueEntriesModule } from '../release-control/governed-operation-catalogue.module';
import { TertiaryAttendanceModule } from '../tertiary-attendance/tertiary-attendance.module';
import { WaveFWiringModule } from './wave-f.wiring.module';

const WAVE_MODULES = [
  ProviderCallbackAccountsModule,
  EvidenceHoldsModule,
  OperationCatalogueEntriesModule,
  WebhookRetentionPoliciesModule,
  JobRetentionPoliciesModule,
  KcseResultsModule,
  IntegrationsModule,
  KcseAnalyticsModule,
  LmsApproverBindingsModule,
  LmsGovernanceModule,
  LmsAccessGrantsModule,
  LmsEvidenceModule,
  LmsGovernedRecordsModule,
  TertiaryAttendanceModule,
  TertiaryAttendanceDecisionsModule,
];

type Token = string | symbol | Type<unknown>;

const isToken = (value: unknown): value is Token =>
  ['function', 'string', 'symbol'].includes(typeof value);

/** An entry without a readable token fails the test; none is skipped. */
function tokenOf(entry: unknown): Token {
  if (isToken(entry)) return entry;
  if (typeof entry === 'object' && entry !== null && 'provide' in entry) {
    if (isToken(entry.provide)) return entry.provide;
  }
  throw new Error(`unreadable provider entry ${JSON.stringify(entry)}`);
}

function declared(module: object): Token[] {
  return [MODULE_METADATA.CONTROLLERS, MODULE_METADATA.PROVIDERS].flatMap(
    (key) => {
      const entries: unknown = Reflect.getMetadata(key, module) ?? [];
      if (!Array.isArray(entries)) throw new Error(`${key} is not a list`);
      return entries.map(tokenOf);
    },
  );
}

describe('wave f aggregate module', () => {
  let app: TestingModule;
  const context = ContextIdFactory.create();

  const previousKey = process.env.ENCRYPTION_KEY;

  beforeAll(async () => {
    // A synthetic value so the application's encryption service constructs.
    process.env.ENCRYPTION_KEY = 'k'.repeat(32);
    app = await Test.createTestingModule({
      // The application's own global modules, which the wave relies on.
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        ThrottlerModule.forRoot([{ ttl: 1000, limit: 100 }]),
        CacheModule,
        CommonModule,
        AuditModule,
        WaveFWiringModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(asPrisma({}))
      .compile();
    app.registerRequestByContextId({ user: { tenant_id: 'tenant' } }, context);
  }, 120_000);

  afterAll(async () => {
    if (previousKey === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = previousKey;
    await app?.close();
  });

  it.each(WAVE_MODULES)(
    'resolves every controller and provider of %p',
    async (module) => {
      const tokens = declared(module);
      expect(tokens.length).toBeGreaterThan(0);
      for (const token of tokens) {
        const instance: unknown = await app
          .select(module)
          .resolve(token, context, { strict: true });
        expect(instance).toBeDefined();
      }
    },
  );

  it('reads published callback routes and exam results, not the unbound defaults', async () => {
    const analytics: unknown = await app
      .select(KcseAnalyticsModule)
      .resolve(KcseAnalyticsService, context);
    expect(analytics).toBeInstanceOf(GovernedKcseAnalyticsService);
    await expect(
      app.select(KcseAnalyticsModule).resolve(GOVERNED_KCSE_ROWS, context),
    ).resolves.toEqual(expect.any(Function));
    await expect(
      app.select(IntegrationsModule).resolve(GOVERNED_CALLBACK_ROUTES, context),
    ).resolves.toEqual(expect.any(Function));
  });
});
