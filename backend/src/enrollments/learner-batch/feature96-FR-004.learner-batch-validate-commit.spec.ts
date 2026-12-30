import { ValidationPipe } from '@nestjs/common';
import { Feature96LearnerBatchCreateDto } from './dto/learner-batch-create.dto';
import { validateLearnerBatchItems } from './learner-batch-validate.helper';
import { runLearnerBatchChunk } from './learner-batch-chunk.helper';
import {
  learnerBatchFingerprint,
  learnerBatchIdempotencyKey,
} from './learner-batch-create.helper';
import {
  INTENT,
  PUBLISHED_POLICY,
  SCHOOL,
  TENANT,
  YEAR,
  itemContext,
  rosterItem,
  validationPrisma,
} from './learner-batch.spec-helper';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

function body(count: number) {
  return {
    intent_id: INTENT,
    organization_id: SCHOOL,
    academic_year_id: YEAR,
    items: Array.from({ length: count }, (_, i) => rosterItem(i)),
  };
}

const meta = {
  type: 'body' as const,
  metatype: Feature96LearnerBatchCreateDto,
};

describe('Feature 96 FR-004 (BP-BLUEPRINT-0472-001): validate-then-commit, idempotent and restartable', () => {
  it('accepts exactly 1,500 items and refuses 1,501 before any effect', async () => {
    await expect(pipe.transform(body(1500), meta)).resolves.toBeDefined();
    await expect(pipe.transform(body(1501), meta)).rejects.toThrow();
  });

  it('the validation pass writes nothing to learners or memberships', async () => {
    const prisma = validationPrisma();
    await validateLearnerBatchItems(
      prisma as never,
      { tenantId: TENANT, organizationId: SCHOOL, academicYearId: YEAR },
      [rosterItem(1), rosterItem(1)],
    );
    expect(prisma.students.create).not.toHaveBeenCalled();
    expect(prisma.student_enrollments.create).not.toHaveBeenCalled();
    expect(prisma.student_enrollments.createMany).not.toHaveBeenCalled();
  });

  it('binds the batch to its intent: same request → same key and fingerprint; changed request → new fingerprint', () => {
    const dto = body(3) as Feature96LearnerBatchCreateDto;
    expect(learnerBatchIdempotencyKey(INTENT)).toHaveLength(64);
    expect(learnerBatchFingerprint(dto)).toBe(
      learnerBatchFingerprint(body(3) as never),
    );
    expect(learnerBatchFingerprint(dto)).not.toBe(
      learnerBatchFingerprint(body(4) as never),
    );
  });

  it('resume reads only non-terminal items, so committed items are never re-applied', async () => {
    const prisma = {
      enrolment_prerequisite_policy_versions: {
        findFirst: jest.fn().mockResolvedValue(PUBLISHED_POLICY),
      },
      learner_batch_items: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn(),
    };
    await runLearnerBatchChunk(prisma as never, itemContext());
    const query = prisma.learner_batch_items.findMany.mock.calls[0][0];
    expect(query.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      outcome: 'pending',
    });
    expect(query.orderBy).toEqual({ item_index: 'asc' });
    expect(query.take).toBeLessThanOrEqual(100);
  });
});
