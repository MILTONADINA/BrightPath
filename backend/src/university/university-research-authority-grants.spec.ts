import { loadResearchAuthorityGrants } from './university-research-authority.helper';

/** FR-001: every decided authority source yields its own grant, never another kind. */
describe('loadResearchAuthorityGrants', () => {
  const project = {
    id: 'proj-1',
    tenantId: 't1',
    organizationId: 'org-a',
  } as never;
  const at = new Date('2026-03-01T00:00:00Z');
  const db = {
    research_proposal_versions: {
      findMany: jest.fn().mockResolvedValue([{ version: 2, recorded_at: at }]),
    },
    research_ethics_approvals: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    supervisor_assignments: { findMany: jest.fn().mockResolvedValue([]) },
    examiner_appointments: {
      findMany: jest.fn().mockResolvedValue([{ created_at: at }]),
    },
    research_results: {
      findMany: jest.fn().mockResolvedValue([{ created_at: at }]),
    },
  };

  it('maps a consumed award result to an active award grant scoped to the project', async () => {
    const grants = await loadResearchAuthorityGrants(db as never, project);
    expect(grants.map((g) => g.kind)).toEqual([
      'proposal',
      'examination',
      'award',
    ]);
    expect(grants[2]).toMatchObject({
      kind: 'award',
      projectId: 'proj-1',
      state: 'active',
      validFrom: at.getTime(),
      validTo: null,
      proposalVersion: null,
    });
    expect(db.research_results.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        organization_id: 'org-a',
        project_id: 'proj-1',
        award_projection: 'consumed_and_prerequisites_complete',
      },
      select: { created_at: true },
      take: 100,
    });
  });
});
