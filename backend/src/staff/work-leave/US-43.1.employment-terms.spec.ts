import { acknowledgeNotice, changeTerms } from './work-leave-terms.helper';
import {
  actor,
  fakeDeps,
  ORG,
  STAFF_ID,
  SUBJECT_USER,
  TENANT,
  uuid,
} from './work-leave-fixture.spec-helper';

describe('US-43.1 employment changes are effective-dated versions with notice', () => {
  it('a concurrent edit on the same base loses on the version key and is reported stale', async () => {
    const f = fakeDeps();
    f.prisma.employment_relationships.findFirst.mockResolvedValue({
      id: uuid(2),
      starts_on: new Date('2026-01-01'),
      ends_on: null,
    });
    f.prisma.employment_term_versions.findFirst.mockResolvedValue(null);
    const { Prisma } = jest.requireActual('@prisma/client');
    f.prisma.$transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    await expect(
      changeTerms(f.deps, actor, STAFF_ID, {
        intent_id: uuid(1),
        employment_id: uuid(2),
        expected_version: 0,
        effective_from: '2026-02-01',
        location_ref: 'SITE-2',
        reason: 'Move',
        notice_requirement: 'ACCEPTANCE',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
  });

  it('the employee binds acceptance to the exact version', async () => {
    const f = fakeDeps();
    const self = { ...actor, actorUserId: SUBJECT_USER };
    f.prisma.employment_term_versions.findFirst.mockResolvedValue({
      id: uuid(4),
      notice_requirement: 'ACCEPTANCE',
    });
    await acknowledgeNotice(f.deps, self, STAFF_ID, 4, {
      intent_id: uuid(3),
      kind: 'ACCEPTED',
    });
    expect(
      f.prisma.employment_term_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF_ID,
      version: 4,
    });
    expect(
      f.prisma.employment_term_notices.create.mock.calls[0][0].data,
    ).toMatchObject({ term_version_id: uuid(4), kind: 'ACCEPTED' });
  });

  it('refuses a notice kind that does not match the version requirement', async () => {
    const f = fakeDeps();
    f.prisma.employment_term_versions.findFirst.mockResolvedValue({
      id: uuid(4),
      notice_requirement: 'ACCEPTANCE',
    });
    await expect(
      acknowledgeNotice(
        f.deps,
        { ...actor, actorUserId: SUBJECT_USER },
        STAFF_ID,
        4,
        { intent_id: uuid(3), kind: 'ACKNOWLEDGED' },
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.INVALID' });
  });
});
