import { randomUUID } from 'node:crypto';
import { Global, Module } from '@nestjs/common';
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  actor,
  ADMIN,
  input,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { ApproverGrantsService } from '../approver-grants/approver-grants.service';
import { capacityReservationsDelegate } from './testing/admissions-capacity-test-double';
import { command } from './admissions-policy-publication.spec-helper';
import { AdmissionsPolicyPublicationModule } from './admissions-policy-publication.module';
import { AdmissionsPolicyPublicationService } from './admissions-policy-publication.service';
import { AdmissionsPublicationAuthorshipService } from './admissions-publication-authorship.service';
import type {
  AdmissionPublication,
  PublicationKind,
} from './admissions-policy-publication-input.helper';

// Shared harness: real nominations, the real publication module resolved through
// the DI container with a request context, over an in-memory Prisma double.

export const FAMILY_OF: Record<PublicationKind, string> = {
  EVIDENCE_CRITERIA: 'admissions.evidence_criteria',
  OFFER_TERMS: 'admissions.offer_terms',
  EXPIRY: 'admissions.expiry',
  CAPACITY: 'admissions.capacity',
};
export const APPLICATION = '70000000-0000-4000-8000-000000000001';
export const DECISION = '70000000-0000-4000-8000-000000000002';
export const OFFER = '70000000-0000-4000-8000-000000000003';
/** A member of the school whom nobody names for anything. */
export const BYSTANDER = '30000000-0000-4000-8000-000000000004';
export const sessionOf = (userId: string) => `session-${userId}`;

type Row = Record<string, unknown>;

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    // Prisma drops an undefined filter, so the double must not narrow on one.
    if (condition === undefined) return true;
    if (
      typeof condition === 'object' &&
      condition !== null &&
      'equals' in condition
    )
      return JSON.stringify(row[key]) === JSON.stringify(condition.equals);
    return (row[key] ?? null) === condition;
  });
}

function admissionsTables() {
  const tables: Record<string, Row[]> = {
    admission_policy_versions: [],
    admission_expiry_policy_versions: [],
    admission_capacity_versions: [],
    admission_capacity_reservations: [],
    admission_publication_authorships: [],
    admission_evidence_requests: [],
    admission_offers: [],
    admission_applications: [
      {
        id: APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: 'SUBMITTED',
        version: 1,
      },
    ],
    admission_decisions: [
      {
        id: DECISION,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: APPLICATION,
        outcome: 'ADMIT',
      },
    ],
    admission_outbox: [],
  };
  const delegate = (name: string) => ({
    findFirst: jest.fn(({ where }: { where?: Row }) =>
      Promise.resolve(
        tables[name]
          .filter((row) => matches(row, where))
          .sort((a, b) => Number(b.version) - Number(a.version))[0] ?? null,
      ),
    ),
    findMany: jest.fn(({ where, take }: { where?: Row; take?: number }) =>
      Promise.resolve(
        tables[name].filter((row) => matches(row, where)).slice(0, take),
      ),
    ),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = { id: randomUUID(), created_at: new Date(), ...data };
      tables[name].push(row);
      return Promise.resolve(row);
    }),
    updateMany: jest.fn(({ where }: { where?: Row }) =>
      Promise.resolve({
        count: tables[name].filter((row) => matches(row, where)).length,
      }),
    ),
  });
  const delegates = {
    admission_policy_versions: delegate('admission_policy_versions'),
    admission_expiry_policy_versions: delegate(
      'admission_expiry_policy_versions',
    ),
    admission_capacity_versions: delegate('admission_capacity_versions'),
    admission_publication_authorships: delegate(
      'admission_publication_authorships',
    ),
    admission_evidence_requests: delegate('admission_evidence_requests'),
    admission_offers: delegate('admission_offers'),
    admission_applications: delegate('admission_applications'),
    admission_decisions: delegate('admission_decisions'),
    admission_outbox: delegate('admission_outbox'),
    admission_capacity_reservations: {
      ...capacityReservationsDelegate(
        () => tables.admission_capacity_reservations,
      ),
      aggregate: jest.fn(() =>
        Promise.resolve({ _count: { _all: 0 }, _max: { slot_no: null } }),
      ),
    },
    tenants: {
      findUnique: jest.fn(() =>
        Promise.resolve({ timezone: 'Africa/Nairobi' }),
      ),
    },
  };
  return { tables, delegates };
}

export async function schoolWorld() {
  const approvers = world();
  approvers.db.profiles.rows.push({
    id: BYSTANDER,
    tenant_id: TENANT,
    status: 'active',
  });
  approvers.db.user_roles.rows.push({
    id: randomUUID(),
    user_id: BYSTANDER,
    tenant_id: TENANT,
    organization_id: SCHOOL,
  });
  // A label that must never decide anything.
  for (const row of approvers.db.user_roles.rows) row.role = 'teacher';
  // Each member re-authenticated a moment ago, in their own session.
  const proofs: Row[] = [ADMIN, PERSON, OTHER, BYSTANDER].map((userId) => ({
    tenant_id: TENANT,
    user_id: userId,
    session_id: sessionOf(userId),
    authenticated_at: new Date(),
    method: 'password',
  }));
  const { tables, delegates } = admissionsTables();
  const audit = { logAwait: jest.fn(() => Promise.resolve()) };
  const clock = approvers.db.$queryRaw;
  const transact = approvers.db.$transaction.getMockImplementation();
  if (!transact) throw new Error('world() lost its transaction double');
  /** The school row locks the services sent, and whether they find the school. */
  const locks: { statement: string; values: unknown[] }[] = [];
  const controls = { schoolFound: true };
  Object.assign(approvers.db, delegates, {
    session_reauth_proofs: {
      findFirst: jest.fn(({ where }: { where?: Row }) =>
        Promise.resolve(proofs.find((row) => matches(row, where)) ?? null),
      ),
    },
    // A tagged template is the school row lock; a Sql object is the clock read.
    $queryRaw: jest.fn((first: unknown, ...values: unknown[]) => {
      if (!Array.isArray(first)) return clock();
      // The duty-rule reads (feature 82 FR-017): no version is published here.
      if (first.join('?').includes('_rule_publications'))
        return Promise.resolve([]);
      locks.push({ statement: first.join('?'), values });
      const [tenantId, schoolId] = values;
      return Promise.resolve(
        approvers.db.organizations.rows.filter(
          (row) =>
            controls.schoolFound &&
            row.tenant_id === tenantId &&
            row.id === schoolId,
        ),
      );
    }),
    $transaction: jest.fn(async (work: Parameters<typeof transact>[0]) => {
      const before = Object.fromEntries(
        Object.entries(tables).map(([name, rows]) => [name, [...rows]]),
      );
      try {
        return await transact(work);
      } catch (error) {
        for (const [name, rows] of Object.entries(tables))
          rows.splice(0, rows.length, ...before[name]);
        throw error;
      }
    }),
  });

  @Global()
  @Module({
    providers: [{ provide: AuditService, useValue: audit }],
    exports: [AuditService],
  })
  class AuditDoubleModule {}

  const moduleRef = await Test.createTestingModule({
    imports: [AuditDoubleModule, AdmissionsPolicyPublicationModule],
  })
    .overrideProvider(PrismaService)
    .useValue(approvers.prisma)
    .compile();

  async function as(userId: string, user: Row = {}) {
    const context = ContextIdFactory.create();
    moduleRef.registerRequestByContextId(
      {
        user: {
          tenant_id: TENANT,
          sub: userId,
          sessionId: sessionOf(userId),
          ...user,
        },
      },
      context,
    );
    return {
      publisher: await moduleRef.resolve(
        AdmissionsPolicyPublicationService,
        context,
        { strict: false },
      ),
      authorship: await moduleRef.resolve(
        AdmissionsPublicationAuthorshipService,
        context,
        { strict: false },
      ),
    };
  }

  /** A school administrator names a person through the real grant lifecycle. */
  async function name(
    personId: string,
    kind: PublicationKind,
    organizationId = SCHOOL,
  ): Promise<string> {
    const grant = await new ApproverGrantsService(approvers.prisma).issue(
      actor(ADMIN),
      input({ personId, family: FAMILY_OF[kind], organizationId }),
    );
    return grant.id;
  }

  const published = () =>
    tables.admission_policy_versions.length +
    tables.admission_expiry_policy_versions.length +
    tables.admission_capacity_versions.length;

  return {
    approvers,
    tables,
    audit,
    proofs,
    locks,
    controls,
    moduleRef,
    as,
    name,
    published,
    sibling: SIBLING,
  };
}

/** The publication command an approver sends, naming their nomination. */
export function publication(
  kind: PublicationKind,
  grantId: string,
): AdmissionPublication {
  return { ...command(kind), grant_id: grantId };
}
