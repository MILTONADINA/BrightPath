import { ConflictException, NotFoundException } from '@nestjs/common';
import { TranscriptRecognitionService } from './transcript-recognition.service';
import { TranscriptRecognitionReadService } from './transcript-recognition-read.service';
import { TranscriptRecognitionController } from './transcript-recognition.controller';
import {
  ApproveDisclosurePolicyDto,
  RecordAwardDecisionDto,
} from './dto/transcript-recognition.dto';

jest.mock('./transcript-student-scope.helper', () => ({
  transcriptStudentSchoolWhere: async () => ({ tenant_id: 'tenant-A' }),
}));
jest.mock('./transcript-request-scope.helper', () => ({
  transcriptRequestSchoolWhere: async () => ({ tenant_id: 'tenant-A' }),
}));

/**
 * FR-025 / US-90.13 (BP-BLUEPRINT-0591-001). A recognition field reaches a transcript
 * only with an approved award, granted consent and an issuer policy naming it. Exercised
 * through the service and the controller.
 */

const TENANT = 'tenant-A';
const OTHER_TENANT = 'tenant-B';
const USER = 'registrar-1';
const STUDENT = '3b9e5d1a-2c4f-4a7b-9d8e-1f2a3b4c5d6e';
const REQUEST = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
const INTENT = '6f1c2a7e-9b1d-4c6e-8a2f-3d4e5f607182';
const INTENT_2 = '7e2d3b8f-0c2e-4d7f-9b3a-4e5f60718293';
const ISSUER = 'uni-issuer-1';
const CALLER = { sub: USER, tenant_id: TENANT };

type AwardRow = {
  student_id: string;
  award_code: string;
  status: string;
  consent: string;
  intent_id?: string;
};

function setup(
  opts: {
    awards?: AwardRow[];
    policy?: {
      schema_version: number;
      disclosed_recognition_fields: string[];
    } | null;
    replay?: AwardRow | null;
    requestTenant?: string;
    studentExists?: boolean;
  } = {},
) {
  const awards = opts.awards ?? [];
  const tx = {
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.studentExists === false ? null : { id: STUDENT },
        ),
    },
    transcript_award_decisions: {
      // A real insert returns the bigint autoincrement recorded_seq.
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'a1', recorded_seq: 1n, ...data }),
        ),
    },
    transcript_disclosure_policies: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'p1', ...data }),
        ),
    },
  };
  const prisma = {
    students: tx.students,
    transcript_requests: {
      findFirst: jest
        .fn()
        .mockImplementation(({ where }) =>
          Promise.resolve(
            where.tenant_id === (opts.requestTenant ?? TENANT)
              ? { id: REQUEST, student_id: STUDENT }
              : null,
          ),
        ),
    },
    transcript_award_decisions: {
      findFirst: jest
        .fn()
        .mockImplementation(() => Promise.resolve(opts.replay ?? null)),
      findMany: jest.fn().mockResolvedValue(awards),
      create: tx.transcript_award_decisions.create,
    },
    transcript_disclosure_policies: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.policy ? { issuer_id: ISSUER, ...opts.policy } : null,
        ),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new TranscriptRecognitionService(
    prisma as never,
    audit as never,
  );
  const reads = new TranscriptRecognitionReadService(
    prisma as never,
    audit as never,
  );
  const controller = new TranscriptRecognitionController(service, reads);
  return { service, reads, controller, tx, prisma, audit };
}

const awardDto = (overrides: Partial<RecordAwardDecisionDto> = {}) =>
  ({
    intent_id: INTENT,
    student_id: STUDENT,
    award_code: 'HONOURS',
    status: 'approved',
    consent: 'granted',
    ...overrides,
  }) as RecordAwardDecisionDto;

const policyDto = (fields: string[]) =>
  ({
    intent_id: INTENT,
    issuer_id: ISSUER,
    disclosed_recognition_fields: fields,
  }) as ApproveDisclosurePolicyDto;

describe('FR-025 / US-90.13 recognition fields need award, consent and disclosure policy', () => {
  it('US-90.13 BP-BLUEPRINT-0591-AC-001 omits recognition fields from the transcript unless award and issuer disclosure both permit', async () => {
    const { controller } = setup({
      awards: [
        {
          student_id: STUDENT,
          award_code: 'HONOURS',
          status: 'approved',
          consent: 'granted',
        },
        {
          student_id: STUDENT,
          award_code: 'DEAN',
          status: 'pending',
          consent: 'granted',
        },
      ],
      policy: {
        schema_version: 1,
        disclosed_recognition_fields: ['HONOURS', 'DEAN'],
      },
    });
    const result = await controller.recognitionFields(
      REQUEST,
      { issuer_id: ISSUER } as never,
      { user: CALLER } as never,
    );
    expect(result.published).toEqual(['HONOURS']);
    expect(result.withheld).toEqual([
      { award_code: 'DEAN', reason: 'no_approved_award' },
    ]);
  });

  it('FR-025 withholds an approved award when the learner has not granted consent', async () => {
    const { reads } = setup({
      awards: [
        {
          student_id: STUDENT,
          award_code: 'HONOURS',
          status: 'approved',
          consent: 'not_recorded',
        },
      ],
      policy: { schema_version: 1, disclosed_recognition_fields: ['HONOURS'] },
    });
    const result = await reads.recognitionFieldsForRequest(
      REQUEST,
      TENANT,
      ISSUER,
      USER,
    );
    expect(result.published).toEqual([]);
    expect(result.withheld).toEqual([
      { award_code: 'HONOURS', reason: 'consent_not_granted' },
    ]);
  });

  it('FR-025 publishes nothing for an issuer with no disclosure policy (no default)', async () => {
    const { reads } = setup({
      awards: [
        {
          student_id: STUDENT,
          award_code: 'HONOURS',
          status: 'approved',
          consent: 'granted',
        },
      ],
      policy: null,
    });
    const result = await reads.recognitionFieldsForRequest(
      REQUEST,
      TENANT,
      ISSUER,
      USER,
    );
    expect(result.published).toEqual([]);
    expect(result.withheld).toEqual([
      { award_code: 'HONOURS', reason: 'policy_not_configured' },
    ]);
    expect(result.schema_version).toBeNull();
  });

  it('FR-025 refuses a field the issuer policy does not name', async () => {
    const { reads } = setup({
      awards: [
        {
          student_id: STUDENT,
          award_code: 'HONOURS',
          status: 'approved',
          consent: 'granted',
        },
      ],
      policy: { schema_version: 2, disclosed_recognition_fields: ['DEAN'] },
    });
    const result = await reads.recognitionFieldsForRequest(
      REQUEST,
      TENANT,
      ISSUER,
      USER,
    );
    expect(result.published).toEqual([]);
    expect(result.withheld).toEqual([
      { award_code: 'HONOURS', reason: 'disclosure_not_authorized' },
    ]);
    expect(result.schema_version).toBe(2);
  });

  it('FR-025 records an award decision in the same transaction as its audit row', async () => {
    const { controller, tx, audit } = setup();
    const row = await controller.recordAwardDecision(awardDto(), {
      user: CALLER,
    } as never);
    expect(row).toMatchObject({ award_code: 'HONOURS', status: 'approved' });
    // The response must survive JSON serialisation (bigint recorded_seq).
    expect(JSON.parse(JSON.stringify(row)).recorded_seq).toBe('1');
    expect(tx.transcript_award_decisions.create).toHaveBeenCalledTimes(1);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        action: 'CREATE',
        resourceType: 'TranscriptAwardDecision',
      }),
      { tx: expect.anything() },
    );
  });

  it('FR-025 refuses an award decision for a student outside the tenant and writes nothing', async () => {
    const { service, tx, audit } = setup({ studentExists: false });
    await expect(
      service.recordAwardDecision(TENANT, USER, awardDto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.transcript_award_decisions.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-025 replays a repeated intent_id without a second row and refuses a changed payload', async () => {
    const same = setup({
      replay: {
        student_id: STUDENT,
        award_code: 'HONOURS',
        status: 'approved',
        consent: 'granted',
      },
    });
    await same.service.recordAwardDecision(TENANT, USER, awardDto());
    expect(same.tx.transcript_award_decisions.create).not.toHaveBeenCalled();

    const changed = setup({
      replay: {
        student_id: STUDENT,
        award_code: 'HONOURS',
        status: 'approved',
        consent: 'granted',
      },
    });
    await expect(
      changed.service.recordAwardDecision(
        TENANT,
        USER,
        awardDto({ intent_id: INTENT_2, consent: 'withdrawn' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-025 a request outside the tenant cannot read recognition fields', async () => {
    const { reads } = setup({ requestTenant: OTHER_TENANT });
    await expect(
      reads.recognitionFieldsForRequest(REQUEST, TENANT, ISSUER, USER),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('FR-025 approves a disclosure policy as the next append-only version with audit', async () => {
    const { controller, tx, audit } = setup();
    const row = await controller.approveDisclosurePolicy(
      policyDto(['HONOURS']),
      { user: CALLER } as never,
    );
    expect(row).toMatchObject({ schema_version: 1, issuer_id: ISSUER });
    expect(
      tx.transcript_disclosure_policies.create.mock.calls[0][0].data
        .disclosed_recognition_fields,
    ).toEqual(['HONOURS']);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'TranscriptDisclosurePolicy' }),
      { tx: expect.anything() },
    );
  });

  it('FR-025 an empty disclosure list publishes nothing even with an approved award', async () => {
    const { reads } = setup({
      awards: [
        {
          student_id: STUDENT,
          award_code: 'HONOURS',
          status: 'approved',
          consent: 'granted',
        },
      ],
      policy: { schema_version: 1, disclosed_recognition_fields: [] },
    });
    const result = await reads.recognitionFieldsForRequest(
      REQUEST,
      TENANT,
      ISSUER,
      USER,
    );
    expect(result.published).toEqual([]);
    expect(result.withheld).toEqual([
      { award_code: 'HONOURS', reason: 'disclosure_not_authorized' },
    ]);
  });
});
