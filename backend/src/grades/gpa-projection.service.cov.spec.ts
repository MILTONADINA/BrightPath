import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { appendGpaProjectionVersion } from './gpa-projection-write.helper';
import {
  assertGpaSourceUnchanged,
  freezeGpaGeneration,
} from './gpa-projection-source-mismatch.helper';
import { gradeStaffSchoolWhere } from './grades-read-authorization.helper';
import { GpaProjectionService } from './gpa-projection.service';

jest.mock('./grades-read-authorization.helper', () => ({
  gradeStaffSchoolWhere: jest.fn(),
}));
jest.mock('./gpa-projection-write.helper', () => ({
  appendGpaProjectionVersion: jest.fn(),
}));
jest.mock('./gpa-projection-source-mismatch.helper', () => ({
  assertGpaSourceUnchanged: jest.fn(),
  freezeGpaGeneration: jest.fn(),
}));

const TENANT = 'tenant-test-1';
const USER = 'user-test-1';
const STUDENT = 'stu-1';
const dto = { intent_id: 'idem-test-1' } as never;
const uniqueError = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });

function build(opts: { priors?: unknown[]; rule?: jest.Mock } = {}) {
  const priors = [...(opts.priors ?? [])];
  const prisma = {
    student_program_enrollments: {
      findFirst: jest.fn().mockResolvedValue({ id: 'enr-1' }),
    },
    gpa_projections: {
      findFirst: jest.fn(
        async ({ where }: { where: { intent_id?: string } }) =>
          where.intent_id
            ? priors.length
              ? priors.shift()
              : null
            : { id: 'proj-last' },
      ),
    },
  };
  const rules = {
    getCurrentRule: opts.rule ?? jest.fn().mockResolvedValue({ id: 'rule-1' }),
  };
  const service = new GpaProjectionService(
    prisma as never,
    {} as never,
    rules as never,
  );
  return { prisma, rules, service };
}

beforeEach(() => {
  (gradeStaffSchoolWhere as jest.Mock)
    .mockReset()
    .mockResolvedValue({ students: { organization_id: 'org-1' } });
  (freezeGpaGeneration as jest.Mock)
    .mockReset()
    .mockResolvedValue({ generation: { gen: 1 } });
  (assertGpaSourceUnchanged as jest.Mock)
    .mockReset()
    .mockResolvedValue(undefined);
  (appendGpaProjectionVersion as jest.Mock)
    .mockReset()
    .mockResolvedValue({ id: 'proj-new', student_id: STUDENT });
});

describe('GpaProjectionService.publish error handling', () => {
  it('rethrows a rule lookup failure that is not a refusal, writing nothing', async () => {
    const failure = new Error('rule store down');
    const h = build({ rule: jest.fn().mockRejectedValue(failure) });
    await expect(h.service.publish(TENANT, USER, STUDENT, dto)).rejects.toBe(
      failure,
    );
    expect(freezeGpaGeneration).not.toHaveBeenCalled();
    expect(appendGpaProjectionVersion).not.toHaveBeenCalled();
  });

  it('turns a rule refusal into a 422 naming the retained projection', async () => {
    const h = build({
      rule: jest
        .fn()
        .mockRejectedValue(
          new UnprocessableEntityException({ code: 'GPA.RULE.MISSING' }),
        ),
    });
    await expect(
      h.service.publish(TENANT, USER, STUDENT, dto),
    ).rejects.toMatchObject({
      response: {
        code: 'GPA.RULE.MISSING',
        retained_projection_id: 'proj-last',
      },
    });
    expect(appendGpaProjectionVersion).not.toHaveBeenCalled();
  });

  it('rethrows an append failure that is not a unique violation', async () => {
    const failure = new Error('db down');
    (appendGpaProjectionVersion as jest.Mock).mockRejectedValue(failure);
    const h = build();
    await expect(h.service.publish(TENANT, USER, STUDENT, dto)).rejects.toBe(
      failure,
    );
  });

  it('answers the winner when a concurrent publication of the same intent committed first', async () => {
    (appendGpaProjectionVersion as jest.Mock).mockRejectedValue(uniqueError());
    const winner = { id: 'proj-won', student_id: STUDENT };
    const h = build({ priors: [null, winner] });
    expect(await h.service.publish(TENANT, USER, STUDENT, dto)).toBe(winner);
  });

  it('refuses the raced winner when it belongs to a different student', async () => {
    (appendGpaProjectionVersion as jest.Mock).mockRejectedValue(uniqueError());
    const h = build({
      priors: [null, { id: 'proj-won', student_id: 'stu-other' }],
    });
    await expect(h.service.publish(TENANT, USER, STUDENT, dto)).rejects.toThrow(
      'This intent_id was already used for a different student',
    );
  });

  it('answers a conflict when a unique violation has no committed twin to replay', async () => {
    (appendGpaProjectionVersion as jest.Mock).mockRejectedValue(uniqueError());
    const h = build({ priors: [null, null] });
    await expect(
      h.service.publish(TENANT, USER, STUDENT, dto),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses an intent already used for a different student before any computation', async () => {
    const h = build({ priors: [{ id: 'proj-x', student_id: 'stu-other' }] });
    await expect(
      h.service.publish(TENANT, USER, STUDENT, dto),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.rules.getCurrentRule).not.toHaveBeenCalled();
  });
});
