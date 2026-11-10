import { Test, TestingModule } from '@nestjs/testing';
import { ActivitiesRecognitionService } from './activities-recognition.service';
import { ActivitiesMediaService } from './activities-media.service';
import { ACTIVITY_FACTS_PORT } from './activities-facts.port';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTOR,
  GRANTED_AUDIENCE,
  LEARNER_ID,
  MEDIA_INTENT,
  RECOGNITION_INTENT,
  SCOPE,
  grantingFacts,
  mockPrisma,
} from './testing/activities-behaviour.fixtures';

const RESULT_ID = 'result-1';
const MEDIA_OBJECT_ID = 'media-object-1';

async function build(
  prisma: ReturnType<typeof mockPrisma>,
  facts: ReturnType<typeof grantingFacts>,
) {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      ActivitiesRecognitionService,
      ActivitiesMediaService,
      { provide: PrismaService, useValue: prisma },
      { provide: ACTIVITY_FACTS_PORT, useValue: facts },
    ],
  }).compile();
  return {
    recognition: module.get(ActivitiesRecognitionService),
    media: module.get(ActivitiesMediaService),
  };
}

function seedResult(prisma: ReturnType<typeof mockPrisma>) {
  prisma.activity_results.findFirst.mockResolvedValue({
    id: RESULT_ID,
    participation_id: 'participation-1',
  });
  prisma.activity_participation_records.findFirst.mockResolvedValue({
    learner_id: LEARNER_ID,
  });
  prisma.activity_recognitions.findFirst.mockResolvedValue(null);
}

const publishInput = {
  audience: GRANTED_AUDIENCE,
  intent_id: RECOGNITION_INTENT,
};

async function codeOf(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error('expected rejection');
    },
    (caught: unknown) => (caught as DomainException).code,
  );
}

describe('FR-005 recognition publication', () => {
  it('FR-005: publication under current consent emits only a minimized projection with no learner identity', async () => {
    const prisma = mockPrisma();
    seedResult(prisma);
    prisma.activity_recognitions.create.mockResolvedValue({
      id: 'recognition-1',
    });
    const { recognition } = await build(prisma, grantingFacts());

    const projection = await recognition.publish(
      SCOPE,
      ACTOR,
      RESULT_ID,
      publishInput,
    );

    expect(projection).toEqual({
      recognition_id: 'recognition-1',
      state: 'PUBLISHED',
      minimization: 'label_only',
    });
    expect(JSON.stringify(projection)).not.toMatch(/learner|name|photo/i);
  });

  it('FR-005: revoked consent at commit denies publication and writes no recognition', async () => {
    const prisma = mockPrisma();
    seedResult(prisma);
    const facts = grantingFacts();
    facts.readConsent.mockResolvedValue({
      state: 'REVOKED',
      consentRef: 'c-1',
      checkedAt: new Date(),
      grantedAudience: GRANTED_AUDIENCE,
    });
    const { recognition } = await build(prisma, facts);

    expect(
      await codeOf(recognition.publish(SCOPE, ACTOR, RESULT_ID, publishInput)),
    ).toBe(ErrorCode.ACTIVITY_CONSENT_REVOKED);
    expect(prisma.activity_recognitions.create).not.toHaveBeenCalled();
  });

  it('FR-005: a widened audience is refused as AUDIENCE_WIDENED', async () => {
    const prisma = mockPrisma();
    seedResult(prisma);
    const { recognition } = await build(prisma, grantingFacts());

    expect(
      await codeOf(
        recognition.publish(SCOPE, ACTOR, RESULT_ID, {
          ...publishInput,
          audience: 'public',
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_AUDIENCE_WIDENED);
    expect(prisma.activity_recognitions.create).not.toHaveBeenCalled();
  });

  it('FR-005: consent is re-read at execution time on every publication (no cached consent)', async () => {
    const prisma = mockPrisma();
    seedResult(prisma);
    prisma.activity_recognitions.create.mockResolvedValue({
      id: 'recognition-1',
    });
    const facts = grantingFacts();
    const { recognition } = await build(prisma, facts);

    await recognition.publish(SCOPE, ACTOR, RESULT_ID, publishInput);
    await recognition.publish(SCOPE, ACTOR, RESULT_ID, {
      ...publishInput,
      intent_id: 'intent-recognition-02',
    });

    expect(facts.readConsent).toHaveBeenCalledTimes(2);
    expect(facts.readConsent).toHaveBeenCalledWith(
      SCOPE,
      LEARNER_ID,
      'activity_recognition',
    );
  });

  it('FR-005: withdrawal is attributable, marks the projection WITHDRAWN and never rewrites the result', async () => {
    const prisma = mockPrisma();
    prisma.activity_recognitions.findFirst.mockResolvedValue({
      id: 'recognition-1',
      state: 'PUBLISHED',
      withdraw_intent_id: null,
    });
    prisma.activity_recognitions.updateMany.mockResolvedValue({ count: 1 });
    const { recognition } = await build(prisma, grantingFacts());

    const outcome = await recognition.withdraw(SCOPE, ACTOR, 'recognition-1', {
      reason: 'Parent request',
      intent_id: 'intent-withdraw-recognition-01',
    });

    expect(outcome).toEqual({
      recognition_id: 'recognition-1',
      state: 'WITHDRAWN',
    });
    expect(prisma.activity_recognitions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          state: 'WITHDRAWN',
          withdrawn_by: ACTOR,
        }),
      }),
    );
    expect(prisma.activity_results.update).not.toHaveBeenCalled();
    expect(prisma.activity_result_versions.create).not.toHaveBeenCalled();
  });
});

describe('FR-006 media publication', () => {
  const mediaInput = {
    media_object_id: MEDIA_OBJECT_ID,
    learner_id: LEARNER_ID,
    audience: GRANTED_AUDIENCE,
    intent_id: MEDIA_INTENT,
  };

  it('FR-006: a granted, usable, unwidened media publication is recorded with its scan state', async () => {
    const prisma = mockPrisma();
    prisma.activity_media_publications.findFirst.mockResolvedValue(null);
    prisma.activity_media_publications.create.mockResolvedValue({
      id: 'media-pub-1',
    });
    const { media } = await build(prisma, grantingFacts());

    expect(await media.publish(SCOPE, ACTOR, mediaInput)).toEqual({
      media_publication_id: 'media-pub-1',
      state: 'PUBLISHED',
    });
    expect(prisma.activity_media_publications.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        scan_state_at_publish: 'USABLE',
        state: 'PUBLISHED',
      }),
    });
  });

  it('FR-006: enrolment or a result alone never authorizes an image: missing media consent denies publication', async () => {
    const prisma = mockPrisma();
    prisma.activity_media_publications.findFirst.mockResolvedValue(null);
    const facts = grantingFacts();
    facts.readConsent.mockResolvedValue({
      state: 'MISSING',
      consentRef: null,
      checkedAt: new Date(),
      grantedAudience: null,
    });
    const { media } = await build(prisma, facts);

    expect(await codeOf(media.publish(SCOPE, ACTOR, mediaInput))).toBe(
      ErrorCode.ACTIVITY_CONSENT_REVOKED,
    );
    expect(prisma.activity_media_publications.create).not.toHaveBeenCalled();
  });

  it.each(['UNKNOWN', 'PENDING', 'INFECTED'] as const)(
    'FR-006: scan state %s is unusable: publication denied and no private evidence is changed',
    async (scan) => {
      const prisma = mockPrisma();
      prisma.activity_media_publications.findFirst.mockResolvedValue(null);
      const facts = grantingFacts();
      facts.readMediaScan.mockResolvedValue(scan);
      const { media } = await build(prisma, facts);

      expect(await codeOf(media.publish(SCOPE, ACTOR, mediaInput))).toBe(
        ErrorCode.ACTIVITY_SCAN_UNUSABLE,
      );
      expect(prisma.activity_media_publications.create).not.toHaveBeenCalled();
      expect(
        prisma.activity_media_publications.updateMany,
      ).not.toHaveBeenCalled();
    },
  );

  it('FR-006: a widened audience after consent is refused as AUDIENCE_WIDENED', async () => {
    const prisma = mockPrisma();
    prisma.activity_media_publications.findFirst.mockResolvedValue(null);
    const { media } = await build(prisma, grantingFacts());

    expect(
      await codeOf(
        media.publish(SCOPE, ACTOR, { ...mediaInput, audience: 'public' }),
      ),
    ).toBe(ErrorCode.ACTIVITY_AUDIENCE_WIDENED);
  });

  it('FR-006: withdrawing a media publication keeps the record and is attributable', async () => {
    const prisma = mockPrisma();
    prisma.activity_media_publications.findFirst.mockResolvedValue({
      id: 'media-pub-1',
      state: 'PUBLISHED',
    });
    prisma.activity_media_publications.updateMany.mockResolvedValue({
      count: 1,
    });
    const { media } = await build(prisma, grantingFacts());

    expect(
      await media.withdraw(
        SCOPE,
        ACTOR,
        'media-pub-1',
        'Mis-published',
        'intent-media-withdraw-01',
      ),
    ).toEqual({
      media_publication_id: 'media-pub-1',
      state: 'WITHDRAWN',
    });
    expect(prisma.activity_media_publications.delete).not.toHaveBeenCalled();
    expect(prisma.activity_media_publications.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          state: 'WITHDRAWN',
          withdrawn_by: ACTOR,
        }),
      }),
    );
  });
});
