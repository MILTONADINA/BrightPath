import { randomUUID } from 'crypto';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { EnrolmentBatchContext } from './enrolment-batch-item.helper';

export const TENANT = randomUUID();
export const SCHOOL = randomUUID();
export const ACTOR = randomUUID();
export const LEARNER = randomUUID();
export const COHORT = randomUUID();
export const CALENDAR = randomUUID();
export const POLICY = randomUUID();
export const PREREQUISITE = randomUUID();
export const BATCH = randomUUID();
export const INTENT = randomUUID();
export const ITEM = randomUUID();
export const MEMBERSHIP = randomUUID();
export const actor = { tenantId: TENANT, actorId: ACTOR };
export const input = {
  intent_id: INTENT,
  organization_id: SCHOOL,
  cohort_version_id: COHORT,
  effective_from: '2026-01-02',
  items: [
    {
      item_id: ITEM,
      learner_id: LEARNER,
      learner_number: 'LN-1',
      prerequisite_record_id: PREREQUISITE,
    },
  ],
};
export const context: EnrolmentBatchContext = {
  tenantId: TENANT,
  organizationId: SCHOOL,
  actorId: ACTOR,
  batchId: BATCH,
  leaseOwner: randomUUID(),
  academicYearId: '',
  enrollmentDate: new Date('2026-01-02'),
  cohortVersionId: COHORT,
  effectiveFrom: '2026-01-02',
};
export function batchRow() {
  return {
    id: BATCH,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    operation: 'enrolment',
    cohort_version_id: COHORT,
    effective_from: new Date('2026-01-02'),
    intent_id: INTENT,
    state: 'processing',
    contract_version: 3,
    total_items: 1,
    pending_count: 1,
    committed_count: 0,
    conflicted_count: 0,
    rejected_count: 0,
    skipped_duplicate_count: 0,
    indeterminate_count: 0,
    next_item_index: 0,
  };
}
export function itemTx() {
  return {
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }) },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    academic_calendar_versions: {
      findFirst: jest.fn().mockResolvedValue({ academic_year_id: CALENDAR }),
    },
    academic_years: {
      findFirst: jest.fn().mockResolvedValue({
        status: 'active',
        end_date: new Date('2099-12-31'),
      }),
    },
    $queryRaw: jest
      .fn()
      .mockResolvedValueOnce([{ cohort_key: COHORT }])
      .mockResolvedValue([{ capacity: 30, active: 29 }]),
    $executeRaw: jest.fn(),
    learner_batches: {
      findFirst: jest.fn().mockResolvedValue(batchRow()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn().mockResolvedValue(batchRow()),
    },
    learner_batch_items: {
      findFirst: jest.fn().mockResolvedValue({
        item_index: 0,
        item_id: ITEM,
        learner_number: 'LN-1',
        student_id: LEARNER,
        prerequisite_record_id: PREREQUISITE,
        outcome: 'pending',
      }),
      findMany: jest.fn().mockResolvedValue([{ item_index: 0 }]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      createMany: jest.fn(),
    },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: LEARNER, current_status: 'active' }),
      create: jest.fn(),
    },
    student_enrollments: {
      create: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    },
    enrolment_membership_ends: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    enrolment_memberships: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({
        id: MEMBERSHIP,
        organization_id: SCHOOL,
        learner_id: LEARNER,
        cohort_version_id: COHORT,
        calendar_version_id: CALENDAR,
        effective_from: new Date('2026-01-02'),
        status: 'active',
        prerequisite_record_id: PREREQUISITE,
        intent_id: ITEM,
        created_at: new Date('2026-01-02'),
      }),
    },
    enrolment_prerequisite_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({
        id: POLICY,
        configuration: { prerequisite_kinds: ['ACCEPTED_OFFER'] },
      }),
    },
    enrolment_prerequisite_records: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ prerequisite_kind: 'ACCEPTED_OFFER' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    academic_cohort_versions: {
      findFirst: jest.fn().mockResolvedValue({
        status: 'published',
        calendar_version_id: CALENDAR,
      }),
    },
    audit_logs: { create: jest.fn() },
  };
}
export function asTx(tx: object): Prisma.TransactionClient {
  return tx as Prisma.TransactionClient;
}
export function asPrisma(tx: object): PrismaService {
  return tx as PrismaService;
}
