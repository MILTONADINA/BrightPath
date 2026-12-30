import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { AnalyticsOnboardingStateService } from '../analytics/analytics-onboarding-state.service';
import { AnalyticsOnboardingController } from '../analytics/analytics-onboarding.controller';
import { StatsService } from '../analytics/stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RateLimitService } from '../cache/rate-limit.service';
import { EmailService } from '../communication/email/email.service';
import { SystemEmailCodeCustody } from '../communication/email/system-email/system-email-code-custody.helper';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';
import { matches, type Row } from '../common/testing/in-memory-where';
import { requestSnapshotPrisma } from '../common/testing/request-snapshot-prisma.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { OrganizationInitService } from '../organization/organization-init.service';
import { OrganizationMetricsService } from '../organization/organization-metrics.service';
import { OrganizationOnboardingReadService } from '../organization/organization-onboarding-read.service';
import { OrganizationOnboardingController } from '../organization/organization-onboarding.controller';
import { OrganizationOnboardingService } from '../organization/organization-onboarding.service';
import { OrganizationController } from '../organization/organization.controller';
import { OrganizationService } from '../organization/organization.service';
import { PrismaService } from '../prisma/prisma.service';
import { OnboardingOtpService } from './onboarding-otp.service';
import { OnboardingController } from './onboarding.controller';
import { OnboardingService } from './onboarding.service';

/**
 * The onboarding routes over one in-memory store. Only authentication is
 * synthetic: it supplies the session, with the tenant of the live profile.
 * Controllers, services, RolesGuard and the validation pipe are real. The store
 * evaluates the WHERE the code sends and enforces unique (user_id, persona).
 * The signup RPC and the analytics upsert are SQL, so they are modelled here.
 */

export const TENANT = '10000000-0000-4000-8000-000000000001';
export const FOREIGN_TENANT = '20000000-0000-4000-8000-000000000001';
export const ORG = '30000000-0000-4000-8000-000000000001';
export const FOUNDER = 'c0000000-0000-4000-8000-000000000001';
export const OTHER_USER = 'c0000000-0000-4000-8000-000000000002';

export interface World {
  states: Row[];
  profiles: Map<string, Row>;
  roles: Row[];
  /** The data of every onboarding_state update statement, in order. */
  updates: Row[];
  session: { sub: string; impersonationSessionId?: string };
}

export function createWorld(): World {
  return {
    states: [],
    profiles: new Map(),
    roles: [],
    updates: [],
    session: { sub: FOUNDER },
  };
}

export function reset(world: World): void {
  world.states.length = 0;
  world.roles.length = 0;
  world.updates.length = 0;
  world.profiles.clear();
  world.profiles.set(FOUNDER, {
    id: FOUNDER,
    tenant_id: null,
    organization_id: null,
    status: 'active',
    onboarding_complete: false,
    updated_at: null,
    must_change_password: false,
  });
  world.session = { sub: FOUNDER };
}

/** What the committed signup RPC leaves behind: tenant binding and role. */
export function bindTenant(world: World, role = 'school_admin'): void {
  const profile = world.profiles.get(world.session.sub)!;
  profile.tenant_id = TENANT;
  profile.organization_id = ORG;
  world.roles.push({
    user_id: world.session.sub,
    tenant_id: TENANT,
    organization_id: ORG,
    role,
  });
}

let sequence = 0;

export function seedState(world: World, over: Row): Row {
  const id = `d0000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`;
  const at = new Date(Date.UTC(2026, 0, 1, 0, 0, sequence));
  const row: Row = {
    id,
    user_id: FOUNDER,
    tenant_id: null,
    persona: 'school_admin',
    current_step: 1,
    total_steps: 11,
    completed_steps: [],
    skipped_steps: [],
    metadata: {},
    correlation_id: null,
    completed_at: null,
    started_at: at,
    created_at: at,
    last_updated_at: at,
    ...over,
  };
  const clash = world.states.some(
    (other) => other.user_id === row.user_id && other.persona === row.persona,
  );
  if (clash) {
    throw new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed on the fields: (`user_id`,`persona`)',
      { code: 'P2002', clientVersion: 'test' },
    );
  }
  world.states.push(row);
  return row;
}

interface Args {
  where?: Row;
  data?: Row;
  create?: Row;
  update?: Row;
  take?: number;
  skip?: number;
  cursor?: { id: string };
}

function createStore(world: World) {
  const newest = (a: Row, b: Row) =>
    (b.created_at as Date).getTime() - (a.created_at as Date).getTime();
  // Like Prisma, the cursor row is positioned against the WHOLE table.
  const read = ({ where = {}, take, skip = 0, cursor }: Args): Row[] => {
    let ordered = [...world.states].sort(newest);
    if (cursor) {
      const at = ordered.findIndex((row) => row.id === cursor.id);
      ordered = at < 0 ? [] : ordered.slice(at);
    }
    return ordered
      .filter((row) => matches(row, where))
      .slice(skip, take === undefined ? undefined : skip + take)
      .map((row) => ({ ...row }));
  };
  const done = <T>(value: () => T) => new Promise<T>((r) => r(value()));
  const onboarding_state = {
    findFirst: (args: Args) => done(() => read(args)[0] ?? null),
    findMany: (args: Args) => done(() => read(args)),
    count: (args: Args) => done(() => read(args).length),
    create: ({ data }: Args) => done(() => ({ ...seedState(world, data!) })),
    update: ({ where = {}, data }: Args) =>
      done(() => {
        const row = world.states.find((candidate) => matches(candidate, where));
        if (!row) {
          throw new Prisma.PrismaClientKnownRequestError('Record not found', {
            code: 'P2025',
            clientVersion: 'test',
          });
        }
        world.updates.push({ ...data });
        Object.assign(row, data);
        return { ...row };
      }),
    updateMany: ({ where = {}, data }: Args) =>
      done(() => {
        const hits = world.states.filter((row) => matches(row, where));
        hits.forEach((row) => Object.assign(row, data));
        return { count: hits.length };
      }),
  };

  // The analytics upsert, with its own guard: DO UPDATE only on an equal
  // tenant (a NULL tenant is never equal).
  const upsert = (values: unknown[]): Row[] => {
    const [userId, tenantId, persona, current, total, steps] = values;
    const patch = {
      current_step: current,
      total_steps: total,
      completed_steps: steps,
      skipped_steps: JSON.parse(values[6] as string) as unknown,
      metadata: JSON.parse(values[8] as string) as unknown,
    };
    const row = world.states.find(
      (state) => state.user_id === userId && state.persona === persona,
    );
    if (!row) {
      return [
        seedState(world, {
          user_id: userId,
          tenant_id: tenantId,
          persona,
          ...patch,
        }),
      ];
    }
    if (row.tenant_id !== tenantId) return [];
    Object.assign(row, patch);
    return [{ ...row }];
  };

  const profile = (where: Row) =>
    [...world.profiles.values()].find((row) => matches(row, where)) ?? null;
  const store: Record<string, unknown> = requestSnapshotPrisma(TENANT, {
    onboarding_state,
    profiles: {
      findUnique: ({ where }: Args) => done(() => profile(where!)),
      update: ({ where, data }: Args) =>
        done(() => Object.assign(profile(where!)!, data)),
      upsert: ({ where, create, update }: Args) =>
        done(() => {
          const found = profile(where!);
          if (found) return Object.assign(found, update);
          world.profiles.set(create!.id as string, { ...create });
          return create;
        }),
    },
    user_roles: {
      findFirst: ({ where = {} }: Args) =>
        done(() => world.roles.find((row) => matches(row, where)) ?? null),
      findMany: ({ where = {} }: Args) =>
        done(() => world.roles.filter((row) => matches(row, where))),
      create: ({ data }: Args) =>
        done(() => {
          world.roles.push({ organization_id: null, ...data });
          return data;
        }),
    },
    tenants: {
      findUnique: () => done(() => ({ status: 'active', is_active: true })),
      update: () => done(() => ({ id: TENANT })),
    },
    organizations: {
      findFirst: () => done(() => ({ id: ORG })),
      update: () => done(() => ({ id: ORG })),
    },
    country_presets: {
      findUnique: () =>
        done(() => ({
          id: 'KE',
          currency: 'KES',
          timezone: 'Africa/Nairobi',
        })),
    },
    $executeRaw: () => done(() => 1),
    $queryRaw: (query: unknown, ...tagged: unknown[]) =>
      done(() => {
        // Tagged template: the signup RPC, which binds the founder.
        if (Array.isArray(query)) {
          const text = query.join('?');
          if (!text.includes('initialize_tenant_for')) return [];
          if (!tagged.includes(world.session.sub)) return [];
          bindTenant(world);
          return [{ tenant_id: TENANT, organization_id: ORG }];
        }
        const sql = query as Prisma.Sql;
        // INV-AUTHZ-356: the caller lock a school join takes on its profile.
        if (/FROM public\.profiles .* FOR UPDATE/.test(sql.sql)) {
          const held = profile({ id: sql.values[0] });
          return held ? [{ id: held.id }] : [];
        }
        return sql.sql.includes('INSERT INTO public.onboarding_state')
          ? upsert(sql.values)
          : [];
      }),
  });
  store.$transaction = (
    work: ((tx: unknown) => Promise<unknown>) | Promise<unknown>[],
  ) => (Array.isArray(work) ? Promise.all(work) : work(store));
  return store;
}

export async function createOnboardingApp(
  world: World,
): Promise<INestApplication> {
  const module = await Test.createTestingModule({
    controllers: [
      OnboardingController,
      OrganizationController,
      OrganizationOnboardingController,
      AnalyticsOnboardingController,
    ],
    providers: [
      OnboardingService,
      OnboardingOtpService,
      OrganizationService,
      OrganizationInitService,
      OrganizationOnboardingService,
      OrganizationOnboardingReadService,
      AnalyticsOnboardingStateService,
      { provide: OrganizationMetricsService, useValue: {} },
      { provide: StatsService, useValue: {} },
      { provide: PrismaService, useValue: createStore(world) },
      { provide: EmailService, useValue: {} },
      { provide: ConfigService, useValue: {} },
      { provide: RateLimitService, useValue: {} },
      { provide: SystemEmailCodeCustody, useValue: {} },
      { provide: RedirectAllowlistService, useValue: {} },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const { sub, impersonationSessionId } = world.session;
        context.switchToHttp().getRequest<{ user: unknown }>().user = {
          sub,
          userId: sub,
          email: 'founder@example.test',
          tenant_id: world.profiles.get(sub)?.tenant_id ?? undefined,
          impersonationSessionId,
        };
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return app;
}

export const INITIALIZE_BODY = {
  setupType: 'standalone',
  orgName: 'Acacia School',
  slug: 'acacia-school',
  countryPresetId: 'KE',
  currency: 'KES',
  timezone: 'Africa/Nairobi',
  locale: 'en',
};
