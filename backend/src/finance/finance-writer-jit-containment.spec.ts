import { lockFinanceTenantWriter } from './finance-exact-relation-guard.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';

// Finance writer transactions run the exact-relation guard statements, which
// carry ~350 correlated subplans. Their planner cost estimate exceeds
// jit_above_cost, so PostgreSQL JIT-compiled ~10,000 functions (4-5 s) for
// statements that execute in milliseconds, and the enclosing 10 s interactive
// transaction expired. lockFinanceTenantWriter is the first statement of every
// such transaction, so it scopes JIT off (is_local = true) for that
// transaction without adding a round trip.
describe('finance writer JIT containment', () => {
  it('turns JIT off for the transaction inside the tenant writer lock statement', async () => {
    const statements: string[] = [];
    const tx = {
      $queryRaw: jest.fn(async (query: { sql: string }) => {
        statements.push(query.sql);
        return [{ locked: true }];
      }),
    };

    await lockFinanceTenantWriter(tx, TENANT);

    expect(statements).toHaveLength(1);
    expect(statements[0]).toContain('pg_advisory_xact_lock');
    expect(statements[0]).toMatch(/set_config\('jit', 'off', true\)/);
  });
});
