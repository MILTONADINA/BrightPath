import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

// J168 (feature 82 FR-015..FR-017): the real service, repository and grant-store
// read over the committed migration chain.
interface Result {
  migrations: number;
  failures: unknown[];
  before: string[];
  published: Record<string, string[]>;
  futureNotYet: string[];
  superseded: string[];
  versions: number[];
  backdatedClamped: boolean;
  mutations: Record<string, string[]>;
  security: {
    relname: string;
    relrowsecurity: boolean;
    readable: boolean;
    writable: boolean;
  }[];
  direct: Record<string, string>;
  foreignScope: string;
  locks: number;
  listed: [number, unknown[]];
}

describe('J168 duty-rule versions against the migration schema', () => {
  let result: Result;
  beforeAll(() => {
    result = JSON.parse(
      execFileSync(
        process.execPath,
        [join(__dirname, 'duty-rules.pglite-runner.cjs')],
        { cwd: join(__dirname, '../../..'), encoding: 'utf8' },
      ),
    ) as Result;
  }, 180_000);

  it('J168 AC3 applies nothing before a version and the version in force after it', () => {
    expect(result.migrations).toBeGreaterThan(100);
    expect(result.failures).toEqual([]);
    expect(result.before).toEqual([]);
    expect(result.published.school).toEqual(['p.a|p.b', 's.a|s.b']);
    expect(result.futureNotYet).toEqual(['p.a|p.b', 's.a|s.b']);
    expect(result.superseded).toEqual(['p.a|p.b']);
    expect(result.versions).toEqual([1, 1, 3]);
    expect(result.backdatedClamped).toBe(true);
  });

  it('J168 r2 AC1 the held-grant read holds one advisory lock on real Postgres', () => {
    expect(result.locks).toBe(1);
  });

  it('J168 AC4 never reads a school rule outside its tenant and school', () => {
    expect(result.published.sibling).toEqual(['p.a|p.b']);
    expect(result.published.foreign).toEqual(['p.a|p.b']);
    expect(result.published.tenantWide).toEqual(['p.a|p.b']);
    expect(result.published.wrongTenant).toEqual(['p.a|p.b']);
    expect(result.foreignScope).toBe('ACCESS.AUTHORITY.DENIED');
    expect(result.listed).toEqual([2 + 1, []]);
  });

  it('J168 AC2 the database refuses update, delete and truncate of every version fact', () => {
    expect(Object.keys(result.mutations)).toHaveLength(6);
    for (const outcomes of Object.values(result.mutations)) {
      expect(outcomes).toEqual(Array(3).fill('domain_persistence.append_only'));
    }
  });

  it('J168 AC2 the database itself refuses self-approval, unapproved publication and crossed scope', () => {
    expect(result.direct).toEqual({
      selfApproval: 'access_duty_school_rule_approvals_not_drafter',
      withoutApproval: 'access_duty_school_rule_publications_approval_fkey',
      crossSchool: 'access_duty_school_rule_approvals_draft_fkey',
      schoolOfOtherTenant: 'access_duty_school_rule_drafts_school_fkey',
      approverPublishes: 'access_duty_platform_rule_publications_not_approver',
    });
  });

  it('J168 AC2 keeps every new table closed to direct client roles', () => {
    expect(result.security).toHaveLength(6);
    for (const table of result.security) {
      expect(table).toMatchObject({
        relrowsecurity: true,
        readable: false,
        writable: false,
      });
    }
  });
});
