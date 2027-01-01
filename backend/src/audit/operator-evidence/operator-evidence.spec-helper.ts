/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-call -- an in-memory store double */
/** Feature 55 US-55.5: the operator routes over an in-memory store. */
import { HttpException, ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { operatorGrantTables } from '../../auth/role-grants/authority-source.operator-grant.spec-helper';
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import {
  OPERATOR,
  elevationWorld,
} from '../../auth/role-grants/authority-source.route.spec-helper';
import { RoleGrantCohortProfilesGrants } from '../../auth/role-grants/role-grant-module-adapters';
import { RoleGrantResolver } from '../../auth/role-grants/role-grant.resolver';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  COHORT_PROFILE_CAPABILITY_GRANTS,
  COHORT_PROFILE_STEP_UP,
} from '../../cohort-profiles/cohort-profiles-capability.port';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import { AbuseBudgetService } from '../../common/abuse-budget/abuse-budget.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ApiProviderObservabilityService } from '../api-provider-observability.service';
import { ProductionSignalService } from '../production-signal.service';
import { OperatorEvidenceController } from './operator-evidence.controller';
import { OperatorEvidenceService } from './operator-evidence.service';

import { of } from 'rxjs';
export const CAPABILITY = 'ops.operation_evidence.record';
export const OPERATION = 'audit.operation_evidence.read';
export const COMMIT = 'c'.repeat(40);
export const OUTSIDER = '55555555-5555-4555-8555-555555555555';

type Row = Record<string, any>;

function store(grantHolders: () => string[]) {
  const links: Row[] = [];
  const records: Row[] = [];
  const recordOf = (link: Row) => records.find((r) => r.id === link.id);
  const current = (link: Row) =>
    !!recordOf(link) && !records.some((r) => r.supersedes_id === link.id);
  const matches = (link: Row, where: Row) =>
    Object.entries(where).every(([key, value]) =>
      key === 'operator_record' ? current(link) : link[key] === value,
    );
  const joined = (link: Row) => ({ ...link, operator_record: recordOf(link) });
  const grantTables = operatorGrantTables(grantHolders);
  const db: Row = {
    ...grantTables,
    profiles: {
      ...grantTables.profiles,
      findFirst: ({ where }: Row) =>
        Promise.resolve(
          where.id === OPERATOR
            ? { status: 'active', archived_at: null }
            : null,
        ),
    },
    access_grant_revocations: { findMany: () => Promise.resolve([]) },
    operation_evidence_links: {
      findMany: ({ where }: Row) =>
        Promise.resolve(links.filter((l) => matches(l, where)).map(joined)),
      findFirst: ({ where }: Row) =>
        Promise.resolve(links.find((l) => matches(l, where)) ?? null),
      create: ({ data }: Row) => {
        links.push(data);
        return Promise.resolve(data);
      },
    },
    operation_evidence_operator_records: {
      findUnique: ({ where }: Row) => {
        const row = records.find((r) => r.intent_id === where.intent_id);
        return Promise.resolve(
          row ? { ...row, link: links.find((l) => l.id === row.id) } : null,
        );
      },
      create: ({ data }: Row) => {
        records.push(data);
        return Promise.resolve(data);
      },
    },
    $executeRaw: () => Promise.resolve(1),
  };
  db.$transaction = (work: (tx: Row) => unknown) => work(db);
  return { db, links, records };
}

export async function operatorEvidenceWorld(
  options: {
    rostered?: boolean;
    platformGrant?: boolean;
    commit?: string;
    stepUp?: boolean;
    stepUpAfterLock?: boolean;
    grantAfterLock?: boolean;
  } = {},
) {
  const w = elevationWorld('operator', CAPABILITY, options);
  let holds = options.platformGrant !== false;
  const data = store(() => (holds ? [OPERATOR] : []));
  const user: { sub: string; actorSub?: string } = { sub: OPERATOR };
  const replay = { stored: false };
  const module = await Test.createTestingModule({
    controllers: [OperatorEvidenceController],
    providers: [
      OperatorEvidenceService,
      CohortProfilesAccessService,
      RoleGrantCohortProfilesGrants,
      ApiProviderObservabilityService,
      {
        provide: COHORT_PROFILE_CAPABILITY_GRANTS,
        useExisting: RoleGrantCohortProfilesGrants,
      },
      {
        provide: COHORT_PROFILE_STEP_UP,
        useValue: {
          hasFreshElevation: (
            _a: string,
            _c: string,
            _r: unknown,
            tx?: unknown,
          ) =>
            Promise.resolve(
              tx ? (options.stepUpAfterLock ?? true) : (options.stepUp ?? true),
            ),
        },
      },
      { provide: AuthoritySourceResolver, useValue: w.resolver },
      { provide: RoleGrantResolver, useValue: {} },
      { provide: PrismaService, useValue: data.db },
      {
        provide: ConfigService,
        useValue: {
          get: (key: string) =>
            key === 'VERCEL_GIT_COMMIT_SHA'
              ? (options.commit ?? COMMIT)
              : undefined,
        },
      },
      {
        provide: ProductionSignalService,
        useValue: { record: () => undefined },
      },
      {
        provide: AbuseBudgetService,
        useValue: { reserve: () => Promise.resolve({ allowed: true }) },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: any) => {
        context.switchToHttp().getRequest().user = { ...user };
        return true;
      },
    })
    .compile();
  const app: INestApplication = module.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalInterceptors({
    intercept: (_context, next) => (replay.stored ? of({}) : next.handle()),
  });
  const thrown: unknown[] = [];
  app.useGlobalFilters({
    catch: (error: HttpException, host) => {
      thrown.push(error);
      host
        .switchToHttp()
        .getResponse<{ status(code: number): { send(body: unknown): void } }>()
        .status(error.getStatus())
        .send(error.getResponse());
    },
  });
  await app.init();
  if (options.grantAfterLock === false) {
    // The grant ends while the writer waits for the lock.
    data.db.$executeRaw = () => {
      holds = false;
      return Promise.resolve(1);
    };
  }
  return {
    app,
    data,
    user,
    replay,
    thrown,
    http: () => request(app.getHttpServer()),
  };
}
