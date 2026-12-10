import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  admitAuthorizedErasureCase,
  assertGdprErasureAuthority,
} from './gdpr-erasure-authority.helper';
import { assertErasureSubjectInTenant } from './gdpr-erasure-subject.guard';
import {
  admitErasureCase,
  recordedErasureCounts,
} from './gdpr-erasure-case-outcome.helper';
import { assertGdprSubjectOrganizationAuthority } from './gdpr-subject-organization.guard';

jest.mock('./gdpr-erasure-subject.guard', () => ({
  assertErasureSubjectInTenant: jest.fn(),
}));
jest.mock('./gdpr-erasure-case-outcome.helper', () => ({
  admitErasureCase: jest.fn(),
  recordedErasureCounts: jest.fn(),
}));
jest.mock('./gdpr-subject-organization.guard', () => ({
  assertGdprSubjectOrganizationAuthority: jest.fn(),
}));

const inTenant = jest.mocked(assertErasureSubjectInTenant);
const inSchool = jest.mocked(assertGdprSubjectOrganizationAuthority);
const admit = jest.mocked(admitErasureCase);
const recorded = jest.mocked(recordedErasureCounts);

const PRISMA = { marker: 'tx' };
const TENANT = 'tenant-a';
const SUBJECT = 'subject-1';
const CASE = 'case-1';
const ACTOR = { userId: 'dpo-1', organizationIds: ['school-a'] };
const COUNTS = { profiles: 1 };
const OUTCOME = { replay: true, counts: COUNTS };

const run = (actor?: unknown) =>
  admitAuthorizedErasureCase(
    PRISMA as never,
    SUBJECT,
    TENANT,
    CASE,
    actor as never,
  );

beforeEach(() => {
  jest.resetAllMocks();
  inTenant.mockResolvedValue(undefined as never);
  inSchool.mockResolvedValue(undefined as never);
});

describe('assertGdprErasureAuthority', () => {
  it('checks tenant membership and then the actor school authority', async () => {
    await assertGdprErasureAuthority(
      PRISMA as never,
      SUBJECT,
      TENANT,
      ACTOR as never,
    );

    expect(inTenant).toHaveBeenCalledWith(PRISMA, SUBJECT, TENANT);
    expect(inSchool).toHaveBeenCalledWith(PRISMA, SUBJECT, TENANT, ACTOR);
  });

  it('does not consult school authority for a system erasure without an actor', async () => {
    await assertGdprErasureAuthority(PRISMA as never, SUBJECT, TENANT);

    expect(inTenant).toHaveBeenCalledTimes(1);
    expect(inSchool).not.toHaveBeenCalled();
  });

  it('never reaches school authority when the subject is not in the tenant', async () => {
    const absent = new NotFoundException('User not found in this tenant');
    inTenant.mockRejectedValue(absent);

    await expect(
      assertGdprErasureAuthority(
        PRISMA as never,
        SUBJECT,
        TENANT,
        ACTOR as never,
      ),
    ).rejects.toBe(absent);
    expect(inSchool).not.toHaveBeenCalled();
  });
});

describe('admitAuthorizedErasureCase (a completed case keeps its receipt; nothing else)', () => {
  it('admits through the live guards when the subject is still a member', async () => {
    admit.mockResolvedValue(OUTCOME as never);

    await expect(run(ACTOR)).resolves.toBe(OUTCOME);

    expect(admit).toHaveBeenCalledTimes(1);
    expect(admit).toHaveBeenCalledWith(PRISMA, TENANT, SUBJECT, CASE, ACTOR);
    expect(recorded).not.toHaveBeenCalled();
  });

  it('a live scope refusal is final: no recorded outcome is consulted', async () => {
    const outside = new ForbiddenException('outside your school');
    inSchool.mockRejectedValue(outside);

    await expect(run(ACTOR)).rejects.toBe(outside);

    expect(recorded).not.toHaveBeenCalled();
    expect(admit).not.toHaveBeenCalled();
  });

  it('an absent subject with no recorded outcome stays absent and admits nothing', async () => {
    const absent = new NotFoundException('User not found in this tenant');
    inTenant.mockRejectedValue(absent);
    recorded.mockResolvedValue(null);

    await expect(run(ACTOR)).rejects.toBe(absent);

    expect(recorded).toHaveBeenCalledWith(PRISMA, TENANT, CASE, SUBJECT);
    expect(admit).not.toHaveBeenCalled();
  });

  it('an erased subject with a recorded outcome replays it through the case guard', async () => {
    inTenant.mockRejectedValue(new NotFoundException('gone'));
    recorded.mockResolvedValue(COUNTS as never);
    admit.mockResolvedValue(OUTCOME as never);

    await expect(run(ACTOR)).resolves.toBe(OUTCOME);

    expect(admit).toHaveBeenCalledTimes(1);
    expect(admit).toHaveBeenCalledWith(PRISMA, TENANT, SUBJECT, CASE, ACTOR);
  });

  it('a wrong-school or unapproved replay gets the same absent answer as the live guard (no existence oracle)', async () => {
    const absent = new NotFoundException('User not found in this tenant');
    inTenant.mockRejectedValue(absent);
    recorded.mockResolvedValue(COUNTS as never);
    admit.mockRejectedValue(new ForbiddenException('case outside your school'));

    await expect(run(ACTOR)).rejects.toBe(absent);
  });

  it('a replay whose case yields no outcome stays absent', async () => {
    const absent = new NotFoundException('User not found in this tenant');
    inTenant.mockRejectedValue(absent);
    recorded.mockResolvedValue(COUNTS as never);
    admit.mockResolvedValue(null as never);

    await expect(run(ACTOR)).rejects.toBe(absent);
  });

  it('does not disguise an infrastructure fault during replay as a refusal', async () => {
    inTenant.mockRejectedValue(new NotFoundException('gone'));
    recorded.mockResolvedValue(COUNTS as never);
    const fault = new Error('connection reset');
    admit.mockRejectedValue(fault);

    await expect(run(ACTOR)).rejects.toBe(fault);
  });
});
