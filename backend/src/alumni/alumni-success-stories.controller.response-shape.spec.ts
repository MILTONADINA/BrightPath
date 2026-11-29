import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { ALUMNI_COLUMNS } from './alumni-shape-columns.spec-helper';
import { shapeDb } from './alumni-shape.spec-helper';
import { AlumniSuccessStoriesController } from './alumni-success-stories.controller';
import { AlumniSuccessStoriesService } from './alumni-success-stories.service';

/**
 * INV-CONTRACT-023: draft, claim verification, subject authority and
 * publication publish the stored rows; withdrawal publishes its summary.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const MENTOR = '44444444-4444-4444-8444-444444444444';
const SCOPE = { tenantId: TENANT, organizationId: SCHOOL, actorId: MENTOR };
const ALUMNUS = '66666666-6666-4666-8666-666666666666';

const check = (handler: string, value: unknown) =>
  expect(
    routeResponseMismatches(AlumniSuccessStoriesController, handler, value),
  ).toEqual([]);

describe('INV-CONTRACT-023 alumni success story responses match their published DTOs', () => {
  it('draft, verify, subject and publish, each first write and replay', async () => {
    const db = shapeDb(ALUMNI_COLUMNS);
    db.seed('alumni', {
      id: ALUMNUS,
      tenant_id: TENANT,
      students: { tenant_id: TENANT, organization_id: SCHOOL },
    });
    const service = new AlumniSuccessStoriesService(db.prisma);
    const draftBody = {
      intent_id: 'c1111111-1111-4111-8111-111111111111',
      subject_alumni_id: ALUMNUS,
      headline: 'From classroom to bridge builder',
      body: 'A graduate story.',
    };
    const story = await service.draft(SCOPE, draftBody);
    const storyReplay = await service.draft(SCOPE, draftBody);
    const claimBody = {
      intent_id: 'c2222222-2222-4222-8222-222222222222',
      evidence_ref: 'employer-letter-1',
    };
    const claim = await service.verifyClaim(SCOPE, story.id, claimBody);
    const claimReplay = await service.verifyClaim(SCOPE, story.id, claimBody);
    const subjectBody = {
      intent_id: 'c3333333-3333-4333-8333-333333333333',
      basis: 'SUBJECT_CONSENT' as const,
      receipt_ref: 'consent-receipt-1',
      approved_fields: ['NAME' as const, 'HEADLINE' as const],
    };
    const subject = await service.recordSubjectAuthority(
      SCOPE,
      story.id,
      subjectBody,
    );
    const subjectReplay = await service.recordSubjectAuthority(
      SCOPE,
      story.id,
      subjectBody,
    );
    // Judge the draft before publication changes the live in-memory row.
    for (const value of [story, storyReplay]) check('draft', value);
    const publishBody = {
      intent_id: 'c4444444-4444-4444-8444-444444444444',
      audience: 'SCHOOL_COMMUNITY' as const,
      fields: ['NAME' as const],
      expires_at: '2099-01-01T00:00:00Z',
    };
    const published = await service.publish(SCOPE, story.id, publishBody);
    const publishedReplay = await service.publish(SCOPE, story.id, publishBody);
    expect(storyReplay).toEqual(story);
    expect(claimReplay).toEqual(claim);
    expect(subjectReplay).toEqual(subject);
    expect(publishedReplay).toEqual(published);
    for (const value of [claim, claimReplay]) check('verify', value);
    for (const value of [subject, subjectReplay]) check('subject', value);
    for (const value of [published, publishedReplay]) check('publish', value);
    const withdrawn = await service.withdraw(SCOPE, story.id, {
      intent_id: 'c5555555-5555-4555-8555-555555555555',
      kind: 'WITHDRAWN',
    });
    const corrected = await service.withdraw(SCOPE, story.id, {
      intent_id: 'c6666666-6666-4666-8666-666666666666',
      kind: 'CORRECTED',
    });
    expect([
      withdrawn.publications_closed,
      corrected.publications_closed,
    ]).toEqual([1, 0]);
    for (const value of [withdrawn, corrected]) check('withdraw', value);
  });
});
