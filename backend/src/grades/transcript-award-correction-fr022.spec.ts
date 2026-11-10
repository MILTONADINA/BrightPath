import { ConflictException, NotFoundException } from '@nestjs/common';
import { TranscriptRecognitionService } from './transcript-recognition.service';
import { TranscriptRecognitionReadService } from './transcript-recognition-read.service';
import { RecordAwardDecisionDto } from './dto/transcript-recognition.dto';

jest.mock('./transcript-student-scope.helper', () => ({
  transcriptStudentSchoolWhere: async () => ({ tenant_id: 'tenant-A' }),
}));
jest.mock('./transcript-request-scope.helper', () => ({
  transcriptRequestSchoolWhere: async () => ({ tenant_id: 'tenant-A' }),
}));

/**
 * FR-022 / US-90.13 (BP-BLUEPRINT-0589-001). A correction is a new linked row; the original
 * is never altered; a withdrawn correction stops recognition at the read path.
 */

const TENANT = 'tenant-A';
const STUDENT = '6d2e3f4a-5b6c-4d7e-9f80-a1b2c3d4e5f6';
const ORIGINAL = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
const USER = 'registrar-1';
const CORRECTION_INTENT = '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e';
const READ_ISSUER = 'issuer-1';

const body = (over: Partial<RecordAwardDecisionDto> = {}) =>
  ({
    intent_id: CORRECTION_INTENT,
    student_id: STUDENT,
    award_code: 'HONOURS-1',
    status: 'withdrawn',
    consent: 'withdrawn',
    corrects_decision_id: ORIGINAL,
    ...over,
  }) as RecordAwardDecisionDto;

function writeSide(opts: { original?: { id: string } | null } = {}) {
  const tx = {
    students: {
      findFirst: jest.fn().mockResolvedValue({ id: STUDENT }),
    },
    transcript_award_decisions: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.original === undefined ? { id: ORIGINAL } : opts.original,
        ),
      create: jest.fn().mockResolvedValue({ id: 'c1' }),
      update: jest.fn(),
    },
  };
  const prisma = {
    transcript_award_decisions: {
      findFirst: jest.fn().mockResolvedValue(null),
      update: jest.fn(),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new TranscriptRecognitionService(
    prisma as never,
    audit as never,
  );
  return { service, prisma, tx, audit };
}

describe('FR-022 a correction to an award decision is a linked append-only row', () => {
  it('FR-022 links the correction to the original in the same transaction and never updates the original', async () => {
    const { service, tx, prisma, audit } = writeSide();
    await service.recordAwardDecision(TENANT, USER, body());
    expect(
      tx.transcript_award_decisions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      student_id: STUDENT,
      award_code: 'HONOURS-1',
      status: 'withdrawn',
      corrects_decision_id: ORIGINAL,
    });
    expect(tx.transcript_award_decisions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: ORIGINAL,
          tenant_id: TENANT,
          student_id: STUDENT,
          award_code: 'HONOURS-1',
        },
      }),
    );
    expect(tx.transcript_award_decisions.update).not.toHaveBeenCalled();
    expect(prisma.transcript_award_decisions.update).not.toHaveBeenCalled();
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'TranscriptAwardDecision',
        changes: expect.objectContaining({ corrects_decision_id: ORIGINAL }),
      }),
      { tx: expect.anything() },
    );
  });

  it('FR-022 refuses a correction of another learner, another award or another tenant, without writing', async () => {
    const { service, tx, audit } = writeSide({ original: null });
    await expect(
      service.recordAwardDecision(
        TENANT,
        USER,
        body({ corrects_decision_id: '3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f' }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.transcript_award_decisions.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-022 replays the same correction for the same intent and refuses intent reuse with a different link', async () => {
    const original = {
      id: 'c1',
      student_id: STUDENT,
      award_code: 'HONOURS-1',
      status: 'withdrawn',
      consent: 'withdrawn',
      corrects_decision_id: ORIGINAL,
    };
    const { service, prisma, tx } = writeSide();
    prisma.transcript_award_decisions.findFirst.mockResolvedValueOnce(original);
    await expect(
      service.recordAwardDecision(TENANT, USER, body()),
    ).resolves.toBe(original);
    expect(tx.transcript_award_decisions.create).not.toHaveBeenCalled();
    prisma.transcript_award_decisions.findFirst.mockResolvedValueOnce({
      ...original,
      corrects_decision_id: null,
    });
    await expect(
      service.recordAwardDecision(TENANT, USER, body()),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('FR-022 a withdrawn correction stops new recognition at the read path', () => {
  it('FR-022 the latest withdrawn row publishes no recognition field even when the original was approved', async () => {
    const prisma = {
      transcript_requests: {
        findFirst: jest.fn().mockResolvedValue({ student_id: STUDENT }),
      },
      // distinct award_code, latest first: the correction (withdrawn) is the current row.
      transcript_award_decisions: {
        findMany: jest.fn().mockResolvedValue([
          {
            award_code: 'HONOURS-1',
            status: 'withdrawn',
            consent: 'withdrawn',
          },
        ]),
      },
      transcript_disclosure_policies: {
        findFirst: jest.fn().mockResolvedValue({
          issuer_id: READ_ISSUER,
          schema_version: 1,
          disclosed_recognition_fields: ['HONOURS-1'],
        }),
      },
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const reader = new TranscriptRecognitionReadService(
      prisma as never,
      audit as never,
    );
    const result = await reader.recognitionFieldsForRequest(
      'request-1',
      TENANT,
      READ_ISSUER,
      USER,
    );
    expect(result.published).not.toContain('HONOURS-1');
    expect(prisma.transcript_award_decisions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ distinct: ['award_code'] }),
    );
  });
});
