import { AlumniSuccessStoriesService } from './alumni-success-stories.service';
import { ErrorCode } from '../common/errors/error-codes';

const scope = { tenantId: 't-1', organizationId: 'o-1', actorId: 'editor-1' };
const leaf = { tenant_id: 't-1', organization_id: 'o-1' };

function build() {
  const tx = {
    alumni_success_stories: {
      create: jest.fn().mockResolvedValue({ id: 's-1' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    alumni_story_claim_verifications: {
      create: jest.fn().mockResolvedValue({ id: 'cv-1' }),
    },
    alumni_story_subject_authorities: {
      create: jest.fn().mockResolvedValue({ id: 'sa-1' }),
    },
    alumni_story_publications: {
      updateMany: jest.fn().mockResolvedValue({ count: 3 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    alumni: { findFirst: jest.fn().mockResolvedValue({ id: 'al-1' }) },
    alumni_success_stories: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 's-1', version: 4, state: 'DRAFT' }),
    },
    alumni_story_claim_verifications: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    alumni_story_subject_authorities: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    alumni_story_publications: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { svc: new AlumniSuccessStoriesService(prisma as never), prisma, tx };
}

describe('AlumniSuccessStoriesService lifecycle', () => {
  describe('draft', () => {
    const dto = {
      subject_alumni_id: 'al-1',
      headline: 'H',
      body: 'B',
      intent_id: 'i1',
    } as never;

    it('denies a subject outside the tenant leaf', async () => {
      const { svc, prisma, tx } = build();
      prisma.alumni.findFirst.mockResolvedValue(null);
      await expect(svc.draft(scope, dto)).rejects.toMatchObject({
        code: ErrorCode.ALUMNI_STORY_NOT_FOUND,
      });
      expect(prisma.alumni.findFirst.mock.calls[0][0].where).toEqual({
        tenant_id: 't-1',
        students: { is: leaf },
        id: 'al-1',
      });
      expect(tx.alumni_success_stories.create).not.toHaveBeenCalled();
    });

    it('creates a scoped draft and audits it', async () => {
      const { svc, tx, prisma } = build();
      prisma.alumni_success_stories.findFirst.mockResolvedValue(null);
      await expect(svc.draft(scope, dto)).resolves.toEqual({ id: 's-1' });
      expect(tx.alumni_success_stories.create).toHaveBeenCalledWith({
        data: {
          ...leaf,
          subject_alumni_id: 'al-1',
          headline: 'H',
          body: 'B',
          created_by: 'editor-1',
          intent_id: 'i1',
        },
      });
      expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
        'story.drafted',
      );
    });

    it('replays an existing intent', async () => {
      const { svc, prisma, tx } = build();
      prisma.alumni_success_stories.findFirst.mockResolvedValue({ id: 'old' });
      await expect(svc.draft(scope, dto)).resolves.toEqual({ id: 'old' });
      expect(tx.alumni_success_stories.create).not.toHaveBeenCalled();
    });
  });

  describe('verifyClaim', () => {
    it('records the verification against the current story version', async () => {
      const { svc, tx } = build();
      await expect(
        svc.verifyClaim(scope, 's-1', {
          evidence_ref: 'ev',
          intent_id: 'i2',
        } as never),
      ).resolves.toEqual({ id: 'cv-1' });
      expect(tx.alumni_story_claim_verifications.create).toHaveBeenCalledWith({
        data: {
          ...leaf,
          story_id: 's-1',
          verifier_id: 'editor-1',
          evidence_ref: 'ev',
          story_version: 4,
          intent_id: 'i2',
        },
      });
    });

    it('denies an unknown story and replays an existing intent', async () => {
      const { svc, prisma } = build();
      prisma.alumni_story_claim_verifications.findFirst.mockResolvedValue({
        id: 'old',
      });
      await expect(
        svc.verifyClaim(scope, 's-1', { intent_id: 'i2' } as never),
      ).resolves.toEqual({ id: 'old' });
      prisma.alumni_success_stories.findFirst.mockResolvedValue(null);
      await expect(
        svc.verifyClaim(scope, 'x', { intent_id: 'i2' } as never),
      ).rejects.toMatchObject({ code: ErrorCode.ALUMNI_STORY_NOT_FOUND });
      expect(prisma.alumni_success_stories.findFirst).toHaveBeenLastCalledWith({
        where: { ...leaf, id: 'x' },
      });
    });
  });

  describe('recordSubjectAuthority', () => {
    it('records basis, receipt and approved fields', async () => {
      const { svc, tx } = build();
      const dto = {
        basis: 'CONSENT',
        receipt_ref: 'r',
        approved_fields: ['NAME'],
        intent_id: 'i3',
      };
      await expect(
        svc.recordSubjectAuthority(scope, 's-1', dto as never),
      ).resolves.toEqual({ id: 'sa-1' });
      expect(tx.alumni_story_subject_authorities.create).toHaveBeenCalledWith({
        data: {
          ...leaf,
          story_id: 's-1',
          basis: 'CONSENT',
          receipt_ref: 'r',
          approved_fields: ['NAME'],
          recorded_by: 'editor-1',
          intent_id: 'i3',
        },
      });
      expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
        'story.subject_authority.recorded',
      );
    });

    it('replays an existing intent', async () => {
      const { svc, prisma, tx } = build();
      prisma.alumni_story_subject_authorities.findFirst.mockResolvedValue({
        id: 'old',
      });
      await expect(
        svc.recordSubjectAuthority(scope, 's-1', { intent_id: 'i3' } as never),
      ).resolves.toEqual({ id: 'old' });
      expect(tx.alumni_story_subject_authorities.create).not.toHaveBeenCalled();
    });
  });

  it('publish replays a prior publication intent without re-evaluating', async () => {
    const { svc, prisma } = build();
    prisma.alumni_story_publications.findFirst.mockResolvedValue({
      id: 'pub-old',
    });
    await expect(
      svc.publish(scope, 's-1', { intent_id: 'i4' } as never),
    ).resolves.toEqual({ id: 'pub-old' });
    expect(prisma.alumni_success_stories.findFirst).not.toHaveBeenCalled();
  });

  it('withdraw (CORRECTED) returns the story to DRAFT at a new version', async () => {
    const { svc, tx } = build();
    await expect(
      svc.withdraw(scope, 's-1', { kind: 'CORRECTED' } as never),
    ).resolves.toEqual({
      id: 's-1',
      kind: 'CORRECTED',
      publications_closed: 3,
    });
    expect(
      tx.alumni_success_stories.updateMany.mock.calls[0][0].data,
    ).toMatchObject({ state: 'DRAFT', version: { increment: 1 } });
    expect(
      tx.alumni_story_publications.updateMany.mock.calls[0][0].where,
    ).toEqual({ ...leaf, story_id: 's-1', withdrawn_at: null });
  });

  it('withdraw denies an unknown story', async () => {
    const { svc, prisma, tx } = build();
    prisma.alumni_success_stories.findFirst.mockResolvedValue(null);
    await expect(
      svc.withdraw(scope, 's-x', { kind: 'WITHDRAWN' } as never),
    ).rejects.toMatchObject({ code: ErrorCode.ALUMNI_STORY_NOT_FOUND });
    expect(tx.alumni_story_publications.updateMany).not.toHaveBeenCalled();
  });
});
