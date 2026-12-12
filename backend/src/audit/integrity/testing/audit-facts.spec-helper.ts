/**
 * The transaction surface appendAuditFact needs, for unit fakes: the
 * per-tenant advisory lock, an empty chain head and a recorded append.
 * Spread it into a fake tx after any `$executeRaw` the spec asserts on, or
 * leave that spec's own `$executeRaw` to answer the lock call.
 */
export function auditFactsFake() {
  return {
    $executeRaw: jest.fn().mockResolvedValue(0),
    audit_facts: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
  };
}

/** The same fake without `$executeRaw`, for a tx that already defines one. */
export function auditFactsTableFake() {
  return { audit_facts: auditFactsFake().audit_facts };
}
