import { Test, TestingModule } from '@nestjs/testing';
import { ActivitiesResultsService } from './activities-results.service';
import { ActivitiesResultCorrectionService } from './activities-result-correction.service';
import { ACTIVITY_FACTS_PORT } from './activities-facts.port';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTOR,
  CORRECT_INTENT,
  RESULT_INTENT,
  SCOPE,
  grantingFacts,
  mockPrisma,
} from './testing/activities-behaviour.fixtures';

const PARTICIPATION_ID = 'participation-1';
const EVENT_ID = 'event-1';
const RESULT_ID = 'result-1';

async function build(
  prisma: ReturnType<typeof mockPrisma>,
  facts: ReturnType<typeof grantingFacts>,
) {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      ActivitiesResultsService,
      ActivitiesResultCorrectionService,
      { provide: PrismaService, useValue: prisma },
      { provide: ACTIVITY_FACTS_PORT, useValue: facts },
    ],
  }).compile();
  return {
    results: module.get(ActivitiesResultsService),
    corrections: module.get(ActivitiesResultCorrectionService),
  };
}

function seedEnrolledEvent(prisma: ReturnType<typeof mockPrisma>) {
  prisma.activity_events.findFirst.mockResolvedValue({
    id: EVENT_ID,
    activity_id: 'activity-chess-1',
  });
  prisma.activity_participation_records.findFirst.mockResolvedValue({
    id: PARTICIPATION_ID,
    activity_id: 'activity-chess-1',
    status: 'enrolled',
  });
  prisma.activity_result_versions.findFirst.mockResolvedValue(null);
  prisma.activity_results.findFirst.mockResolvedValue(null);
  prisma.activity_results.create.mockResolvedValue({ id: RESULT_ID });
}

const recordInput = {
  participation_id: PARTICIPATION_ID,
  value: 'Completed round 3',
  source_ref: 'coach-sheet-7',
  intent_id: RESULT_INTENT,
};

const correctionInput = {
  base_version: 1,
  value: 'Completed round 4',
  source_ref: 'coach-sheet-8',
  reason: 'Sheet transcription error',
  intent_id: CORRECT_INTENT,
};

describe('FR-004 result and correction', () => {
  it('FR-004: a recorded result creates a private first version and no recognition, media or merit label', async () => {
    const prisma = mockPrisma();
    seedEnrolledEvent(prisma);
    prisma.activity_result_versions.create.mockResolvedValue({});
    const { results } = await build(prisma, grantingFacts());

    const outcome = await results.recordResult(
      SCOPE,
      ACTOR,
      EVENT_ID,
      recordInput,
    );

    expect(outcome).toEqual({
      result_id: RESULT_ID,
      version: 1,
      recognition: 'WITHHELD',
    });
    expect(prisma.activity_recognitions.create).not.toHaveBeenCalled();
    expect(prisma.activity_media_publications.create).not.toHaveBeenCalled();
    expect(prisma.activity_participation_records.update).not.toHaveBeenCalled();
  });

  it('FR-004: a participant outside the event activity cannot receive a result', async () => {
    const prisma = mockPrisma();
    seedEnrolledEvent(prisma);
    prisma.activity_participation_records.findFirst.mockResolvedValue({
      id: PARTICIPATION_ID,
      activity_id: 'another-activity',
      status: 'enrolled',
    });
    const { results } = await build(prisma, grantingFacts());

    const error = await results
      .recordResult(SCOPE, ACTOR, EVENT_ID, recordInput)
      .catch((caught: unknown) => caught);

    expect((error as DomainException).code).toBe(
      ErrorCode.ACTIVITY_NOT_PARTICIPANT,
    );
    expect(prisma.activity_results.create).not.toHaveBeenCalled();
  });

  it('FR-004: with no configured corrector (LB-07) a correction is refused and the prior results stay unchanged', async () => {
    const prisma = mockPrisma();
    prisma.activity_results.findFirst.mockResolvedValue({ id: RESULT_ID });
    prisma.activity_result_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version: 1 });
    const facts = grantingFacts();
    const { corrections } = await build(prisma, facts);

    const error = await corrections
      .correctResult(SCOPE, ACTOR, RESULT_ID, correctionInput)
      .catch((caught: unknown) => caught);

    expect((error as DomainException).code).toBe(
      ErrorCode.ACTIVITY_CORRECTOR_REQUIRED,
    );
    expect(prisma.activity_result_versions.create).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'refused' }),
      }),
    );
  });

  it('FR-004: the configured corrector correcting from a stale source is refused and no version is appended', async () => {
    const prisma = mockPrisma();
    prisma.activity_results.findFirst.mockResolvedValue({ id: RESULT_ID });
    prisma.activity_result_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version: 2 });
    const facts = grantingFacts();
    facts.readConfiguredCorrector.mockResolvedValue(ACTOR);
    const { corrections } = await build(prisma, facts);

    const error = await corrections
      .correctResult(SCOPE, ACTOR, RESULT_ID, {
        ...correctionInput,
        base_version: 1,
      })
      .catch((caught: unknown) => caught);

    expect((error as DomainException).code).toBe(
      ErrorCode.ACTIVITY_STALE_SOURCE,
    );
    expect(prisma.activity_result_versions.create).not.toHaveBeenCalled();
  });

  it('FR-004: the configured corrector correcting the current version appends version n+1 and keeps history', async () => {
    const prisma = mockPrisma();
    prisma.activity_results.findFirst.mockResolvedValue({ id: RESULT_ID });
    prisma.activity_result_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version: 1 });
    prisma.activity_result_versions.create.mockResolvedValue({});
    const facts = grantingFacts();
    facts.readConfiguredCorrector.mockResolvedValue(ACTOR);
    const { corrections } = await build(prisma, facts);

    const outcome = await corrections.correctResult(
      SCOPE,
      ACTOR,
      RESULT_ID,
      correctionInput,
    );

    expect(outcome).toEqual({
      result_id: RESULT_ID,
      version: 2,
      corrects_version: 1,
    });
    expect(prisma.activity_result_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ version: 2, corrects_version: 1 }),
    });
    expect(prisma.activity_result_versions.update).not.toHaveBeenCalled();
    expect(prisma.activity_result_versions.delete).not.toHaveBeenCalled();
  });
});

describe('FR-001 participation, result and publication are separate operations', () => {
  it('FR-001: recording a participation and a result publishes no name or photo and writes no publication row', async () => {
    const prisma = mockPrisma();
    seedEnrolledEvent(prisma);
    prisma.activity_result_versions.create.mockResolvedValue({});
    const { results } = await build(prisma, grantingFacts());

    await results.recordResult(SCOPE, ACTOR, EVENT_ID, recordInput);

    expect(prisma.activity_recognitions.create).not.toHaveBeenCalled();
    expect(prisma.activity_media_publications.create).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'activity.result.recorded' }),
      }),
    );
  });
});
