import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { ADMISSIONS_AUDIT_WRITER } from './admissions-audit-writer.port';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { AdmissionsPolicyPublicationService } from './admissions-policy-publication.service';
import {
  AdmissionPublication,
  policyColumns,
  PUBLICATION_CAPABILITIES,
  PublicationKind,
} from './admissions-policy-publication-input.helper';

export const TENANT = '10000000-0000-4000-8000-000000000001';
export const SCHOOL = '20000000-0000-4000-8000-000000000001';
export const OTHER = '20000000-0000-4000-8000-000000000002';
export const ACTOR = {
  tenantId: TENANT,
  userId: '30000000-0000-4000-8000-000000000001',
};
export const GRANT = '40000000-0000-4000-8000-000000000001';
export const AUTHOR = '30000000-0000-4000-8000-000000000002';
export function command(kind: PublicationKind): AdmissionPublication {
  const base = {
    organization_id: SCHOOL,
    grant_id: GRANT,
    base_version: 0,
    intent_id: 'intent-publish-1',
    signoff_ref: 'school-signoff-1',
    reason: 'School approved publication',
    effective_from: '2026-12-22T00:00:00.000Z',
    effective_to: null,
    evidence_provenance: [
      {
        reference: 'approval-1',
        source_ref: 'school-record-1',
        recorded_by: ACTOR.userId,
        recorded_at: '2026-12-21T00:00:00.000Z',
      },
    ],
  };
  switch (kind) {
    case 'CAPACITY':
      return {
        ...base,
        kind,
        programme_id: '50000000-0000-4000-8000-000000000001',
        period_id: '60000000-0000-4000-8000-000000000001',
        capacity: 3,
      };
    case 'EXPIRY':
      return { ...base, kind, deadline_policy_ref: 'deadline-1' };
    case 'OFFER_TERMS':
      return {
        ...base,
        kind,
        deadline_policy_ref: 'deadline-1',
        terms_version: 'terms-1',
      };
    case 'EVIDENCE_CRITERIA':
      return {
        ...base,
        kind,
        deadline_policy_ref: 'deadline-1',
        allowed_evidence_purposes: ['eligibility'],
      };
  }
}

type Row = Record<string, unknown>;
export async function harness() {
  const tables: Record<string, Row[]> = {
    policy: [],
    expiry: [],
    capacity: [],
    facts: [],
  };
  const controls = {
    grant: true,
    self: false,
    school: true,
    revoked: false,
    issued: true,
    role: false,
    mfa: false,
    purpose: false,
    auditFails: false,
    outboxFails: false,
    heldCount: 0,
    highestSlot: 0,
  };
  const matches = (row: Row, where: Row) =>
    Object.entries(where).every(([k, v]) =>
      typeof v === 'object' && v !== null && 'equals' in v
        ? JSON.stringify(row[k]) === JSON.stringify(v.equals)
        : row[k] === v,
    );
  // Another person recorded each default set of values before publication.
  const authorships: Row[] = KINDS.map((kind) => ({
    tenant_id: TENANT,
    organization_id: SCHOOL,
    kind,
    ...policyColumns(command(kind)),
    authored_by: AUTHOR,
  }));
  const model = (table: string) => ({
    findFirst: jest.fn(
      ({ where }: { where: Row }) =>
        tables[table]
          .filter((r) => matches(r, where))
          .sort((a, b) => Number(b.version) - Number(a.version))[0] ?? null,
    ),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = {
        id: `${table}-${tables[table].length + 1}`,
        ...data,
        created_at: new Date(),
      };
      tables[table].push(row);
      return row;
    }),
  });
  const tx = {
    $executeRaw: jest.fn(() => 1),
    // A tagged template is the school row lock; a Sql object is the clock read.
    $queryRaw: jest.fn((query: unknown) => {
      if (!Array.isArray(query))
        return [{ epoch_ms: Date.now(), isolation: 'read committed' }];
      // A published duty-rule read: none is published here.
      if (query.join('').includes('access_duty_')) return [];
      return controls.school ? [{ id: SCHOOL }] : [];
    }),
    organizations: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        where.id === SCHOOL && where.tenant_id === TENANT
          ? { id: SCHOOL }
          : null,
      ),
    },
    profiles: { findFirst: jest.fn(() => ({ id: ACTOR.userId })) },
    // ACTOR belongs to SCHOOL only.
    user_roles: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        where.organization_id === SCHOOL && where.tenant_id === TENANT
          ? { id: 'membership' }
          : null,
      ),
    },
    session_reauth_proofs: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        where.session_id === 'session-1'
          ? { authenticated_at: new Date(), method: 'password' }
          : null,
      ),
    },
    admission_publication_authorships: {
      findFirst: jest.fn(
        ({ where }: { where: Row }) =>
          authorships.find((row) => matches(row, where)) ?? null,
      ),
    },
    access_grants: {
      // The school's nomination of ACTOR, as NamedApproverService reads it.
      findMany: jest.fn(({ where }: { where: Row }) =>
        where.organization_id === SCHOOL && where.tenant_id === TENANT
          ? [
              {
                id: GRANT,
                tenant_id: TENANT,
                organization_id: SCHOOL,
                scope_kind: 'SCHOOL',
                principal_id: ACTOR.userId,
                mfa_condition: 'NONE',
                status: 'ACTIVE',
              },
            ]
          : [],
      ),
      findFirst: jest.fn(({ where }: { where: Row }) =>
        controls.grant &&
        where.id === GRANT &&
        where.principal_id === ACTOR.userId &&
        where.organization_id === SCHOOL &&
        where.tenant_id === TENANT &&
        !controls.role
          ? {
              id: GRANT,
              granted_by: controls.self ? ACTOR.userId : 'school-approver',
              purposes: controls.purpose ? ['other-purpose'] : [],
              forbidden_purposes: [],
              mfa_condition: controls.mfa ? 'REQUIRED' : 'NONE',
            }
          : null,
      ),
    },
    // No forbidden pair of duties is recorded at this school.
    access_duty_conflicts: { findMany: jest.fn(() => []) },
    access_grant_revocations: {
      findMany: jest.fn(() => []),
      findFirst: jest.fn(() => (controls.revoked ? { id: 'revoked' } : null)),
    },
    access_grant_events: {
      findFirst: jest.fn(() => (controls.issued ? { id: 'issued' } : null)),
    },
    admission_policy_versions: model('policy'),
    admission_expiry_policy_versions: model('expiry'),
    admission_capacity_versions: model('capacity'),
    admission_capacity_reservations: {
      aggregate: jest.fn(() => ({
        _count: { _all: controls.heldCount },
        _max: { slot_no: controls.highestSlot || null },
      })),
    },
    admission_outbox: {
      create: jest.fn(({ data }: { data: Row }) => {
        if (controls.outboxFails) throw new Error('outbox unavailable');
        tables.facts.push(data);
        return data;
      }),
    },
  };
  const audit = {
    logAwait: jest.fn(() => {
      if (controls.auditFails) throw new Error('audit unavailable');
    }),
  };
  const prisma = {
    ...tx,
    $transaction: async <T>(fn: (client: typeof tx) => Promise<T>) => {
      const before = structuredClone(tables);
      try {
        return await fn(tx);
      } catch (error) {
        for (const table of Object.keys(tables)) tables[table] = before[table];
        throw error;
      }
    },
  };
  const module = await Test.createTestingModule({
    providers: [
      AdmissionsPolicyPublicationService,
      NamedApproverService,
      { provide: PrismaService, useValue: prisma },
      { provide: ADMISSIONS_AUDIT_WRITER, useValue: audit },
    ],
  }).compile();
  const context = ContextIdFactory.create();
  module.registerRequestByContextId(
    {
      user: { tenant_id: TENANT, sub: ACTOR.userId, sessionId: 'session-1' },
    },
    context,
  );
  return {
    service: await module.resolve(AdmissionsPolicyPublicationService, context),
    tables,
    controls,
    tx,
    audit,
  };
}
export const KINDS = Object.keys(PUBLICATION_CAPABILITIES).filter(
  (k): k is PublicationKind => k in PUBLICATION_CAPABILITIES,
);
