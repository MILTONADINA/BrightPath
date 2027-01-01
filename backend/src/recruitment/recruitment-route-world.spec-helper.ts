/**
 * Feature 32 (PROVISIONAL, b0101): the SHIPPED recruitment module over an
 * in-memory database, with real RolesGuard and capability guards. Only the
 * database and the session are replaced; no `user_roles` row exists for anyone.
 */
import {
  Global,
  Module,
  ValidationPipe,
  type CallHandler,
  type ExecutionContext,
  type INestApplication,
  type NestInterceptor,
} from '@nestjs/common';
import { APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { tap } from 'rxjs';
import {
  grantWorld,
  moduleOver,
  SCHOOL,
  TENANT,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { AuditService } from '../audit/audit.service';
import { RecruitmentModule } from './recruitment.module';

/** What the last refused request threw, to read its provenNoEffect mark. */
export const lastRefusal: { error?: unknown } = {};

class CaptureRefusal implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler) {
    return next
      .handle()
      .pipe(tap({ error: (error: unknown) => (lastRefusal.error = error) }));
  }
}

@Module({
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
    { provide: APP_INTERCEPTOR, useClass: CaptureRefusal },
  ],
})
class RouteModule {}

/** The audit row is proved by its own module; here it only has to resolve. */
@Global()
@Module({
  providers: [
    { provide: AuditService, useValue: { logAwait: () => Promise.resolve() } },
  ],
  exports: [AuditService],
})
class AuditDoubleModule {}

const NOW = () => new Date();
const money = (data: Row) => ({
  compensation_min: new Prisma.Decimal(data.compensation_min as string),
  compensation_max: new Prisma.Decimal(data.compensation_max as string),
});

/** The column defaults the database would supply. */
const DEFAULTS: Record<string, (data: Row) => Row> = {
  recruitment_requisitions: () => ({ published_at: null }),
  recruitment_applications: () => ({
    version: 1,
    status: 'submitted',
    submitted_at: NOW(),
  }),
  recruitment_offers: (data) => ({
    state: 'issued',
    version_no: 1,
    supersedes_offer_id: null,
    decision_evidence_ref: null,
    decided_at: null,
    issued_at: NOW(),
    ...money(data),
  }),
  recruitment_decisions: () => ({ recorded_at: NOW() }),
  recruitment_assessments: () => ({ recorded_at: NOW() }),
  recruitment_accommodations: () => ({ recorded_at: NOW() }),
  recruitment_offer_deliveries: () => ({ recorded_at: NOW() }),
  recruitment_checks: () => ({
    dispute_state: 'none',
    audience: 'restricted',
    recorded_at: NOW(),
  }),
  recruitment_appeals: () => ({ recorded_at: NOW() }),
};

export const person = (n: number) =>
  `30000000-0000-4000-8000-0000000000${n.toString().padStart(2, '0')}`;

export const staffRow = (id: string, full_name: string): Row => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  status: 'active',
  archived_at: null,
  full_name,
  email: `${full_name.toLowerCase()}@school.example`,
});

export type World = ReturnType<typeof recruitmentWorld>;

export function recruitmentWorld(tables: Record<string, Row[]> = {}) {
  const w = grantWorld(tables);
  for (const [name, defaults] of Object.entries(DEFAULTS)) {
    const table = w.db[name] as {
      create: (args: { data: Row }) => Promise<Row>;
    };
    const create = table.create.bind(table);
    table.create = ({ data }) =>
      create({ data: { ...data, ...defaults(data), ...data } });
  }
  // The fake applies `money` after the caller's strings.
  const offers = w.db.recruitment_offers as {
    create: (args: { data: Row }) => Promise<Row>;
  };
  const createOffer = offers.create.bind(offers);
  offers.create = async (args) => {
    const row = await createOffer(args);
    return Object.assign(row, money(row));
  };

  const session = { elevated: true, sub: '', actorSub: '' };
  w.db.$queryRaw = () =>
    Promise.resolve(
      session.elevated
        ? [
            {
              factor_id: 'factor-1',
              elevated_at: new Date(),
              principal_epoch: 1,
              has_verified_factor: true,
            },
          ]
        : [],
    );
  /** Runs once, when a write asks for its next lock. */
  const onNextLock = (effect: () => void) => {
    const plain = w.db.$executeRaw;
    w.db.$executeRaw = () => {
      w.db.$executeRaw = plain;
      effect();
      return Promise.resolve(1);
    };
  };
  return { ...w, session, onNextLock };
}

export async function serveRecruitment(w: World): Promise<INestApplication> {
  return moduleOver(w, [RecruitmentModule, RouteModule, AuditDoubleModule], {
    sessionId: 'session-1',
    get sub() {
      return w.session.sub;
    },
    get actorSub() {
      return w.session.actorSub || undefined;
    },
  });
}
