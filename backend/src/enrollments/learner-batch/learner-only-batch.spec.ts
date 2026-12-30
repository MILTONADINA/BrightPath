import { ValidationPipe } from '@nestjs/common';
import { Feature96LearnerBatchCreateDto } from './dto/learner-batch-create.dto';
import { validateLearnerBatchItems } from './learner-batch-validate.helper';
import { LearnerBatchService } from './learner-batch.service';
import { PrismaService } from '../../prisma/prisma.service';
import * as scope from './learner-batch-scope.helper';
import * as lease from './learner-batch-lease.helper';
import {
  itemTx,
  itemContext,
  validationPrisma,
  BATCH,
  INTENT,
  SCHOOL,
  TENANT,
  ACTOR,
  YEAR,
} from './learner-batch.spec-helper';
import { runEnrollmentSerializableTransaction } from '../enrollment-serializable-transaction';

jest.mock('../enrollment-serializable-transaction', () => ({
  runEnrollmentSerializableTransaction: jest.fn(),
}));
jest.mock('../enrollment-bulk-capacity-guard', () => ({
  resolveBulkEnrollDate: jest.fn().mockResolvedValue(new Date('2026-11-10')),
}));
jest.mock('./learner-batch-scope.helper', () => ({
  ...jest.requireActual('./learner-batch-scope.helper'),
  loadScopedLearnerBatch: jest.fn(),
  assertLearnerBatchAuthority: jest.fn(),
}));
jest.mock('./learner-batch-lease.helper', () => ({
  ...jest.requireActual('./learner-batch-lease.helper'),
  claimLearnerBatchLease: jest.fn().mockResolvedValue('lease-1'),
  releaseLearnerBatchLease: jest.fn().mockResolvedValue(undefined),
  finalizeLearnerBatch: jest.fn(),
}));

/** Exercise the public service, real chunk and item writer; only storage is doubled. */
describe('row 51 learner-only batch service boundary', () => {
  beforeEach(() => jest.clearAllMocks());
  it('commits only the learner and batch bookkeeping, never placement or other domain effects', async () => {
    const tx = itemTx();
    const row = {
      id: BATCH,
      organization_id: SCHOOL,
      academic_year_id: YEAR,
      intent_id: INTENT,
      state: 'validated',
      total_items: 1,
      pending_count: 1,
      committed_count: 0,
      rejected_count: 0,
      conflicted_count: 0,
      indeterminate_count: 0,
      skipped_duplicate_count: 0,
      next_item_index: 0,
      contract_version: 2,
    };
    jest
      .mocked(scope.loadScopedLearnerBatch)
      .mockResolvedValue(
        row as Awaited<ReturnType<typeof scope.loadScopedLearnerBatch>>,
      );
    jest
      .mocked(runEnrollmentSerializableTransaction)
      .mockImplementation(async (_prisma, run) => run(tx as PrismaService));
    const prisma = {
      learner_batch_items: {
        findMany: jest.fn().mockResolvedValue([{ item_index: 0 }]),
      },
      enrolment_prerequisite_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'policy-1',
          configuration: { prerequisite_kinds: ['EXISTING_LEARNER_RECORD'] },
        }),
      },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Lagos' }),
      },
      $transaction: jest.fn(),
    };
    const service = new LearnerBatchService(prisma as PrismaService);
    await service.commit({ tenantId: TENANT, actorId: ACTOR }, BATCH, INTENT);
    expect(tx.students.create).toHaveBeenCalledTimes(1);
    expect(tx.student_enrollments.create).not.toHaveBeenCalled();
    expect(tx.student_enrollments.count).not.toHaveBeenCalled();
    expect(tx.student_enrollments.findFirst).not.toHaveBeenCalled();
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(tx.students.create.mock.calls[0][0].data).not.toHaveProperty(
      'enrollment_date',
    );
    expect(tx.learner_batch_items.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          outcome: 'committed',
          enrollment_id: null,
        }),
      }),
    );
    expect(lease.finalizeLearnerBatch).toHaveBeenCalled();
    expect(itemContext().organizationId).toBe(SCHOOL);
    jest
      .mocked(scope.loadScopedLearnerBatch)
      .mockResolvedValue({ ...row, state: 'committed' } as Awaited<
        ReturnType<typeof scope.loadScopedLearnerBatch>
      >);
    await service.commit({ tenantId: TENANT, actorId: ACTOR }, BATCH, INTENT);
    expect(tx.students.create).toHaveBeenCalledTimes(1);
    expect(runEnrollmentSerializableTransaction).toHaveBeenCalledTimes(1);
  });

  it('accepts 1,500 items with no placement fields and refuses 1,501 at DTO and service boundaries before effects', async () => {
    const items = Array.from({ length: 1500 }, (_, n) => ({
      learner_number: `LN-${n}`,
      first_name: 'Amina',
      last_name: 'Okafor',
      status: 'enrolled',
    }));
    const body = {
      intent_id: INTENT,
      organization_id: SCHOOL,
      academic_year_id: YEAR,
      items,
    };
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const meta = {
      type: 'body' as const,
      metatype: Feature96LearnerBatchCreateDto,
    };
    await expect(pipe.transform(body, meta)).resolves.toBeDefined();
    const oversized = { ...body, items: [...items, items[0]] };
    await expect(pipe.transform(oversized, meta)).rejects.toThrow();
    const prisma = {
      $transaction: jest.fn(),
      learner_batches: { findFirst: jest.fn() },
    };
    await expect(
      new LearnerBatchService(prisma as PrismaService).create(
        { tenantId: TENANT, actorId: ACTOR },
        oversized as Feature96LearnerBatchCreateDto,
      ),
    ).rejects.toThrow('1 to 1,500');
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.learner_batches.findFirst).not.toHaveBeenCalled();
    expect(scope.assertLearnerBatchAuthority).not.toHaveBeenCalled();
  });

  it('validates learner-only rows without reading placement, capacity or period targets and writes no domain records', async () => {
    const prisma = validationPrisma();
    const findings = await validateLearnerBatchItems(
      prisma as PrismaService,
      {
        tenantId: TENANT,
        organizationId: SCHOOL,
        academicYearId: YEAR,
        learnerOnly: true,
      },
      [
        {
          learner_number: 'LN-1',
          first_name: 'Amina',
          last_name: 'Okafor',
          status: 'enrolled',
        },
      ],
    );
    expect(findings).toEqual([expect.objectContaining({ outcome: 'pending' })]);
    expect(prisma.class_sections.findMany).not.toHaveBeenCalled();
    expect(prisma.grade_levels.findMany).not.toHaveBeenCalled();
    expect(prisma.academic_years.findFirst).not.toHaveBeenCalled();
    expect(prisma.students.create).not.toHaveBeenCalled();
    expect(prisma.student_enrollments.create).not.toHaveBeenCalled();
  });
});
