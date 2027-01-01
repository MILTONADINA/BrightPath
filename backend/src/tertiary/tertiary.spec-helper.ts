import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import { TertiaryMemoryDb } from '../common/testing/tertiary-memory-prisma';
import type { TertiaryPolicyKind } from './tertiary-policy.helper';
import type { TertiaryActor, TertiaryCtx } from './tertiary-scope.helper';

/** Shared spec world: one tenant, two schools, an in-memory tertiary database. */
export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const SIBLING_SCHOOL = '33333333-3333-4333-8333-333333333333';
export const FOREIGN_TENANT = '44444444-4444-4444-8444-444444444444';
export const FOREIGN_SCHOOL = '55555555-5555-4555-8555-555555555555';
export const ACTOR = '66666666-6666-4666-8666-666666666666';
export const REVIEWER = '77777777-7777-4777-8777-777777777777';
export const APPLICANT_USER = '88888888-8888-4888-8888-888888888888';

/** Approved policy values used by specs; deliberately not any real institution's. */
export const POLICY_BODIES: Record<
  TertiaryPolicyKind,
  Record<string, unknown>
> = {
  qualification: { authority: 'qualification-board', version_label: 'q-v1' },
  grading: { authority: 'senate', version_label: 'g-v1' },
  fee: { authority: 'bursary', version_label: 'f-v1' },
  accommodation: { authority: 'estates', version_label: 'a-v1' },
  examination: { authority: 'exams-board', version_label: 'e-v1' },
  programme: {
    criteria_version: 'criteria-v1',
    appeal_window_days: 13,
    offer_validity_days: 11,
    prerequisites: ['PRE-ONE'],
  },
  waitlist: {
    priority_rule: 'rank_order',
    offer_expiry_minutes: 90,
    on_expiry: 'retain',
  },
  standing: {
    calculation_version: 'calc-v7',
    outcomes: {
      STANDING: ['IN_GOOD_STANDING'],
      PROBATION: ['SUPPORT_INTERVAL'],
      DISCONTINUATION: ['DISCONTINUED'],
    },
    support_interval_days: 17,
    appeal_window_days: 9,
  },
  deferral: {
    max_interval_days: 400,
    appeal_window_days: 8,
    consequences: {
      academic: 'hold-place',
      fee: 'fees-suspended',
      access: 'library-only',
      return: 'revalidate',
    },
  },
  clearance: {
    kinds: ['debt', 'library', 'accommodation', 'ceremony_logistics'],
    appeal_window_days: 6,
    minimum_impact: 'ceremony-only',
  },
  admission_number_format: {
    namespace: 'ABC',
    include_year: true,
    sequence_pad: 6,
    separator: '/',
  },
  award: {
    scale_version: 'scale-v3',
    rounding_version: 'round-v2',
    rounding_mode: 'half_up',
    decimals: 1,
    repeat_treatment: 'latest',
    boundaries: [
      { class_code: 'PASS', min: '41.5' },
      { class_code: 'MERIT', min: '58.5' },
      { class_code: 'DISTINCTION', min: '71.5' },
    ],
  },
  alumni_invitation: {
    purposes: ['networking'],
    channels: ['email'],
    recipients: ['graduate'],
    invitation_validity_days: 21,
  },
};

export interface TertiaryWorld {
  db: TertiaryMemoryDb;
  prisma: PrismaService;
  audit: AuditService;
  ctx: TertiaryCtx;
  actor: TertiaryActor;
  seedPolicy(
    kind: TertiaryPolicyKind,
    body?: Record<string, unknown>,
  ): { id: string };
  seedPolicies(kinds: readonly TertiaryPolicyKind[]): void;
  seedOffering(over?: Record<string, unknown>): { id: string };
}

export function actorFor(
  organizationIds: string[] = [SCHOOL],
  tenantWide = false,
): TertiaryActor {
  return {
    tenantId: TENANT,
    actorId: ACTOR,
    scope: { tenantWide, organizationIds },
    secondFactorVerified: true,
    sessionId: 'session-1',
  };
}

/** Supply school grant tables on the transaction client, not only the outer client. */
function grantStore(prisma: PrismaService) {
  return new Proxy(prisma, {
    get(target, name): unknown {
      if (name !== '$transaction') return Reflect.get(target, name);
      return (work: (tx: Prisma.TransactionClient) => Promise<unknown>) =>
        target.$transaction((tx) =>
          work(
            new Proxy(tx, {
              get(client, field): unknown {
                if (field === '$queryRaw')
                  return (query: { sql: string }) =>
                    query.sql.includes('auth.mfa_factors')
                      ? [
                          {
                            factor_id: 'factor',
                            elevated_at: new Date(),
                            principal_epoch: 1,
                          },
                        ]
                      : [{ now: new Date() }];
                if (field === '$executeRaw') return () => Promise.resolve(1);
                if (field === 'profiles')
                  return {
                    findFirst: () => ({ status: 'active', archived_at: null }),
                  };
                if (field === 'organizations')
                  return {
                    findFirst: ({
                      where,
                    }: {
                      where: Prisma.organizationsWhereInput;
                    }) =>
                      where.AND
                        ? { id: SCHOOL }
                        : client.organizations.findFirst({ where }),
                  };
                if (field === 'access_grants')
                  return {
                    findMany: ({
                      where,
                    }: {
                      where: Prisma.access_grantsWhereInput;
                    }) =>
                      where.tenant_id === TENANT &&
                      (where.organization_id === SCHOOL ||
                        where.organization_id === SIBLING_SCHOOL)
                        ? [
                            {
                              id: 'grant',
                              organization_id: where.organization_id,
                              mfa_condition: 'NONE',
                            },
                          ]
                        : [],
                  };
                if (field === 'access_grant_revocations')
                  return { findMany: () => [] };
                return Reflect.get(client, field);
              },
            }),
          ),
        );
    },
  });
}

export function makeWorld(): TertiaryWorld {
  const db = new TertiaryMemoryDb();
  for (const [id, tenant] of [
    [SCHOOL, TENANT],
    [SIBLING_SCHOOL, TENANT],
    [FOREIGN_SCHOOL, FOREIGN_TENANT],
  ]) {
    db.seed('organizations', { id, tenant_id: tenant });
  }
  db.seed('tenants', { id: TENANT, timezone: 'Africa/Nairobi' });
  const ctx: TertiaryCtx = {
    tenantId: TENANT,
    organizationId: SCHOOL,
    actorId: ACTOR,
  };
  const seedPolicy = (kind: TertiaryPolicyKind, body = POLICY_BODIES[kind]) =>
    db.seed('tertiary_policy_versions', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      policy_kind: kind,
      version_no: 1,
      status: 'published',
      body,
      published_by: ACTOR,
      intent_id: `intent-seed-${kind}-${randomUUID()}`,
    }) as { id: string };
  return {
    db,
    prisma: grantStore(db.prisma()),
    audit: db.audit() as never,
    ctx,
    actor: actorFor(),
    seedPolicy,
    seedPolicies: (kinds) => kinds.forEach((k) => seedPolicy(k)),
    seedOffering: (over = {}) =>
      db.seed('tertiary_programme_offerings', {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        programme_ref: 'PROG-1',
        title: 'Programme one',
        audience: 'cohort-a',
        status: 'published',
        published_from: new Date('2026-01-01T00:00:00Z'),
        published_to: null,
        published_by: ACTOR,
        intent_id: `intent-offering-${randomUUID()}`,
        ...over,
      }) as { id: string },
  };
}
