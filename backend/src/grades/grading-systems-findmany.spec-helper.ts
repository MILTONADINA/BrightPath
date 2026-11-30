/**
 * Test double for `grading_systems.findMany`, the school-scoped scale read
 * (CTO-GRADE-SCALE-SCOPE-001). It answers from the spec's existing `findFirst`
 * stub: the one row that stub returns, as a one-row array (or []), so a spec
 * that stubs `findFirst` keeps its meaning. A spec that needs two or more
 * eligible systems must stub `findMany` with the real rows instead.
 */
type FirstReader = { findFirst: (args: unknown) => unknown };

export function withGradingSystemsFindMany<T extends FirstReader>(delegate: T) {
  return {
    ...delegate,
    findMany: async (args: unknown): Promise<unknown[]> => {
      const row = await delegate.findFirst(args);
      return row ? [row] : [];
    },
  };
}
