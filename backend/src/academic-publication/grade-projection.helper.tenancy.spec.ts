import { advanceGradeProjection } from './grade-projection.helper';

/**
 * INV-TENANCY-001: the CURRENT projection upsert is keyed by the actor's
 * tenant and leaf school, written at the call site so the tenancy probe sees
 * it. A projection key that dropped either scope would let a publication in
 * one school advance another school's (or tenant's) projection for the same
 * assessment/learner ids.
 */
describe('advanceGradeProjection scope (INV-TENANCY-001)', () => {
  it('keys the upsert by the actor tenant and school, never by the version row', async () => {
    const upsert = jest.fn().mockResolvedValue({ projection_version: 4 });
    const tx = { grade_current_projections: { upsert } } as never;
    const actor = {
      actorId: 'actor-1',
      tenantId: 'tenant-a',
      organizationId: 'school-a',
    } as never;
    const version = {
      id: 'version-1',
      tenant_id: 'tenant-b',
      organization_id: 'school-b',
      assessment_id: 'assessment-1',
      learner_id: 'learner-1',
    } as never;

    await expect(
      advanceGradeProjection(tx, actor, version, {
        state: 'PUBLISHED',
        publicationId: 'publication-1',
      }),
    ).resolves.toBe(4);

    const args = upsert.mock.calls[0][0];
    expect(args.where).toEqual({
      grade_current_projection_key: {
        tenant_id: 'tenant-a',
        organization_id: 'school-a',
        assessment_id: 'assessment-1',
        learner_id: 'learner-1',
      },
    });
    expect(args.create).toMatchObject({
      tenant_id: 'tenant-a',
      organization_id: 'school-a',
    });
  });
});
