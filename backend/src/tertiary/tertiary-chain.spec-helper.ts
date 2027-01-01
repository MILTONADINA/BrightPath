import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { idempotencyKeyStore } from '../common/testing/idempotency-key-store.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryAdmissionListsController } from './tertiary-admission-lists.controller';
import { TertiaryAdmissionListsService } from './tertiary-admission-lists.service';
import { TertiaryAdmissionReadController } from './tertiary-admission-read.controller';
import { TertiaryAdmissionReadService } from './tertiary-admission-read.service';
import { TertiaryAdmissionController } from './tertiary-admission.controller';
import { TertiaryAdmissionService } from './tertiary-admission.service';
import { TertiaryAdmissionDecisionService } from './tertiary-admission-decision.service';
import { TertiaryDraftController } from './tertiary-draft.controller';
import { TertiaryDraftService } from './tertiary-draft.service';
import { TertiaryEnrolmentController } from './tertiary-enrolment.controller';
import { TertiaryEnrolmentService } from './tertiary-enrolment.service';
import { TertiaryIdentifierService } from './tertiary-identifier.service';
import { TertiaryOfferResponseService } from './tertiary-offer-response.service';
import { TertiaryPolicyController } from './tertiary-policy.controller';
import { TertiaryPolicyService } from './tertiary-policy.service';
import { TertiaryProgrammeController } from './tertiary-programme.controller';
import { TertiaryProgrammeService } from './tertiary-programme.service';
import { seedLearner } from './programme-enrolment.spec-helper';
import {
  makeWorld,
  SCHOOL,
  SIBLING_SCHOOL,
  TENANT,
  type TertiaryWorld,
} from './tertiary.spec-helper';

/** One person per duty; none of them holds a role. */
export const person = (n: number) =>
  `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const DRAFTER = person(1);
export const PUBLISHER = person(2);
export const CLERK = person(3);
export const REVIEWER_P = person(4);
export const RESPONDER = person(5);
export const REGISTRAR = person(6);
export const STRANGER = person(7);

export const PROGRAMME = '99999999-0000-4000-8000-000000000001';

export interface ChainState {
  grants: Map<string, Set<string>>;
  tenant: string;
  support: boolean;
  proven: boolean;
  expired: boolean;
  /** Every grant holder also holds the grant at the sibling school. */
  twoSchools: boolean;
  /** The school the session acts for. */
  acting: string;
}

export interface Chain {
  app: INestApplication;
  w: TertiaryWorld;
  state: ChainState;
  learner: string;
  applicantUser: string;
}

const defaultGrants = () =>
  new Map<string, Set<string>>(
    (
      [
        [DRAFTER, ['tertiary.policy.publish', 'tertiary.programme.publish']],
        [PUBLISHER, ['tertiary.policy.publish', 'tertiary.programme.publish']],
        [CLERK, ['tertiary.application.submit']],
        [REVIEWER_P, ['tertiary.application.review']],
        [RESPONDER, ['tertiary.offer.respond']],
        [REGISTRAR, ['tertiary.enrolment.create']],
      ] as const
    ).map(([who, held]) => [who, new Set(held)]),
  );

function store(w: TertiaryWorld, state: ChainState) {
  const keys = idempotencyKeyStore();
  const grantsFor = (where: Record<string, unknown>) => {
    const held = state.grants.get(String(where.principal_id));
    const asked = JSON.stringify(where);
    const byCapability = asked.includes('"has"');
    const school =
      typeof where.organization_id === 'string'
        ? where.organization_id
        : SCHOOL;
    const match =
      held &&
      where.tenant_id === TENANT &&
      (school === SCHOOL || (state.twoSchools && school === SIBLING_SCHOOL)) &&
      [...held].some((c) => !byCapability || asked.includes(`"${c}"`));
    if (!match) return [];
    const schools =
      !where.organization_id && state.twoSchools
        ? [SCHOOL, SIBLING_SCHOOL]
        : [school];
    return schools.map((id) => ({
      id: `grant-${id}`,
      organization_id: id,
      mfa_condition: 'NONE',
    }));
  };
  const client = (inner: object): object =>
    new Proxy(inner, {
      get(target, field): unknown {
        if (field === 'access_grants')
          return { findMany: (a: { where: never }) => grantsFor(a.where) };
        if (field === 'access_grant_revocations') return { findMany: () => [] };
        if (field === 'organizations')
          return {
            findFirst: (a: { where: { id?: unknown } }) => ({
              id:
                state.twoSchools && a.where.id === SIBLING_SCHOOL
                  ? SIBLING_SCHOOL
                  : SCHOOL,
            }),
          };
        if (field === 'profiles')
          return {
            findFirst: () => ({ status: 'active', archived_at: null }),
          };
        if (field === '$queryRaw' && state.expired)
          return (q: { sql: string }) =>
            q.sql.includes('auth.mfa_factors') ? [] : [{ now: new Date() }];
        return Reflect.get(target, field);
      },
    });
  return new Proxy(w.prisma, {
    get(target, field): unknown {
      if (field === 'idempotency_keys') return keys;
      if (field === '$transaction')
        return (work: (tx: object) => Promise<object>) =>
          target.$transaction((tx) => work(client(tx)));
      if (field === 'then') return undefined;
      return Reflect.get(client(target), field);
    },
  });
}

export async function chain(): Promise<Chain> {
  const w = makeWorld();
  const learner = seedLearner(w, 1);
  const applicantUser = String(w.db.rows('students')[0].profile_id);
  w.db.seed('academic_programs', {
    id: PROGRAMME,
    tenant_id: TENANT,
    academic_departments: {
      tenant_id: TENANT,
      faculties: { tenant_id: TENANT, organization_id: SCHOOL },
    },
    code: 'TEST',
    name: 'Test programme',
    duration_years: 3,
    program_type: 'degree',
    is_active: true,
  });
  const state: ChainState = {
    grants: defaultGrants(),
    tenant: TENANT,
    support: false,
    proven: true,
    expired: false,
    twoSchools: false,
    acting: SCHOOL,
  };
  const module = await Test.createTestingModule({
    controllers: [
      TertiaryDraftController,
      TertiaryAdmissionListsController,
      TertiaryPolicyController,
      TertiaryProgrammeController,
      TertiaryAdmissionController,
      TertiaryAdmissionReadController,
      TertiaryEnrolmentController,
    ],
    providers: [
      TertiaryDraftService,
      TertiaryAdmissionListsService,
      TertiaryPolicyService,
      TertiaryProgrammeService,
      TertiaryAdmissionService,
      TertiaryAdmissionReadService,
      TertiaryAdmissionDecisionService,
      TertiaryOfferResponseService,
      TertiaryEnrolmentService,
      TertiaryIdentifierService,
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      { provide: PrismaService, useValue: store(w, state) },
      { provide: AuditService, useValue: w.audit },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        const req = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          user?: Record<string, unknown>;
        }>();
        const sub = String(req.headers['x-person']);
        req.user = {
          sub,
          sessionId: 'session-1',
          tenant_id: state.tenant,
          actorSub: state.support ? 'support' : undefined,
          // Labels alone must admit nobody.
          role: 'school_administrator',
          roles: ['school_administrator', 'registrar', 'super_admin'],
        };
        const snapshot = {
          kind: 'request' as const,
          subjectId: sub,
          tenantId: state.tenant,
          leafSchoolId: state.acting,
          userActive: true,
          tenantActive: true,
          subscriptionActive: true,
          assurance: 'aal2' as const,
          revoked: false,
          capabilities: new Set<string>(),
          takenAt: new Date().toISOString(),
          mfa: { sessionProven: state.proven },
        };
        attachSnapshot(req, snapshot);
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  await app.init();
  return { app, w, state, learner, applicantUser };
}
