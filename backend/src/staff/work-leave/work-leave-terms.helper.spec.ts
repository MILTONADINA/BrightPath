import { Prisma } from '@prisma/client';
import {
  acknowledgeNotice,
  changeTerms,
  recordRelationship,
} from './work-leave-terms.helper';
import { requestDigest } from './work-leave-access.helper';
import {
  actor,
  auditedTypes,
  fakeDeps,
  ORG,
  STAFF_ID,
  SUBJECT_USER,
  TENANT,
  uuid,
} from './work-leave-fixture.spec-helper';

const d = (s: string) => new Date(`${s}T00:00:00Z`);

describe('recordRelationship', () => {
  const body = (over: Record<string, unknown> = {}) =>
    ({
      intent_id: uuid(1),
      contract_evidence_kind: 'SIGNED',
      contract_evidence_ref: 'C-1',
      starts_on: '2026-01-01',
      ...over,
    }) as never;

  it('records an open-ended relationship and audits it', async () => {
    const f = fakeDeps();
    const row = await recordRelationship(f.deps, actor, STAFF_ID, body());
    expect(row).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF_ID,
      ends_on: null,
    });
    expect(auditedTypes(f.audit)).toEqual(['employment.relationship.recorded']);
  });

  it('replays the same intent and refuses an inverted range or an overlap', async () => {
    const f = fakeDeps();
    await expect(
      recordRelationship(
        f.deps,
        actor,
        STAFF_ID,
        body({ ends_on: '2025-01-01' }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.EFFECTIVE.OVERLAP' });
    f.prisma.employment_relationships.findMany.mockResolvedValue([
      { starts_on: d('2025-06-01'), ends_on: null },
    ]);
    await expect(
      recordRelationship(
        f.deps,
        actor,
        STAFF_ID,
        body({ ends_on: '2026-12-31' }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.EFFECTIVE.OVERLAP' });
    expect(f.prisma.employment_relationships.create).not.toHaveBeenCalled();
    const prior = {
      id: 'r',
      request_digest: requestDigest({
        staffId: STAFF_ID,
        ...(body() as object),
      }),
    };
    f.prisma.employment_relationships.findFirst.mockResolvedValue(prior);
    await expect(
      recordRelationship(f.deps, actor, STAFF_ID, body()),
    ).resolves.toBe(prior);
  });
});

describe('changeTerms', () => {
  const body = (over: Record<string, unknown> = {}) =>
    ({
      intent_id: uuid(2),
      employment_id: 'emp',
      expected_version: 1,
      effective_from: '2026-06-01',
      schedule_ref: 'S-2',
      reason: 'r',
      notice_requirement: 'ACKNOWLEDGEMENT',
      ...over,
    }) as never;
  function withEmployment() {
    const f = fakeDeps();
    f.prisma.employment_relationships.findFirst.mockResolvedValue({
      id: 'emp',
      starts_on: d('2026-01-01'),
      ends_on: null,
    });
    f.prisma.employment_term_versions.findFirst.mockImplementation(
      async (a: { where: { intent_id?: string; id?: string } }) => {
        if (a.where.intent_id) return null;
        if (a.where.id) return null;
        return { id: 'v1', version: 1, effective_from: d('2026-01-01') };
      },
    );
    return f;
  }

  it('appends version n+1 linked to its prior version', async () => {
    const f = withEmployment();
    await expect(
      changeTerms(f.deps, actor, STAFF_ID, body()),
    ).resolves.toMatchObject({
      version: 2,
      prior_version_id: 'v1',
      effective_from: '2026-06-01',
    });
    expect(auditedTypes(f.audit)).toEqual(['employment.terms.versioned']);
  });

  it('replays the same intent as a projection', async () => {
    const f = withEmployment();
    f.prisma.employment_term_versions.findFirst.mockResolvedValue({
      id: 'v2',
      version: 2,
      effective_from: d('2026-06-01'),
      prior_version_id: 'v1',
      corrects_version_id: null,
      notice_requirement: 'NONE',
      request_digest: requestDigest({
        staffId: STAFF_ID,
        ...(body() as object),
      }),
    });
    await expect(changeTerms(f.deps, actor, STAFF_ID, body())).resolves.toEqual(
      {
        id: 'v2',
        version: 2,
        effective_from: '2026-06-01',
        prior_version_id: 'v1',
        corrects_version_id: null,
        notice_requirement: 'NONE',
      },
    );
  });

  it('refuses a change naming no term and answers 404 for another staff employment', async () => {
    const f = withEmployment();
    await expect(
      changeTerms(f.deps, actor, STAFF_ID, body({ schedule_ref: undefined })),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.INVALID' });
    f.prisma.employment_relationships.findFirst.mockResolvedValue(null);
    await expect(
      changeTerms(f.deps, actor, STAFF_ID, body()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
  });

  it('answers 404 for a correction target outside the employment', async () => {
    const f = withEmployment();
    await expect(
      changeTerms(
        f.deps,
        actor,
        STAFF_ID,
        body({ corrects_version_id: 'foreign' }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    expect(f.prisma.employment_term_versions.create).not.toHaveBeenCalled();
  });

  it('maps a concurrent version-key collision to stale and rethrows other errors', async () => {
    const f = withEmployment();
    f.prisma.employment_term_versions.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    await expect(
      changeTerms(f.deps, actor, STAFF_ID, body()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
    f.prisma.employment_term_versions.create.mockRejectedValueOnce(
      new Error('db down'),
    );
    await expect(changeTerms(f.deps, actor, STAFF_ID, body())).rejects.toThrow(
      'db down',
    );
  });
});

describe('acknowledgeNotice', () => {
  const self = { ...actor, actorUserId: SUBJECT_USER };

  it('the employee acknowledges their own version once; a repeat returns the existing notice', async () => {
    const f = fakeDeps({ granted: false });
    f.prisma.employment_term_versions.findFirst.mockResolvedValue({
      id: 'v2',
      notice_requirement: 'ACKNOWLEDGEMENT',
    });
    const row = await acknowledgeNotice(f.deps, self, STAFF_ID, 2, {
      intent_id: uuid(3),
      kind: 'ACKNOWLEDGED',
    } as never);
    expect(row).toMatchObject({
      term_version_id: 'v2',
      kind: 'ACKNOWLEDGED',
      organization_id: ORG,
    });
    expect(auditedTypes(f.audit)).toEqual(['employment.notice.acknowledged']);
    f.prisma.employment_term_notices.findFirst.mockResolvedValue({ id: 'n1' });
    await expect(
      acknowledgeNotice(f.deps, self, STAFF_ID, 2, {
        intent_id: uuid(4),
        kind: 'ACKNOWLEDGED',
      } as never),
    ).resolves.toEqual({ id: 'n1' });
  });

  it('answers 404 for an unknown version and refuses the wrong notice kind', async () => {
    const f = fakeDeps();
    await expect(
      acknowledgeNotice(f.deps, self, STAFF_ID, 9, {
        intent_id: uuid(3),
        kind: 'ACKNOWLEDGED',
      } as never),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    f.prisma.employment_term_versions.findFirst.mockResolvedValue({
      id: 'v2',
      notice_requirement: 'ACCEPTANCE',
    });
    await expect(
      acknowledgeNotice(f.deps, self, STAFF_ID, 2, {
        intent_id: uuid(3),
        kind: 'ACKNOWLEDGED',
      } as never),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.INVALID' });
  });

  it('another staff member needs the notice grant', async () => {
    const f = fakeDeps({ granted: false });
    f.prisma.staff.findFirst.mockResolvedValueOnce(null);
    await expect(
      acknowledgeNotice(f.deps, actor, STAFF_ID, 2, {
        intent_id: uuid(3),
        kind: 'ACKNOWLEDGED',
      } as never),
    ).rejects.toBeDefined();
    expect(f.prisma.employment_term_versions.findFirst).not.toHaveBeenCalled();
  });
});
