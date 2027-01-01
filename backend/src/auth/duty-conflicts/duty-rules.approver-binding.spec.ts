import { randomUUID } from 'node:crypto';
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { approverOperation } from '../../approver-grants/approver-families';
import {
  ADMIN,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { DutyConflictsModule } from './duty-conflicts.module';
import { PlatformDutyRulesController } from './duty-rules-platform.controller';
import { SchoolDutyRulesController } from './duty-rules-school.controller';
import { DutyRulesService } from './duty-rules.service';
import { MemoryDutyRuleRepository, ruleActor } from './duty-rules.spec-helper';
import {
  DUTY_RULE_APPROVER_FAMILY,
  DUTY_RULE_AUTHORITY,
  type DutyRuleAuthority,
} from './duty-rule-authority.port';

/**
 * The module as it will be registered, with its real providers and the real
 * approver-grants adapter over an in-memory client. The school named PERSON
 * and ADMIN for the duty-rule family; OTHER is named for nothing.
 */
async function registered(tenantId = TENANT) {
  const data = world();
  const query = data.db.$queryRaw;
  Object.assign(data.db, {
    $queryRaw: (sql: Parameters<typeof query>[0]) =>
      sql?.text?.includes('auth_mfa_elevations')
        ? [{ factor_id: 'factor', elevated_at: new Date(), principal_epoch: 1 }]
        : query(sql),
    session_reauth_proofs: {
      findFirst: () => ({ authenticated_at: new Date() }),
    },
  });
  for (const principal_id of [PERSON, ADMIN]) {
    data.nominated({
      principal_id,
      operations: [approverOperation(DUTY_RULE_APPROVER_FAMILY)],
    });
  }
  const moduleRef = await Test.createTestingModule({
    imports: [DutyConflictsModule],
  })
    .overrideProvider(PrismaService)
    .useValue(data.prisma)
    .compile();
  const contextId = ContextIdFactory.create();
  moduleRef.registerRequestByContextId(
    { user: { tenant_id: tenantId } },
    contextId,
  );
  const resolve = <T>(token: symbol | (new (...args: never[]) => T)) =>
    moduleRef.resolve<T>(token, contextId, { strict: false });
  return { moduleRef, resolve, data };
}

type World = ReturnType<typeof world>;

/**
 * A withdrawal that commits while the writer waits for the school lock: the
 * nominations of `person` are gone once the lock number `lock` is granted. A
 * check that does not run on the writing transaction takes no lock and never
 * sees it.
 */
function withdrawnAtLock(data: World, person: string, lock = 1) {
  let taken = 0;
  data.db.$executeRaw.mockImplementation(() => {
    taken += 1;
    if (taken === lock) {
      const rows = data.db.access_grants.rows;
      rows.splice(
        0,
        rows.length,
        ...rows.filter((row) => row.principal_id !== person),
      );
    }
    return Promise.resolve(1);
  });
}

const scope = {
  kind: 'SCHOOL' as const,
  tenantId: TENANT,
  organizationId: SCHOOL,
};

/** A draft ADMIN wrote; drafting itself has no bound authority yet. */
async function drafted() {
  const app = await registered();
  const service = await app.resolve<DutyRulesService>(DutyRulesService);
  const repo = new MemoryDutyRuleRepository();
  jest.spyOn(service, 'repository').mockReturnValue(repo);
  const draft = await repo.insertDraft({
    base_version: 0,
    pairs: [{ operation_a: 'a.prepare', operation_b: 'a.approve' }],
    reason: 'Preparer and approver differ',
    drafted_by: ADMIN,
    intent_id: randomUUID(),
    request_digest: 'seed',
  });
  const approve = (person: string) =>
    service.approve(ruleActor(person), scope, draft!.id, {
      intent_id: randomUUID(),
    });
  return { ...app, service, repo, approve };
}

describe('wave d: duty-rule approver binding (FR-015)', () => {
  it('resolves both controllers from the module as registered', async () => {
    const app = await registered();
    await expect(
      app.resolve(SchoolDutyRulesController),
    ).resolves.toBeInstanceOf(SchoolDutyRulesController);
    await expect(
      app.resolve(PlatformDutyRulesController),
    ).resolves.toBeInstanceOf(PlatformDutyRulesController);
    await app.moduleRef.close();
  });

  it('admits the approver the school named', async () => {
    const t = await drafted();
    await expect(t.approve(PERSON)).resolves.toMatchObject({
      approved_by: PERSON,
    });
    await t.moduleRef.close();
  });

  it('refuses the drafter, although the school named them', async () => {
    const t = await drafted();
    await expect(t.approve(ADMIN)).rejects.toMatchObject({
      response: { details: { reason: 'OWN_DRAFT' } },
    });
    expect(t.repo.approvals).toEqual([]);
    await t.moduleRef.close();
  });

  it('refuses a person the school did not name', async () => {
    const t = await drafted();
    await expect(t.approve(OTHER)).rejects.toMatchObject({
      response: { details: { reason: 'NOT_NAMED' } },
    });
    expect(t.repo.approvals).toEqual([]);
    await t.moduleRef.close();
  });

  const NOT_NAMED = { response: { details: { reason: 'NOT_NAMED' } } };

  /** ADMIN drafted, OTHER (also named here) approved; PERSON would publish. */
  async function approvedByOther() {
    const t = await drafted();
    t.data.nominated({
      principal_id: OTHER,
      operations: [approverOperation(DUTY_RULE_APPROVER_FAMILY)],
    });
    await t.approve(OTHER);
    const publish = () =>
      t.service.publish(
        ruleActor(PERSON),
        scope,
        t.repo.approvals[0].draft_id,
        {
          intent_id: randomUUID(),
        },
      );
    return { ...t, publish };
  }

  it('AC3 approve: a nomination withdrawn before the write refuses it', async () => {
    const t = await drafted();
    withdrawnAtLock(t.data, PERSON);
    await expect(t.approve(PERSON)).rejects.toMatchObject(NOT_NAMED);
    expect(t.repo.approvals).toEqual([]);
    await t.moduleRef.close();
  });

  it('AC3 publish: a publisher nomination withdrawn before the write refuses it', async () => {
    const t = await approvedByOther();
    withdrawnAtLock(t.data, PERSON);
    await expect(t.publish()).rejects.toMatchObject(NOT_NAMED);
    expect(t.repo.publications).toEqual([]);
    await t.moduleRef.close();
  });

  it('AC3 publish: an approver nomination withdrawn before the write refuses it', async () => {
    const t = await approvedByOther();
    // The publisher is checked first; the approver's standing second.
    withdrawnAtLock(t.data, OTHER, 2);
    await expect(t.publish()).rejects.toMatchObject({
      response: { details: { reason: 'APPROVER_AUTHORITY_ENDED' } },
    });
    expect(t.repo.publications).toEqual([]);
    await t.moduleRef.close();
  });

  it('AC3 publish: with both nominations standing, the version is published', async () => {
    const t = await approvedByOther();
    await expect(t.publish()).resolves.toMatchObject({ version_no: 1 });
    await t.moduleRef.close();
  });

  it('answers only for its own tenant, school and family, and keeps the other three answers refusing', async () => {
    const own = await registered();
    const authority = await own.resolve<DutyRuleAuthority>(DUTY_RULE_AUTHORITY);
    const named = (school: string, family = DUTY_RULE_APPROVER_FAMILY) =>
      authority.isNamedApprover(school, family, PERSON);
    await expect(named(SCHOOL)).resolves.toBe(true);
    await expect(named(SIBLING)).resolves.toBe(false);
    await expect(named(SCHOOL, 'university.waivers')).resolves.toBe(false);
    await expect(authority.isPlatformOperator(PERSON)).resolves.toBe(false);
    await expect(authority.hasFreshStepUp(ruleActor(PERSON))).resolves.toBe(
      false,
    );
    await expect(authority.mayDraftSchoolRules(SCHOOL, PERSON)).resolves.toBe(
      false,
    );
    await own.moduleRef.close();
    const foreign = await registered(FOREIGN);
    const other = await foreign.resolve<DutyRuleAuthority>(DUTY_RULE_AUTHORITY);
    await expect(
      other.isNamedApprover(SCHOOL, DUTY_RULE_APPROVER_FAMILY, PERSON),
    ).resolves.toBe(false);
    await foreign.moduleRef.close();
  });
});
