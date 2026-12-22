import { DutyRulesService } from './duty-rules.service';
import { createPlatformDutyRuleRepository } from './duty-rules-platform.repository';
import { createSchoolDutyRuleRepository } from './duty-rules-school.repository';
import { type DutyRuleRepository } from './duty-rules.types';
import {
  PLATFORM_SCOPE,
  SCHOOL,
  SCHOOL_SCOPE,
  TENANT,
} from './duty-rules.spec-helper';

const ID = '40000000-0000-4000-8000-000000000001';
const ROW = { id: ID, version_no: 3 };

function client(rows: unknown[]) {
  const seen: { text: string; values: unknown[] }[] = [];
  const $queryRaw = jest.fn(
    (parts: TemplateStringsArray, ...values: unknown[]) => {
      seen.push({ text: parts.join('?'), values });
      return Promise.resolve(rows);
    },
  );
  return { $queryRaw, seen };
}

const DRAFT = {
  base_version: 0,
  pairs: [{ operation_a: 'a', operation_b: 'b' }],
  reason: 'r',
  drafted_by: ID,
  intent_id: ID,
  request_digest: 'd',
};
const APPROVAL = {
  draft_id: ID,
  drafted_by: ID,
  approved_by: ID,
  intent_id: ID,
  request_digest: 'd',
};
const PUBLICATION = {
  draft_id: ID,
  drafted_by: ID,
  approved_by: ID,
  version_no: 1,
  published_by: ID,
  effective_from: null,
  intent_id: ID,
  request_digest: 'd',
};

/** Every method that returns one row or nothing. */
const single = (repo: DutyRuleRepository) => [
  () => repo.findDraft(ID),
  () => repo.findDraftByIntent(ID),
  () => repo.findApproval(ID),
  () => repo.findApprovalByIntent(ID),
  () => repo.findPublication(ID),
  () => repo.findPublicationByIntent(ID),
  () => repo.insertDraft(DRAFT),
  () => repo.insertApproval(APPROVAL),
  () => repo.insertPublication(PUBLICATION),
];

describe('J168 duty-rule repositories', () => {
  it.each(['platform', 'school'])(
    'J168 AC2 %s: one row or null, and inserts never update',
    async (scope) => {
      const build = (db: ReturnType<typeof client>) =>
        scope === 'platform'
          ? createPlatformDutyRuleRepository(db as never)
          : createSchoolDutyRuleRepository(db as never, TENANT, SCHOOL);
      const full = client([ROW]);
      for (const call of single(build(full))) {
        await expect(call()).resolves.toEqual(ROW);
      }
      await expect(build(full).latestVersionNo()).resolves.toBe(3);
      await expect(build(full).listDrafts({ take: 5 })).resolves.toEqual([ROW]);
      await build(full).listDrafts({ take: 5, cursor: ID });
      const empty = client([]);
      for (const call of single(build(empty))) {
        await expect(call()).resolves.toBeNull();
      }
      for (const { text } of full.seen) {
        expect(text).not.toMatch(/\b(UPDATE|DELETE|TRUNCATE)\b/);
        expect(text).toContain(`access_duty_${scope}_rule_`);
      }
    },
  );

  it('J168 AC4 every school statement binds its tenant and its school', async () => {
    const db = client([ROW]);
    const repo = createSchoolDutyRuleRepository(db as never, TENANT, SCHOOL);
    for (const call of single(repo)) await call();
    await repo.latestVersionNo();
    await repo.listDrafts({ take: 5 });
    await expect(repo.scopeExists()).resolves.toBe(true);
    expect(db.seen).toHaveLength(12);
    for (const { values } of db.seen) {
      expect(values).toEqual(expect.arrayContaining([TENANT, SCHOOL]));
    }
    await expect(
      createSchoolDutyRuleRepository(
        client([]) as never,
        TENANT,
        SCHOOL,
      ).scopeExists(),
    ).resolves.toBe(false);
  });

  it('J168 AC4 the service builds the repository of the scope it was given', async () => {
    const db = client([]);
    const service = new DutyRulesService(db as never, {} as never);
    await service.repository(PLATFORM_SCOPE).findDraft(ID);
    await service.repository(SCHOOL_SCOPE).findDraft(ID);
    await expect(
      service.repository(PLATFORM_SCOPE).scopeExists(),
    ).resolves.toBe(true);
    expect(db.seen.map((q) => q.values)).toEqual([[ID], [TENANT, SCHOOL, ID]]);
  });
});
