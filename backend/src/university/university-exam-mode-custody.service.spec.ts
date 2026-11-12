import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityExamModeCustodyService } from './university-exam-mode-custody.service';
import { RecordModeCustodyProfileDto } from './dto/university-exam-mode-custody.dto';
import { CUSTODY_REF_FIELDS } from './university-exam-mode-custody.helper';
import { universityTestContext } from './university-test-context.spec-helper';

const INTENT = '55555555-5555-4555-8555-555555555555';
const REFS = {
  custody_ref: 'policy-custody-v1',
  identity_ref: 'policy-identity-v1',
  accessible_participation_ref: 'policy-access-v1',
  timing_ref: 'policy-timing-v1',
  submission_receipt_ref: 'policy-receipt-v1',
  interruption_recovery_ref: 'policy-recovery-v1',
};

function profileBody(overrides: Record<string, unknown> = {}) {
  return plainToInstance(RecordModeCustodyProfileDto, {
    exam_mode: 'practical',
    expected_version: 0,
    intent_id: INTENT,
    ...REFS,
    ...overrides,
  });
}

describe('FR-016 mode-specific custody profiles', () => {
  let service: UniversityExamModeCustodyService;
  let prisma: any;
  let tx: any;
  const context = universityTestContext('tenant-1', 'user-1');

  beforeEach(async () => {
    tx = {
      university_exam_mode_custody_profiles: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: unknown }) =>
            Promise.resolve({ id: 'profile-1', ...(data as object) }),
          ),
      },
      security_audit_log: { create: jest.fn().mockResolvedValue({}) },
    };
    prisma = {
      university_exam_mode_custody_profiles: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityExamModeCustodyService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(UniversityExamModeCustodyService);
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-016 records version 1 for one mode with all six references, bound to tenant and principal, audited in the same transaction', async () => {
    const created = await service.recordProfile(context, profileBody());

    expect(
      tx.university_exam_mode_custody_profiles.create,
    ).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 'tenant-1',
        exam_mode: 'practical',
        profile_version: 1,
        recorded_by: 'user-1',
        intent_id: INTENT,
        ...REFS,
      }),
    });
    expect(tx.security_audit_log.create).toHaveBeenCalledTimes(1);
    expect(created).toMatchObject({
      profile_version: 1,
      exam_mode: 'practical',
    });
  });

  it('FR-016 a stale expected_version is refused with STATE.CONFLICT and nothing is recorded', async () => {
    tx.university_exam_mode_custody_profiles.findFirst.mockResolvedValueOnce({
      profile_version: 2,
    });

    await expect(
      service.recordProfile(context, profileBody({ expected_version: 1 })),
    ).rejects.toMatchObject({
      code: 'STATE.CONFLICT',
    });
    expect(
      tx.university_exam_mode_custody_profiles.create,
    ).not.toHaveBeenCalled();
    expect(tx.security_audit_log.create).not.toHaveBeenCalled();
  });

  it('FR-016 the next version follows the latest for the same mode only; another mode is not consulted', async () => {
    tx.university_exam_mode_custody_profiles.findFirst.mockResolvedValueOnce({
      profile_version: 2,
    });

    await service.recordProfile(context, profileBody({ expected_version: 2 }));

    expect(
      tx.university_exam_mode_custody_profiles.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          exam_mode: 'practical',
        }),
      }),
    );
    expect(
      tx.university_exam_mode_custody_profiles.create,
    ).toHaveBeenCalledWith({
      data: expect.objectContaining({ profile_version: 3 }),
    });
  });

  it('FR-016 replaying the same intent with the same content returns the stored profile without a new write', async () => {
    const stored = { id: 'profile-1', exam_mode: 'practical', ...REFS };
    prisma.university_exam_mode_custody_profiles.findFirst.mockResolvedValueOnce(
      stored,
    );

    const result = await service.recordProfile(context, profileBody());

    expect(result).toBe(stored);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-016 an intent reused with different custody references is refused as a conflict', async () => {
    prisma.university_exam_mode_custody_profiles.findFirst.mockResolvedValueOnce(
      {
        id: 'profile-1',
        exam_mode: 'practical',
        ...REFS,
        timing_ref: 'policy-timing-v0',
      },
    );

    await expect(
      service.recordProfile(context, profileBody()),
    ).rejects.toMatchObject({
      code: 'STATE.CONFLICT',
    });
  });

  it('FR-016 digital and take-home each take their own profile; the hyphenated spelling is not a mode', async () => {
    const digital = await validate(profileBody({ exam_mode: 'digital' }));
    const takeHome = await validate(profileBody({ exam_mode: 'take_home' }));
    const hyphenated = await validate(profileBody({ exam_mode: 'take-home' }));

    expect(digital).toEqual([]);
    expect(takeHome).toEqual([]);
    expect(hyphenated.length).toBeGreaterThan(0);
  });

  it('FR-016 a digital profile is recorded only under the digital mode, never as paper custody', async () => {
    await service.recordProfile(
      context,
      profileBody({ exam_mode: 'digital', expected_version: 0 }),
    );

    expect(
      tx.university_exam_mode_custody_profiles.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ exam_mode: 'digital' }),
      }),
    );
    expect(
      tx.university_exam_mode_custody_profiles.create,
    ).toHaveBeenCalledWith({
      data: expect.objectContaining({
        exam_mode: 'digital',
        profile_version: 1,
      }),
    });
  });

  it('FR-016 a stored profile carries exactly the six CUSTODY_REF_FIELDS and no other reference', async () => {
    await service.recordProfile(context, profileBody());

    const data = tx.university_exam_mode_custody_profiles.create.mock
      .calls[0][0].data as Record<string, unknown>;
    const refKeys = Object.keys(data).filter((key) => key.endsWith('_ref'));
    expect(refKeys.sort()).toEqual([...CUSTODY_REF_FIELDS].sort());
    expect(CUSTODY_REF_FIELDS.map((field) => data[field])).toEqual(
      CUSTODY_REF_FIELDS.map((field) => REFS[field]),
    );
  });

  it('FR-016 a profile missing any of the six references is refused by validation', async () => {
    const missingRecovery = await validate(
      profileBody({ interruption_recovery_ref: '' }),
    );
    const missingReceipt = await validate(
      plainToInstance(RecordModeCustodyProfileDto, {
        exam_mode: 'oral',
        expected_version: 0,
        intent_id: INTENT,
        custody_ref: 'c',
        identity_ref: 'i',
        accessible_participation_ref: 'a',
        timing_ref: 't',
        interruption_recovery_ref: 'r',
      }),
    );

    expect(missingRecovery.length).toBeGreaterThan(0);
    expect(missingReceipt.length).toBeGreaterThan(0);
  });

  it('FR-016 a school-scoped caller cannot record a mode custody profile', async () => {
    const schoolScoped = universityTestContext(
      'tenant-1',
      'user-1',
      'dean',
      'org-1',
    );

    await expect(
      service.recordProfile(schoolScoped, profileBody()),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
