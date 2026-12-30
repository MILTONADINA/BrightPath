import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { AuditService } from '../../audit/audit.service';
import { UserRole } from '../../auth/roles.decorator';
import { ProductAnalyticsGate } from '../../analytics/product-analytics-gate';
import { RateLimitService } from '../../cache/rate-limit.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ADMISSIONS_CAPABILITY_GRANTS,
  AdmissionsCapabilityGrantSource,
  AdmissionsSchoolScope,
} from '../admissions-school-scope.helper';
import { AdmissionsLeadConversionService } from '../admissions-lead-conversion.service';
import { AdmissionsLeadFollowUpService } from '../admissions-lead-followup.service';
import {
  ADMISSIONS_LEAD_INTAKE_TARGET,
  AdmissionsLeadIntakeTarget,
} from '../admissions-lead-intake-target';
import { AdmissionsLeadIntakeService } from '../admissions-lead-intake.service';
import { AdmissionsLeadQueryService } from '../admissions-lead-query.service';
import { later } from './admissions-later';
import { outboxDelegate } from './admissions-outbox-test-double';
import {
  admissionsScopeProviders,
  userRolesDouble,
} from './admissions-scope-test-double';

export const LEAD_TENANT = '10000000-0000-0000-0000-0000000f1301';
export const LEAD_SCHOOL = '20000000-0000-0000-0000-0000000f1301';
export const LEAD_OTHER_SCHOOL = '20000000-0000-0000-0000-0000000f1302';
export const LEAD_POLICY = '70000000-0000-0000-0000-0000000f1301';
export const LEAD_STAFF = '50000000-0000-0000-0000-0000000f1301';
export const LEAD_OWNER = '50000000-0000-0000-0000-0000000f1302';
export const LEAD_PURPOSE = 'ADMISSIONS_ENQUIRY';

export const LEAD_ID = '80000000-0000-0000-0000-0000000f1301';

export function seededLead(over: LeadRow = {}): LeadRow {
  return {
    id: LEAD_ID,
    tenant_id: LEAD_TENANT,
    organization_id: LEAD_SCHOOL,
    policy_id: LEAD_POLICY,
    policy_version: 1,
    purpose: LEAD_PURPOSE,
    channel: 'EMAIL',
    contact_name: 'Amina Visitor',
    contact_value: 'amina@example.test',
    intake_digest: 'd'.repeat(64),
    lead_state: 'PENDING_FOLLOW_UP',
    received_at: new Date('2026-11-01T08:00:00Z'),
    retention_expires_at: new Date('2099-01-01T00:00:00Z'),
    ...over,
  };
}

export type LeadRow = Record<string, unknown>;

function matchValue(actual: unknown, expected: unknown): boolean {
  if (expected && typeof expected === 'object' && 'gt' in expected) {
    return (actual as Date).getTime() > (expected as { gt: Date }).gt.getTime();
  }
  return actual === expected;
}

function matches(row: LeadRow, where: LeadRow = {}): boolean {
  return Object.entries(where).every(([k, v]) => matchValue(row[k], v));
}

function clash(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('unique constraint', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

export function publishedPolicy(over: LeadRow = {}): LeadRow {
  return {
    id: LEAD_POLICY,
    tenant_id: LEAD_TENANT,
    organization_id: LEAD_SCHOOL,
    purpose: LEAD_PURPOSE,
    version: 1,
    allowed_channels: ['EMAIL', 'PHONE'],
    notice_version: 'notice-1',
    lawful_basis_ref: 'basis-ref-1',
    retention_days: 30,
    max_pending_leads: 50,
    ...over,
  };
}

/** Table with the unique rules the migration declares, listed per table. */
function table(rows: () => LeadRow[], uniques: string[][], seq: string) {
  let next = 1;
  return {
    findFirst: (a: { where?: LeadRow; orderBy?: unknown }) =>
      later(() => {
        const found = rows().filter((r) => matches(r, a.where));
        const newestFirst = a.orderBy !== undefined && seq !== 'lead';
        return (newestFirst ? [...found].reverse() : found)[0] ?? null;
      }),
    findMany: (a: {
      where?: LeadRow;
      take?: number;
      cursor?: { id: string };
      skip?: number;
    }) =>
      later(() => {
        let found = rows().filter((r) => matches(r, a.where));
        if (a.cursor) {
          const at = found.findIndex((r) => r.id === a.cursor?.id);
          found = found.slice(at + (a.skip ?? 0));
        }
        return found.slice(0, a.take ?? found.length);
      }),
    count: (a: { where?: LeadRow }) =>
      later(() => rows().filter((r) => matches(r, a.where)).length),
    create: (a: { data: LeadRow }) =>
      later(() => {
        for (const keys of uniques) {
          if (rows().some((r) => keys.every((k) => r[k] === a.data[k])))
            throw clash();
        }
        const row: LeadRow = {
          id: `${seq}-${next++}`,
          lead_state: 'PENDING_FOLLOW_UP',
          state: 'SUBMITTED',
          created_at: new Date(Date.now() + next),
          ...a.data,
        };
        rows().push(row);
        return row;
      }),
    updateMany: (a: { where?: LeadRow; data: LeadRow }) =>
      later(() => {
        const hit = rows().filter((r) => matches(r, a.where));
        for (const r of hit) Object.assign(r, a.data);
        return { count: hit.length };
      }),
  };
}

export interface LeadSeed {
  policies?: LeadRow[];
  leads?: LeadRow[];
  followups?: LeadRow[];
  target?: AdmissionsLeadIntakeTarget | null;
  auditFails?: boolean;
  grants?: ReadonlyArray<{ role: string; organization_id: string | null }>;
  rateAllowed?: (identifier: string) => boolean;
  analyticsGate?: Pick<ProductAnalyticsGate, 'emit'>;
  /** Replaces the role-row stand-in so a spec can grant per user. */
  grantSource?: AdmissionsCapabilityGrantSource;
}

/** A grant source that gives each listed user every capability in the listed schools. */
export function grantsByUser(
  byUser: Record<string, string[]>,
): AdmissionsCapabilityGrantSource {
  return {
    grantedScope: (_tenant, actor) =>
      Promise.resolve(
        byUser[actor]
          ? { tenantWide: false, organizationIds: byUser[actor] }
          : null,
      ),
  };
}

export async function leadHarness(seed: LeadSeed = {}) {
  const tables: Record<string, LeadRow[]> = {
    admission_lead_policies: seed.policies ?? [publishedPolicy()],
    admission_lead_policy_ends: [],
    admission_leads: seed.leads ?? [],
    admission_lead_followups: seed.followups ?? [],
    admission_lead_conversions: [],
    admission_applications: [],
  };
  const t = (name: string) => () => tables[name];
  const prisma = {
    admission_outbox: outboxDelegate(),
    user_roles: userRolesDouble(
      LEAD_TENANT,
      seed.grants ?? [
        { role: UserRole.REGISTRAR, organization_id: LEAD_SCHOOL },
      ],
    ),
    admission_lead_policies: table(t('admission_lead_policies'), [], 'policy'),
    admission_lead_policy_ends: table(
      t('admission_lead_policy_ends'),
      [],
      'end',
    ),
    admission_leads: table(
      t('admission_leads'),
      [['tenant_id', 'organization_id', 'intake_digest']],
      'lead',
    ),
    admission_lead_followups: table(
      t('admission_lead_followups'),
      [['tenant_id', 'intent_id']],
      'followup',
    ),
    admission_lead_conversions: table(
      t('admission_lead_conversions'),
      [
        ['tenant_id', 'lead_id'],
        ['tenant_id', 'intent_id'],
      ],
      'conversion',
    ),
    admission_applications: table(
      t('admission_applications'),
      [],
      'application',
    ),
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      const snapshot = JSON.stringify(tables);
      try {
        return await fn(prisma);
      } catch (error) {
        const restored = JSON.parse(snapshot, (_k, v: unknown) =>
          typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v)
            ? new Date(v)
            : v,
        ) as Record<string, LeadRow[]>;
        for (const name of Object.keys(tables)) {
          tables[name].splice(0, tables[name].length, ...restored[name]);
        }
        throw error;
      }
    },
  };
  const audit = {
    logAwait: jest
      .fn()
      .mockImplementation(() =>
        seed.auditFails
          ? Promise.reject(new Error('audit unavailable'))
          : Promise.resolve(undefined),
      ),
  };
  const limits = {
    check: jest.fn().mockImplementation((identifier: string) => {
      const allowed = seed.rateAllowed ? seed.rateAllowed(identifier) : true;
      return Promise.resolve({
        allowed,
        current: allowed ? 1 : 999,
        remaining: 0,
      });
    }),
  };
  const analytics = seed.analyticsGate ?? {
    emit: jest.fn().mockResolvedValue(false),
  };
  const target: AdmissionsLeadIntakeTarget =
    seed.target === null
      ? { resolve: () => Promise.resolve(null) }
      : (seed.target ?? {
          resolve: () =>
            Promise.resolve({
              tenantId: LEAD_TENANT,
              organizationId: LEAD_SCHOOL,
            }),
        });
  const moduleRef = await Test.createTestingModule({
    providers: [
      AdmissionsLeadIntakeService,
      AdmissionsLeadFollowUpService,
      AdmissionsLeadConversionService,
      AdmissionsLeadQueryService,
      ...(seed.grantSource
        ? [
            AdmissionsSchoolScope,
            {
              provide: ADMISSIONS_CAPABILITY_GRANTS,
              useValue: seed.grantSource,
            },
          ]
        : admissionsScopeProviders(prisma)),
      { provide: PrismaService, useValue: prisma },
      { provide: AuditService, useValue: audit },
      { provide: RateLimitService, useValue: limits },
      { provide: ProductAnalyticsGate, useValue: analytics },
      { provide: ADMISSIONS_LEAD_INTAKE_TARGET, useValue: target },
    ],
  }).compile();
  return {
    tables,
    audit,
    limits,
    analytics,
    outbox: prisma.admission_outbox,
    intake: moduleRef.get(AdmissionsLeadIntakeService),
    followUps: moduleRef.get(AdmissionsLeadFollowUpService),
    conversions: moduleRef.get(AdmissionsLeadConversionService),
    inbox: moduleRef.get(AdmissionsLeadQueryService),
  };
}
