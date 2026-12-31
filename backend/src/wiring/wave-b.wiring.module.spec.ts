/**
 * The wave b aggregate: it imports every module the wave added or changed, and
 * the application boots them as one graph with every provider and controller
 * resolvable.
 */
import 'reflect-metadata';
import type { Provider, Type } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { AuditModule } from '../audit/audit.module';
import { RedirectAllowlistLifecycleModule } from '../common/security-content/redirect-allowlist-lifecycle.module';
import { SecurityContentModule } from '../common/security-content/security-content.module';
import { SecurityProfileLifecycleModule } from '../common/session-custody/security-profile-lifecycle.module';
import { OfflineModule } from '../offline/offline.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { ReportCardDeliveryModule } from '../record-boundaries/report-cards/report-card-delivery.module';
import { RecordBoundariesReportCardIssuesModule } from '../record-boundaries/report-cards/report-card-issues.module';
import { SecurityGovernanceModule } from '../security-ops/security-governance.module';
import { SecurityOpsModule } from '../security-ops/security-ops.module';
import { SyncModule } from '../sync/sync.module';
import { WaveBWiringModule } from './wave-b.wiring.module';

const MODULES: Type<object>[] = [
  ApproverGrantsModule,
  AuditModule,
  OfflineModule,
  RecordBoundariesReportCardIssuesModule,
  RedirectAllowlistLifecycleModule,
  ReportCardDeliveryModule,
  SecurityContentModule,
  SecurityGovernanceModule,
  SecurityOpsModule,
  SecurityProfileLifecycleModule,
  SyncModule,
];

const isClass = (value: unknown): value is Type<object> =>
  typeof value === 'function';
const isProvider = (value: unknown): value is Provider =>
  isClass(value) ||
  (typeof value === 'object' && value !== null && 'provide' in value);

const tokenOf = (provider: Provider) =>
  typeof provider === 'function' ? provider : provider.provide;

function listedIn(key: string, module: Type<object>): unknown[] {
  const listed: unknown = Reflect.getMetadata(key, module) ?? [];
  return Array.isArray(listed) ? listed : [];
}

const tokensOf = (module: Type<object>) => [
  ...listedIn('providers', module).filter(isProvider).map(tokenOf),
  ...listedIn('controllers', module).filter(isClass),
];

it('imports every module of the wave', () => {
  const imported: unknown = Reflect.getMetadata('imports', WaveBWiringModule);
  expect(imported).toEqual(expect.arrayContaining(MODULES));
});

it('boots as one graph and resolves every provider and controller', async () => {
  // The globals the application supplies; no environment file is read.
  const testing = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      PrismaModule,
      WaveBWiringModule,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue({})
    .compile();
  const contextId = ContextIdFactory.create();
  testing.registerRequestByContextId({ user: {} }, contextId);
  let resolved = 0;
  for (const module of MODULES) {
    for (const token of tokensOf(module)) {
      await expect(
        testing.resolve(token, contextId, { strict: false }),
      ).resolves.toBeDefined();
      resolved += 1;
    }
  }
  expect(resolved).toBeGreaterThan(60);
});
