import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  assertSameProjection,
  assertSameRule,
  commitProjection,
  commitRule,
} from './award-projection-commit.helper';
import { AWARD_AUDIENCE } from './award-projection.helper';

const T = 'tenant-1';
const caller = { userId: 'u1' } as never;
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

function setup() {
  const tx = {
    transcript_award_rules: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    transcript_award_projections: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    transcript_award_rules: { findFirst: jest.fn() },
    transcript_award_projections: { findFirst: jest.fn() },
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return { tx, prisma, audit };
}

const ruleDto = {
  award_code: 'DEAN',
  intent_id: 'i1',
  eligibility: 'gpa>=3',
  exclusions: 'none',
  ties: 'all',
  correction: 'rerun',
  consent: 'required',
  audience: 'student',
  publication: 'manual',
} as never;
const projDto = {
  student_id: 'stu-1',
  award_code: 'DEAN',
  intent_id: 'i2',
} as never;
const input = (dto = projDto) =>
  ({
    tenantId: T,
    caller,
    dto,
    rule: { rule_version_no: 4 },
    decision: { id: 'dec-1' },
    outcome: {
      outcome: 'withheld',
      withheld_reason: 'no_consent',
      published: false,
    },
  }) as never;

describe('commitRule', () => {
  it('appends version 1 when none exists and audits on the same transaction', async () => {
    const { tx, prisma, audit } = setup();
    tx.transcript_award_rules.create.mockResolvedValue({
      id: 'r1',
      rule_version_no: 1,
    });
    await expect(
      commitRule(prisma as never, audit as never, T, caller, ruleDto),
    ).resolves.toMatchObject({ id: 'r1' });
    expect(tx.transcript_award_rules.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: T,
      award_code: 'DEAN',
    });
    expect(
      tx.transcript_award_rules.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: T,
      award_code: 'DEAN',
      rule_version_no: 1,
      intent_id: 'i1',
      approved_by: 'u1',
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'TranscriptAwardRule',
        resourceId: 'r1',
        changes: {
          award_code: 'DEAN',
          rule_version_no: 1,
          audience: 'student',
        },
      }),
      { tx },
    );
  });

  it('increments the latest version', async () => {
    const { tx, prisma, audit } = setup();
    tx.transcript_award_rules.findFirst.mockResolvedValue({
      rule_version_no: 6,
    });
    tx.transcript_award_rules.create.mockResolvedValue({
      id: 'r7',
      rule_version_no: 7,
    });
    await commitRule(prisma as never, audit as never, T, caller, ruleDto);
    expect(
      tx.transcript_award_rules.create.mock.calls[0][0].data.rule_version_no,
    ).toBe(7);
  });

  it('rethrows non-unique failures', async () => {
    const { tx, prisma, audit } = setup();
    tx.transcript_award_rules.create.mockRejectedValue(new Error('boom'));
    await expect(
      commitRule(prisma as never, audit as never, T, caller, ruleDto),
    ).rejects.toThrow('boom');
  });

  it('on a unique race replays the same rule, conflicts for another, or reports the lost version', async () => {
    const { tx, prisma, audit } = setup();
    tx.transcript_award_rules.create.mockRejectedValue(unique());
    prisma.transcript_award_rules.findFirst.mockResolvedValueOnce({
      award_code: 'DEAN',
      eligibility: 'gpa>=3',
      audience: 'student',
    });
    await expect(
      commitRule(prisma as never, audit as never, T, caller, ruleDto),
    ).resolves.toMatchObject({ award_code: 'DEAN' });
    expect(
      prisma.transcript_award_rules.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: T, intent_id: 'i1' });
    prisma.transcript_award_rules.findFirst.mockResolvedValueOnce({
      award_code: 'OTHER',
      eligibility: 'gpa>=3',
      audience: 'student',
    });
    await expect(
      commitRule(prisma as never, audit as never, T, caller, ruleDto),
    ).rejects.toThrow('different award rule');
    prisma.transcript_award_rules.findFirst.mockResolvedValueOnce(null);
    await expect(
      commitRule(prisma as never, audit as never, T, caller, ruleDto),
    ).rejects.toThrow('concurrent award rule activation');
  });
});

describe('commitProjection', () => {
  it('writes the next projection number with the decided outcome and the fixed audience', async () => {
    const { tx, prisma, audit } = setup();
    tx.transcript_award_projections.findFirst.mockResolvedValue({
      projection_no: 2,
    });
    tx.transcript_award_projections.create.mockResolvedValue({ id: 'p3' });
    await expect(
      commitProjection(prisma as never, audit as never, input()),
    ).resolves.toEqual({ id: 'p3' });
    expect(
      tx.transcript_award_projections.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: T, student_id: 'stu-1', award_code: 'DEAN' });
    expect(
      tx.transcript_award_projections.create.mock.calls[0][0].data,
    ).toEqual({
      tenant_id: T,
      student_id: 'stu-1',
      award_code: 'DEAN',
      projection_no: 3,
      intent_id: 'i2',
      rule_version_no: 4,
      decision_id: 'dec-1',
      outcome: 'withheld',
      withheld_reason: 'no_consent',
      audience: AWARD_AUDIENCE,
      published: false,
      created_by: 'u1',
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'TranscriptAwardProjection',
        changes: {
          award_code: 'DEAN',
          rule_version_no: 4,
          outcome: 'withheld',
          withheld_reason: 'no_consent',
        },
      }),
      { tx },
    );
  });

  it('starts at projection 1', async () => {
    const { tx, prisma, audit } = setup();
    tx.transcript_award_projections.create.mockResolvedValue({ id: 'p1' });
    await commitProjection(prisma as never, audit as never, input());
    expect(
      tx.transcript_award_projections.create.mock.calls[0][0].data
        .projection_no,
    ).toBe(1);
  });

  it('on a unique race replays, conflicts on mismatch, or reports the lost version; others rethrow', async () => {
    const { tx, prisma, audit } = setup();
    tx.transcript_award_projections.create.mockRejectedValue(unique());
    prisma.transcript_award_projections.findFirst.mockResolvedValueOnce({
      student_id: 'stu-1',
      award_code: 'DEAN',
    });
    await expect(
      commitProjection(prisma as never, audit as never, input()),
    ).resolves.toMatchObject({ student_id: 'stu-1' });
    prisma.transcript_award_projections.findFirst.mockResolvedValueOnce({
      student_id: 'stu-9',
      award_code: 'DEAN',
    });
    await expect(
      commitProjection(prisma as never, audit as never, input()),
    ).rejects.toBeInstanceOf(ConflictException);
    prisma.transcript_award_projections.findFirst.mockResolvedValueOnce(null);
    await expect(
      commitProjection(prisma as never, audit as never, input()),
    ).rejects.toThrow('concurrent award projection');
    tx.transcript_award_projections.create.mockRejectedValue(new Error('boom'));
    await expect(
      commitProjection(prisma as never, audit as never, input()),
    ).rejects.toThrow('boom');
  });
});

describe('same-intent assertions', () => {
  it('assertSameRule returns the existing row only when award, eligibility and audience match', () => {
    const existing = {
      award_code: 'DEAN',
      eligibility: 'gpa>=3',
      audience: 'student',
    };
    expect(assertSameRule(existing, ruleDto)).toBe(existing);
    expect(() =>
      assertSameRule({ ...existing, eligibility: 'x' }, ruleDto),
    ).toThrow(ConflictException);
    expect(() =>
      assertSameRule({ ...existing, audience: 'x' }, ruleDto),
    ).toThrow(ConflictException);
  });
  it('assertSameProjection matches on student and award', () => {
    const existing = { student_id: 'stu-1', award_code: 'DEAN' };
    expect(assertSameProjection(existing, projDto)).toBe(existing);
    expect(() =>
      assertSameProjection({ ...existing, award_code: 'X' }, projDto),
    ).toThrow(ConflictException);
  });
});
