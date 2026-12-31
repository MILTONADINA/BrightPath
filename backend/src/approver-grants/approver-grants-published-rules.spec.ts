import { Logger } from '@nestjs/common';
import { PendingMigrationException } from '../common/pending-schema.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { approverOperation } from './approver-families';
import { ApproverGrantsService } from './approver-grants.service';
import {
  actor,
  FAMILY,
  input,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from './approver-grants.spec-helper';

/** feature-30 FR-024 with feature-82 FR-017: a PUBLISHED platform or school
 * duty rule refuses a nomination. The grant store's real read is used; only the
 * database's answer to it is supplied here.
 */
const HELD = 'BP-FIN-CORRECTION-001:APPROVE';
const PAIR = { operation_a: HELD, operation_b: approverOperation(FAMILY) };
type Query = TemplateStringsArray | { text: string; values: unknown[] };

/** The nominee already holds one duty of the pair; `answer` is what the two
 * published-rule reads return. The clock read is left as it was.
 */
function holder(answer: (sql: string, values: unknown[]) => unknown[]) {
  const w = world();
  w.seed({
    role: 'finance_approver',
    principal_id: PERSON,
    operations: [HELD],
  });
  const clock = w.db.$queryRaw;
  const ruleReads = jest.fn(answer);
  Object.assign(w.db, {
    $queryRaw: jest.fn((query: Query, ...values: unknown[]) =>
      'text' in query
        ? clock(query)
        : Promise.resolve(ruleReads(query.join('?'), values)),
    ),
  });
  return { ...w, ruleReads };
}

const platformRule = (sql: string) =>
  sql.includes('access_duty_platform_rule_publications')
    ? [{ pairs: [PAIR] }]
    : [];

/** A school version answers only for the tenant and school it was bound to. */
const schoolRule =
  (school: string) =>
  (sql: string, values: unknown[]): unknown[] =>
    sql.includes('access_duty_school_rule_publications') &&
    values[0] === TENANT &&
    values[1] === school
      ? [{ pairs: [PAIR] }]
      : [];

function written(w: ReturnType<typeof holder>) {
  return [
    w.db.access_grants.rows.length,
    w.db.access_grant_events.rows.length,
    w.db.audit_logs.rows.length,
  ];
}

const nominate = (w: ReturnType<typeof holder>) =>
  new ApproverGrantsService(w.prisma).issue(actor(), input());

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

describe('published duty rules and nominations (FR-024, FR-017)', () => {
  it.each([
    ['platform', platformRule],
    ['school', schoolRule(SCHOOL)],
  ])(
    'refuses a nomination under a published %s rule, writing nothing',
    async (_name, rules) => {
      const w = holder(rules);
      const before = written(w);
      await expect(nominate(w)).rejects.toMatchObject({
        code: ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
      });
      expect(written(w)).toEqual(before);
    },
  );

  it("reads this school's rules only: a sibling school's rule does not refuse", async () => {
    const w = holder(schoolRule(SIBLING));
    await expect(nominate(w)).resolves.toMatchObject({ principal_id: PERSON });
    expect(w.ruleReads).toHaveBeenCalledWith(
      expect.stringContaining('access_duty_school_rule_publications'),
      [TENANT, SCHOOL],
    );
  });

  it('refuses when the published rules cannot be read, writing nothing', async () => {
    const w = holder(() => {
      throw new Error('relation does not exist');
    });
    const before = written(w);
    await expect(nominate(w)).rejects.toBeInstanceOf(PendingMigrationException);
    expect(written(w)).toEqual(before);
  });
});
