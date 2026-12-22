/** Older service specs now explicitly model governed origins, not imported legacy rows.
 * Scope/end/revoke behaviour is exercised by university-governance-readers.spec.ts.
 */
export function governedResearchFixture() {
  return {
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
