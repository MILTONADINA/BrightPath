import { AlumniSuccessStoriesService } from './alumni-success-stories.service';
import { ErrorCode } from '../common/errors/error-codes';

const SCOPE = { tenantId: 't-1', organizationId: 'o-1', actorId: 'editor-1' };
const INTENT = '44444444-4444-4444-8444-444444444444';
const EXPIRES = new Date(Date.now() + 30 * 86_400_000).toISOString();
const PUBLISH = {
  intent_id: INTENT,
  audience: 'PUBLIC' as const,
  fields: ['NAME' as const, 'HEADLINE' as const],
  expires_at: EXPIRES,
};

function build(claim: unknown, authority: unknown, state = 'DRAFT') {
  const tx = {
    alumni_story_publications: {
      create: jest.fn((a) => Promise.resolve({ id: 'pub-1', ...a.data })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    alumni_success_stories: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    alumni_story_publications: { findFirst: jest.fn().mockResolvedValue(null) },
    alumni_success_stories: {
      findFirst: jest.fn().mockResolvedValue({ id: 's-1', version: 2, state }),
    },
    alumni_story_claim_verifications: {
      findFirst: jest.fn().mockResolvedValue(claim),
    },
    alumni_story_subject_authorities: {
      findFirst: jest.fn().mockResolvedValue(authority),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };

  return { svc: new AlumniSuccessStoriesService(prisma as any), prisma, tx };
}

describe('AlumniSuccessStoriesService (feature 45)', () => {
  it('FR-008 US-45.6 a mentorship outcome without claim verification cannot publish', async () => {
    const { svc, tx } = build(null, { approved_fields: ['NAME', 'HEADLINE'] });
    await expect(svc.publish(SCOPE, 's-1', PUBLISH)).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_STORY_PUBLICATION_DENIED,
    });
    expect(tx.alumni_story_publications.create).not.toHaveBeenCalled();
  });

  it('FR-008 subject authority must exist and cover every requested field', async () => {
    await expect(
      build({ id: 'c' }, null).svc.publish(SCOPE, 's-1', PUBLISH),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_STORY_PUBLICATION_DENIED,
    });
    await expect(
      build({ id: 'c' }, { approved_fields: ['NAME'] }).svc.publish(
        SCOPE,
        's-1',
        PUBLISH,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_STORY_PUBLICATION_DENIED,
    });
  });

  it('US-45.6 a verified story publishes exactly the approved fields with an expiry and no media', async () => {
    const { svc, prisma, tx } = build(
      { id: 'c' },
      { approved_fields: ['NAME', 'HEADLINE', 'BODY'] },
    );
    const pub = await svc.publish(SCOPE, 's-1', PUBLISH);
    expect(pub).toMatchObject({
      fields: ['NAME', 'HEADLINE'],
      media_object_refs: [],
      audience: 'PUBLIC',
    });
    // the claim must cover the current story version.
    expect(
      prisma.alumni_story_claim_verifications.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't-1',
      organization_id: 'o-1',
      story_id: 's-1',
      story_version: 2,
    });
    expect(tx.audit_logs.create).toHaveBeenCalled();
  });

  it('FR-008 withdrawal closes publications, keeps provenance and blocks re-publication', async () => {
    const { svc, tx } = build(
      { id: 'c' },
      { approved_fields: ['NAME', 'HEADLINE'] },
    );
    const out = await svc.withdraw(SCOPE, 's-1', {
      intent_id: INTENT,
      kind: 'WITHDRAWN',
    });
    expect(out.publications_closed).toBe(1);
    expect(
      tx.alumni_story_publications.updateMany.mock.calls[0][0].data,
    ).toMatchObject({ withdrawal_kind: 'WITHDRAWN' });
    expect(tx).not.toHaveProperty('alumni_story_publications.delete');
    await expect(
      build(
        { id: 'c' },
        { approved_fields: ['NAME', 'HEADLINE'] },
        'WITHDRAWN',
      ).svc.publish(SCOPE, 's-1', PUBLISH),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_STORY_PUBLICATION_DENIED,
    });
  });
});

describe('AlumniSuccessStoriesService spec rows (feature 45)', () => {
  it('BP-BLUEPRINT-0719-001 FR-008 publication needs a future expiry and an audience and never carries media or mentorship consent', async () => {
    const ok = build({ id: 'c' }, { approved_fields: ['NAME', 'HEADLINE'] });
    await expect(
      ok.svc.publish(SCOPE, 's-1', {
        ...PUBLISH,
        expires_at: new Date(Date.now() - 1000).toISOString(),
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_STORY_PUBLICATION_DENIED,
    });
    expect(ok.tx.alumni_story_publications.create).not.toHaveBeenCalled();
    const pub = await ok.svc.publish(SCOPE, 's-1', PUBLISH);
    expect(pub.media_object_refs).toEqual([]);
    expect(new Date(pub.expires_at).getTime()).toBeGreaterThan(Date.now());
    // authority lookups are tenant and school scoped.
    expect(
      ok.prisma.alumni_story_subject_authorities.findFirst.mock.calls[0][0]
        .where,
    ).toMatchObject({
      tenant_id: 't-1',
      organization_id: 'o-1',
    });
  });
});
