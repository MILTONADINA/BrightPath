import { DomainException } from '../common/errors/domain.exception';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { LmsUnlockingOverrideService } from './lms-unlocking-override.service';
import { lmsRequestDigest } from './lms-discussion-unlocking.helper';
import { holdsCapability } from './lms-discussion.spec-helper';

const actor = {
  tenantId: 't1',
  actorId: 'u1',
  organizationIds: ['o1'],
} as never;
const base = {
  organization_id: 'o1',
  module_id: 'm1',
  kind: 'prerequisite',
  corrected_version: 3,
  reason: 'fix',
  intent_id: 'in-1',
};

function setup() {
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn().mockResolvedValue([{ now: new Date() }]),
    lms_unlock_overrides: { findFirst: jest.fn(), create: jest.fn() },
    lms_prerequisite_graph_versions: { findFirst: jest.fn() },
    lms_completion_evidence: { findFirst: jest.fn() },
    courses: { findFirst: jest.fn().mockResolvedValue({ id: 'c1' }) },
    course_units: { count: jest.fn().mockResolvedValue(1) },
  };
  const svc = new LmsUnlockingOverrideService(
    asPrisma({
      $transaction: (fn: (t: typeof tx) => unknown) => fn(tx),
    }),
    holdsCapability,
  );
  return { svc, tx };
}

describe('LmsUnlockingOverrideService.override', () => {
  it('404s for a school outside the actor scope', async () => {
    const { svc } = setup();
    await expect(
      svc.override(actor, 'c1', { ...base, organization_id: 'o9' } as never),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it("refuses a learner's own id spelled in capitals (feature-30 FR-034)", async () => {
    const { svc, tx } = setup();
    await expect(
      svc.override(actor, 'c1', {
        ...base,
        kind: 'completion',
        learner_id: 'U1',
      } as never),
    ).rejects.toMatchObject({
      code: expect.stringContaining('SEPARATION_OF_DUTIES'),
    });
    expect(tx.lms_unlock_overrides.create).not.toHaveBeenCalled();
  });

  it('replays an identical prior intent', async () => {
    const { svc, tx } = setup();
    const digest = lmsRequestDigest('override', { courseId: 'c1', ...base });
    tx.lms_unlock_overrides.findFirst.mockResolvedValue({
      id: 'ov1',
      supersedes_id: 'ov0',
      request_digest: digest,
    });
    await expect(svc.override(actor, 'c1', base as never)).resolves.toEqual({
      override_id: 'ov1',
      supersedes_id: 'ov0',
    });
    expect(tx.lms_unlock_overrides.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 't1', intent_id: 'in-1' },
    });
    expect(tx.lms_unlock_overrides.create).not.toHaveBeenCalled();
  });

  it('refuses a reused intent with a different request', async () => {
    const { svc, tx } = setup();
    tx.lms_unlock_overrides.findFirst.mockResolvedValue({
      id: 'ov1',
      request_digest: 'other',
    });
    await expect(
      svc.override(actor, 'c1', base as never),
    ).rejects.toMatchObject({ code: expect.stringContaining('INTENT') });
  });

  it('refuses a prerequisite override naming a learner or a missing graph version', async () => {
    const { svc, tx } = setup();
    tx.lms_unlock_overrides.findFirst.mockResolvedValue(null);
    await expect(
      svc.override(actor, 'c1', { ...base, learner_id: 'l1' } as never),
    ).rejects.toMatchObject({ code: expect.stringContaining('INVALID') });
    tx.lms_prerequisite_graph_versions.findFirst.mockResolvedValue(null);
    await expect(
      svc.override(actor, 'c1', base as never),
    ).rejects.toMatchObject({ code: expect.stringContaining('INVALID') });
    expect(tx.lms_unlock_overrides.create).not.toHaveBeenCalled();
  });

  it('appends a prerequisite override superseding the previous record, scoped to tenant, school and course', async () => {
    const { svc, tx } = setup();
    tx.lms_unlock_overrides.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'prev' });
    tx.lms_prerequisite_graph_versions.findFirst.mockResolvedValue({ id: 'g' });
    tx.lms_unlock_overrides.create.mockResolvedValue({
      id: 'new',
      supersedes_id: 'prev',
    });
    await expect(svc.override(actor, 'c1', base as never)).resolves.toEqual({
      override_id: 'new',
      supersedes_id: 'prev',
    });
    expect(tx.lms_prerequisite_graph_versions.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        organization_id: 'o1',
        course_id: 'c1',
        version: 3,
      },
      select: { id: true },
    });
    expect(tx.lms_unlock_overrides.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      course_id: 'c1',
      learner_id: null,
      supersedes_id: 'prev',
      actor_id: 'u1',
    });
  });

  it('requires a learner and matching completion evidence for a completion override', async () => {
    const { svc, tx } = setup();
    tx.lms_unlock_overrides.findFirst.mockResolvedValue(null);
    const dto = { ...base, kind: 'completion' };
    await expect(svc.override(actor, 'c1', dto as never)).rejects.toMatchObject(
      { code: expect.stringContaining('INVALID') },
    );
    tx.lms_completion_evidence.findFirst.mockResolvedValue(null);
    await expect(
      svc.override(actor, 'c1', { ...dto, learner_id: 'l1' } as never),
    ).rejects.toMatchObject({ code: expect.stringContaining('INVALID') });
    tx.lms_completion_evidence.findFirst.mockResolvedValue({ id: 'e' });
    tx.lms_unlock_overrides.create.mockResolvedValue({
      id: 'new',
      supersedes_id: null,
    });
    await expect(
      svc.override(actor, 'c1', { ...dto, learner_id: 'l1' } as never),
    ).resolves.toEqual({ override_id: 'new', supersedes_id: null });
    expect(
      tx.lms_completion_evidence.findFirst.mock.calls.at(-1)![0].where,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      course_id: 'c1',
      module_id: 'm1',
      learner_id: 'l1',
      evidence_version: 3,
    });
  });
});
