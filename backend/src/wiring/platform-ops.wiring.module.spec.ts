/**
 * The platform operations aggregate boots as one graph, the application imports
 * it, and the national-exam reader reads what the school writer publishes.
 */
import 'reflect-metadata';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { GovernedKcseAnalyticsService } from '../analytics/governed-kcse-analytics.service';
import { KcseResultsController } from '../analytics/governed-kcse-results.controller';
import { KcseResultsModule } from '../analytics/governed-kcse-results.module';
import { KcseResultsService } from '../analytics/governed-kcse-results.service';
import { GOVERNED_KCSE_ROWS } from '../analytics/governed-kcse-rows.helper';
import { KcseAnalyticsModule } from '../analytics/kcse-analytics.module';
import { KcseAnalyticsService } from '../analytics/kcse-analytics.service';
import { EvidenceHoldsController } from '../files/usage/governed-evidence-holds.controller';
import { EvidenceHoldsModule } from '../files/usage/governed-evidence-holds.module';
import { EvidenceHoldsService } from '../files/usage/governed-evidence-holds.service';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { PlatformOpsWiringModule } from './platform-ops.wiring.module';

it('imports the school modules', () => {
  const imported: unknown = Reflect.getMetadata(
    'imports',
    PlatformOpsWiringModule,
  );
  expect(imported).toEqual([EvidenceHoldsModule, KcseResultsModule]);
});

it('boots as one graph and binds the national exam reader', async () => {
  // The globals the application supplies; no environment file is read.
  const testing = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      PrismaModule,
      PlatformOpsWiringModule,
      KcseAnalyticsModule,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue({})
    .compile();
  for (const token of [
    EvidenceHoldsController,
    EvidenceHoldsService,
    KcseResultsController,
    KcseResultsService,
  ])
    expect(testing.get(token, { strict: false })).toBeInstanceOf(token);
  expect(testing.get(KcseAnalyticsService, { strict: false })).toBeInstanceOf(
    GovernedKcseAnalyticsService,
  );
  expect(testing.get(GOVERNED_KCSE_ROWS, { strict: false })).toBeInstanceOf(
    Function,
  );
});
