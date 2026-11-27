import { BadRequestException, NotFoundException } from '@nestjs/common';
import { resolveAudienceVersion } from './lms-attempt-audience.helper';
import { loadLearner, loadLearnerContext } from './lms-attempt-context.helper';

jest.mock('./lms-attempt-audience.helper', () => ({
  resolveAudienceVersion: jest.fn(),
}));

const audience = resolveAudienceVersion as jest.Mock;

function prisma() {
  return {
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }) },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 's1', organization_id: 'org-1' }),
    },
    lms_assignments: { findFirst: jest.fn() },
    lms_assignment_policy_versions: { findFirst: jest.fn() },
  };
}

const published = {
  id: 'a1',
  anchor_kind: 'class',
  lifecycle_state: 'published',
  policy_version: 2,
};

describe('learner attempt context', () => {
  beforeEach(() => audience.mockReset());

  it('refuses a caller with no tenant or no student', async () => {
    const db = prisma();
    db.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(loadLearner(db as never, 'u1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    db.students.findFirst.mockResolvedValueOnce(null);
    await expect(loadLearner(db as never, 'u1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    const loaded = await loadLearner(db as never, 'u1');
    expect(loaded).toEqual({
      tenantId: 't1',
      student: { id: 's1', organization_id: 'org-1' },
    });
    expect(db.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { profile_id: 'u1', tenant_id: 't1', deleted_at: null },
      }),
    );
  });

  it('hides missing, unpublished, unscoped, and policyless assignments', async () => {
    const db = prisma();
    db.lms_assignments.findFirst.mockResolvedValueOnce(null);
    await expect(
      loadLearnerContext(db as never, 'u1', 'a1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    db.lms_assignments.findFirst.mockResolvedValueOnce({
      ...published,
      lifecycle_state: 'draft',
    });
    await expect(
      loadLearnerContext(db as never, 'u1', 'a1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    db.lms_assignments.findFirst.mockResolvedValue(published);
    audience.mockResolvedValueOnce(null);
    await expect(
      loadLearnerContext(db as never, 'u1', 'a1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    audience.mockResolvedValueOnce('aud-1');
    db.lms_assignment_policy_versions.findFirst.mockResolvedValueOnce(null);
    await expect(
      loadLearnerContext(db as never, 'u1', 'a1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    audience.mockResolvedValueOnce('aud-1');
    db.lms_assignment_policy_versions.findFirst.mockResolvedValueOnce({
      version: 2,
    });
    const ctx = await loadLearnerContext(db as never, 'u1', 'a1');
    expect(ctx.audienceVersion).toBe('aud-1');
    expect(ctx.policy).toEqual({ version: 2 });
    expect(db.lms_assignment_policy_versions.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 't1', assignment_id: 'a1', version: 2 },
    });
  });
});
