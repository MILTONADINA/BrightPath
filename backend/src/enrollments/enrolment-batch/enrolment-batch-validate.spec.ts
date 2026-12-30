import { BadRequestException, ConflictException } from '@nestjs/common';
import {
  assertLearnerAtSchool,
  loadPublishedPolicy,
} from '../../enrolment-create/enrolment-create-helper';
import { validateEnrolmentBatch } from './enrolment-batch-create.helper';
import {
  asTx,
  input,
  LEARNER,
  POLICY,
  SCHOOL,
  TENANT,
} from './enrolment-batch.spec-helper';

/**
 * BP-ENROLMENT-BATCH-AC-001, the no-effect validation pass: it reads only and
 * reports one finding per item (duplicates, an unknown learner, an unpublished
 * policy, an outcome it could not determine). Nothing here writes.
 */
jest.mock('../../enrolment-create/enrolment-create-helper', () => ({
  ...jest.requireActual('../../enrolment-create/enrolment-create-helper'),
  loadPublishedPolicy: jest.fn(),
  assertLearnerAtSchool: jest.fn(),
  loadCurrentCohort: jest.fn(),
  assertPrerequisiteAuthorized: jest.fn(),
}));
jest.mock(
  '../../enrolment-create/enrolment-prerequisite-policy.helper',
  () => ({
    ...jest.requireActual(
      '../../enrolment-create/enrolment-prerequisite-policy.helper',
    ),
    assertLearnerStatusPermitsMembership: jest.fn(),
  }),
);

const first = input.items[0];
const policy = { id: POLICY, prerequisiteKinds: ['admission_decision'] };

function reads(found: { id: string } | null = { id: LEARNER }) {
  const findFirst = jest.fn().mockResolvedValue(found);
  return { tx: asTx({ students: { findFirst } }), findFirst };
}

describe('BP-ENROLMENT-BATCH-001 validation findings', () => {
  beforeEach(() => {
    jest.mocked(loadPublishedPolicy).mockReset().mockResolvedValue(policy);
    jest.mocked(assertLearnerAtSchool).mockReset();
  });

  it('refuses a batch that repeats an item id before reading anything', async () => {
    const { tx, findFirst } = reads();
    await expect(
      validateEnrolmentBatch(tx, TENANT, {
        ...input,
        items: [first, { ...first, learner_number: 'LN-2' }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(loadPublishedPolicy).not.toHaveBeenCalled();
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('reports a repeated learner as a skipped duplicate pointing at its first item', async () => {
    const { tx, findFirst } = reads();
    const findings = await validateEnrolmentBatch(tx, TENANT, {
      ...input,
      items: [
        first,
        { ...first, item_id: '99999999-9999-4999-8999-999999999999' },
      ],
    });
    expect(findings.map((f) => f.outcome)).toEqual([
      'pending',
      'skipped_duplicate',
    ]);
    expect(findings[1]).toMatchObject({
      code: 'ENROLMENT.BATCH.DUPLICATE_LEARNER_NUMBER',
      duplicate: 0,
    });
    // The duplicate is never looked up: one learner read for two items.
    expect(findFirst).toHaveBeenCalledTimes(1);
  });

  it('looks the learner up by tenant, school and school learner number, and reports an unknown learner per item', async () => {
    const { tx, findFirst } = reads(null);
    const findings = await validateEnrolmentBatch(tx, TENANT, input);
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: LEARNER,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        admission_number: first.learner_number,
        deleted_at: null,
      },
      select: { id: true },
    });
    expect(findings).toEqual([
      expect.objectContaining({
        outcome: 'conflicted',
        code: 'ENROLMENT_BATCH_LEARNER_NOT_FOUND',
        duplicate: null,
      }),
    ]);
  });

  it('with no published policy every item carries the typed prerequisite refusal and the finding says the policy is unconfigured', async () => {
    jest.mocked(loadPublishedPolicy).mockResolvedValue(null);
    const { tx, findFirst } = reads();
    const findings = await validateEnrolmentBatch(tx, TENANT, input);
    expect(findings).toEqual([
      expect.objectContaining({
        outcome: 'conflicted',
        code: 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED',
      }),
    ]);
    expect(findings[0].policyVersion.endsWith(':unconfigured')).toBe(true);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('a typed refusal from the shared school check is kept, and a failure it cannot classify is indeterminate, not rejected', async () => {
    jest
      .mocked(assertLearnerAtSchool)
      .mockRejectedValueOnce(
        new ConflictException({ code: 'ENROLMENT_LEARNER_NOT_AT_SCHOOL' }),
      );
    const refused = await validateEnrolmentBatch(reads().tx, TENANT, input);
    expect(refused[0]).toMatchObject({
      outcome: 'conflicted',
      code: 'ENROLMENT_LEARNER_NOT_AT_SCHOOL',
    });

    jest
      .mocked(assertLearnerAtSchool)
      .mockRejectedValueOnce(new Error('connection lost'));
    const unknown = await validateEnrolmentBatch(reads().tx, TENANT, input);
    expect(unknown[0]).toMatchObject({
      outcome: 'indeterminate',
      code: 'ENROLMENT.BATCH.OUTCOME_UNKNOWN',
    });
  });
});
