/** Older service specs now explicitly model governed origins, not imported legacy rows.
 * Scope/end/revoke behaviour is exercised by university-governance-readers.spec.ts.
 */
/** The programme's rows were published. university-research-policy-readers
 * .spec.ts exercises drafts, withdrawals and other schools.
 */
export function publishedResearchPolicies() {
  return {
    research_policy_events: {
      findFirst: jest.fn(({ where }: { where: { id?: string } }) =>
        Promise.resolve<Record<string, unknown> | null>({
          id: where.id ?? 'publication-1',
          transition: 'publish',
          valid_to: null,
          payload: { classification: 'capstone' },
        }),
      ),
    },
  };
}

export function governedResearchFixture() {
  return {
    ...publishedResearchPolicies(),
    research_governance_decisions: {
      findFirst: jest.fn(
        ({ where }: { where: { action: string; resource_id: string } }) => {
          if (!where.resource_id)
            throw new Error('Governed fixture requires an exact resource');
          return Promise.resolve(
            where.action === 'appoint' || where.action === 'issue'
              ? { id: 'governed-origin-1' }
              : null,
          );
        },
      ),
    },
  };
}
