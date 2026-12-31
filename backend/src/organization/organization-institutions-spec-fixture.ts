import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GLOBAL_AC_CELLS } from '../common/graph-institution-model-policy-helper';
import {
  INSTITUTION_SETUP_CAPABILITIES,
  TENANT_LEVEL_SETUP_CAPABILITIES,
} from '../common/capabilities/institution-model-setup.capabilities';
import { ForbiddenException } from '@nestjs/common';
import {
  assertActorScopedToOrganization,
  assertTenantWideOrganizationScope,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import type { InstitutionSetupAuthority } from './organization-institutions-authority';
import { UserRole } from '../auth/roles.decorator';
import type { AppRole } from '../auth/app-roles';
import type { InstitutionActivationSource } from './organization-activation-applicability.helper';
import { OrganizationInstitutionsService } from './organization-institutions.service';
import { OrganizationInstitutionsTaxonomyService } from './organization-institutions-taxonomy.service';
import { OrganizationInstitutionPolicyService } from './organization-institution-policy.service';
import type {
  InstitutionModelCreateInstitutionDto,
  InstitutionModelPublishPolicyDto,
} from './dto/organization-institutions.dto';

/** Shared fixture for the feature-62 setup behaviour specs. */
export const TENANT = '11111111-1111-4111-8111-111111111111';
export const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
export const GROUP_ROOT = '22222222-2222-4222-8222-222222222222';
export const USER = '44444444-4444-4444-8444-444444444444';
export const actor = { tenantId: TENANT, userId: USER };

type Row = Record<string, unknown>;

/** Who the service specs' stand-in authority admits, by stored role row. */
export type InstitutionSetupGrants = Partial<Record<string, AppRole[]>>;

/**
 * Test-only authority for the service behaviour specs. The stored authority is
 * proved by P5-44.institution-country-setup.repo-contract.test.ts.
 */
function testAuthority(
  prisma: PrismaService,
  grants: InstitutionSetupGrants,
): InstitutionSetupAuthority {
  return {
    async assert(actor, capability, organizationId) {
      const roles = grants[capability] ?? [];
      if (roles.length === 0) throw new ForbiddenException('Not granted');
      if (TENANT_LEVEL_SETUP_CAPABILITIES.includes(capability)) {
        const scope = await resolveActorCapabilityOrganizationScope(
          prisma,
          actor.tenantId,
          actor.userId,
          roles,
        );
        assertTenantWideOrganizationScope(scope, 'Needs a tenant-level grant');
        return;
      }
      await assertActorScopedToOrganization(
        prisma,
        actor.tenantId,
        actor.userId,
        organizationId,
        roles,
        'that institution',
      );
    },
  };
}

/** Test-only grant table. */
export const TEST_GRANTS: InstitutionSetupGrants = Object.fromEntries(
  Object.values(INSTITUTION_SETUP_CAPABILITIES).map((cap) => [
    cap,
    [UserRole.OWNER, UserRole.SCHOOL_ADMIN],
  ]),
);

/**
 * Test-only activation source: every cell carries a decision receipt and the
 * listed operations are admitted. Production uses the all-PENDING snapshot.
 */
export function activationSource(
  admittedOperations: readonly string[],
  pending = false,
): InstitutionActivationSource {
  const cells = Object.fromEntries(
    GLOBAL_AC_CELLS.map((c) => [c, pending ? 'PENDING' : 'N/A:TEST-RECEIPT-1']),
  );
  return { admittedOperations, cellsFor: () => cells };
}

export const ALL_SETUP_OPERATIONS = Object.values(
  INSTITUTION_SETUP_CAPABILITIES,
);

const cmp = (value: unknown, cond: unknown): boolean => {
  if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
    const c = cond as Record<string, unknown>;
    const v = value instanceof Date ? value.getTime() : (value as number);
    const n = (x: unknown) => (x instanceof Date ? x.getTime() : (x as number));
    if ('lt' in c && !(v < n(c.lt))) return false;
    if ('lte' in c && !(v <= n(c.lte))) return false;
    if ('in' in c && !(c.in as unknown[]).includes(value)) return false;
    return true;
  }
  if (cond instanceof Date && value instanceof Date) {
    return cond.getTime() === value.getTime();
  }
  return value === cond;
};

export interface RecordedCall {
  model: string;
  op: string;
  where?: Row;
  inTransaction: boolean;
}

/** In-memory Prisma double recording every where clause it receives. */
export function createFakePrisma(
  roles: Array<{ role: string; organization_id: string | null }>,
) {
  const tables: Record<string, Row[]> = {
    organizations: [{ id: GROUP_ROOT, tenant_id: TENANT, type: 'group' }],
  };
  const calls: RecordedCall[] = [];
  let txDepth = 0;
  let seq = 0;
  const rows = (m: string) => (tables[m] ??= []);
  const match = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([k, v]) => cmp(row[k], v));
  const sort = (list: Row[], orderBy?: Row) => {
    if (!orderBy) return list;
    const [[key, dir]] = Object.entries(orderBy);
    return [...list].sort((a, b) => {
      const l = a[key] instanceof Date ? a[key].getTime() : (a[key] as number);
      const r = b[key] instanceof Date ? b[key].getTime() : (b[key] as number);
      return dir === 'desc' ? r - l : l - r;
    });
  };
  const delegate = (model: string) => ({
    findFirst: (a: { where?: Row; orderBy?: Row } = {}) => {
      calls.push({
        model,
        op: 'findFirst',
        where: a.where,
        inTransaction: txDepth > 0,
      });
      return Promise.resolve(
        sort(
          rows(model).filter((r) => match(r, a.where)),
          a.orderBy,
        )[0] ?? null,
      );
    },
    findMany: (a: { where?: Row; orderBy?: Row; take?: number } = {}) => {
      calls.push({
        model,
        op: 'findMany',
        where: a.where,
        inTransaction: txDepth > 0,
      });
      const list = sort(
        rows(model).filter((r) => match(r, a.where)),
        a.orderBy,
      );
      return Promise.resolve(a.take ? list.slice(0, a.take) : list);
    },
    count: (a: { where?: Row } = {}) => {
      calls.push({
        model,
        op: 'count',
        where: a.where,
        inTransaction: txDepth > 0,
      });
      return Promise.resolve(
        rows(model).filter((r) => match(r, a.where)).length,
      );
    },
    create: (a: { data: Row }) => {
      calls.push({ model, op: 'create', inTransaction: txDepth > 0 });
      const unique =
        model === 'institution_taxonomy_versions' ||
        model === 'institution_policy_versions';
      if (
        unique &&
        rows(model).some(
          (r) =>
            r.organization_id === a.data.organization_id &&
            r.version_no === a.data.version_no,
        )
      ) {
        return Promise.reject(
          new Prisma.PrismaClientKnownRequestError('unique', {
            code: 'P2002',
            clientVersion: 'test',
          }),
        );
      }
      seq += 1;
      const row = {
        id: `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
        created_at: new Date('2026-11-12T00:00:00Z'),
        local_label: null,
        effective_to: null,
        ...a.data,
      };
      rows(model).push(row);
      return Promise.resolve(row);
    },
  });
  const prisma = {
    user_roles: {
      findMany: () => Promise.resolve(roles.map((r) => ({ ...r }))),
    },
    organizations: delegate('organizations'),
    schools: delegate('schools'),
    institution_taxonomy_versions: delegate('institution_taxonomy_versions'),
    institution_policy_versions: delegate('institution_policy_versions'),
    audit_logs: delegate('audit_logs'),
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      txDepth += 1;
      const lengths = Object.fromEntries(
        Object.entries(tables).map(([k, v]) => [k, v.length]),
      );
      try {
        return await fn(prisma);
      } catch (error) {
        for (const [k, len] of Object.entries(lengths)) tables[k].length = len;
        throw error;
      } finally {
        txDepth -= 1;
      }
    },
  };
  return { prisma: prisma as unknown as PrismaService, tables, calls };
}

export const OWNER_TENANT_WIDE = [{ role: 'owner', organization_id: null }];

export function buildServices(
  roles: Array<{ role: string; organization_id: string | null }>,
  source: InstitutionActivationSource,
  grants: InstitutionSetupGrants = TEST_GRANTS,
) {
  const fake = createFakePrisma(roles);
  const authority = testAuthority(fake.prisma, grants);
  return {
    ...fake,
    institutions: new OrganizationInstitutionsService(
      fake.prisma,
      authority,
      source,
    ),
    taxonomy: new OrganizationInstitutionsTaxonomyService(
      fake.prisma,
      authority,
      source,
    ),
    policy: new OrganizationInstitutionPolicyService(
      fake.prisma,
      authority,
      source,
    ),
  };
}

export const createDto = (
  over: Partial<InstitutionModelCreateInstitutionDto> = {},
): InstitutionModelCreateInstitutionDto => ({
  intent_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  name: 'Example Campus',
  institution_type: 'UNIVERSITY',
  parent_organization_id: GROUP_ROOT,
  ...over,
});

export const completePolicy = (
  over: Partial<InstitutionModelPublishPolicyDto> = {},
): InstitutionModelPublishPolicyDto => ({
  intent_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  base_version_no: null,
  effective_from: '2026-01-01T00:00:00.000Z',
  age: { age_of_majority_years: 18 },
  guardian: {
    minor_requires_guardian: true,
    adult_guardian_access: 'explicit_grant_only',
  },
  calendar: { calendar_ref: 'cal-2026', timezone: 'Africa/Nairobi' },
  grading: { grading_scheme_ref: 'scheme-v1' },
  attendance: {
    attendance_mode: 'per_session',
    notify_guardian_of_minor_absence: true,
  },
  ...over,
});
