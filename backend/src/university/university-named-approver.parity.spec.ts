import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { asTx } from '../common/testing/prisma-double.spec-helper';
import { UniversityLifecyclesModule } from './university-lifecycles.module';
import { QualificationApproverPort } from './qualifications/qualification-authority.helper';
import { UniversityQualificationsService } from './qualifications/university-qualifications.service';
import { UniversityPolicyLifecycleService } from './registration-policies/policy-lifecycle.service';
import { ResearchGovernanceService } from './panels/research-governance.service';
import {
  ids,
  lifecycleDatabase,
  registrationValues,
} from './university-lifecycles-http.spec-helper';
import {
  universityTestContext,
  universityTestRequest,
} from './university-test-context.spec-helper';

type Database = ReturnType<typeof lifecycleDatabase>;
const family = 'lecturer_qualification';
const subject = '50000000-0000-4000-8000-000000000001';

async function lifecycle(db: Database) {
  const module = await Test.createTestingModule({
    imports: [UniversityLifecyclesModule],
  })
    .overrideProvider(PrismaService)
    .useValue(db.prisma)
    .compile();
  const context = ContextIdFactory.create();
  module.registerRequestByContextId(
    universityTestRequest(ids.tenant, ids.publisher, 'admin', ids.school),
    context,
  );
  return { module, context };
}

/** The nomination is revoked while the writer waits for the school lock. */
function revokeWhileWaiting(db: Database): void {
  db.locked.run = () => {
    db.tables.access_grant_revocations = db.tables.access_grants.map(
      (grant) => ({
        tenant_id: ids.tenant,
        organization_id: ids.school,
        grant_id: grant.id,
        revoked_at: new Date(),
      }),
    );
  };
}

describe('named approver gate parity (feature-30 FR-022, FR-026)', () => {
  const ask = async (db: Database, withTransaction = true) => {
    const { module, context } = await lifecycle(db);
    const port = await module.resolve(QualificationApproverPort, context);
    try {
      return await port.isNamedApprover(
        ids.school,
        family,
        ids.publisher,
        ids.tenant,
        withTransaction ? asTx(db.prisma) : undefined,
      );
    } finally {
      await module.close();
    }
  };
  const refused = { response: { code: 'APPROVER_NOT_NAMED' } };

  it('admits a named member of this school inside a transaction', async () => {
    const db = lifecycleDatabase();
    db.nominate(family);
    await expect(ask(db)).resolves.toBe(true);
  });

  it('refuses a named person who is a member of another school only', async () => {
    const db = lifecycleDatabase();
    db.nominate(family);
    db.tables.user_roles = db.tables.user_roles.map((row) => ({
      ...row,
      organization_id: ids.sibling,
    }));
    await expect(ask(db)).rejects.toMatchObject(refused);
  });

  it('refuses a call without the caller transaction', async () => {
    const db = lifecycleDatabase();
    db.nominate(family);
    await expect(ask(db, false)).rejects.toMatchObject(refused);
  });

  it('sees a revocation committed before the write and writes nothing', async () => {
    const db = lifecycleDatabase();
    db.nominate(`${family}.policy`);
    revokeWhileWaiting(db);
    const { module, context } = await lifecycle(db);
    const service = await module.resolve(
      UniversityQualificationsService,
      context,
    );
    await expect(
      service.publishPolicy(
        universityTestContext(ids.tenant, ids.publisher, 'admin', ids.school),
        ids.school,
        {
          family,
          programme_id: ids.programme,
          intent_id: 'qualification-1',
          version: 1,
          supersedes_id: null,
          codes: ['criterion-one'],
          reason: 'Institution review',
          evidence: [
            { reference: 'minutes', version: '1', recorded_from: 'register' },
          ],
          effective_from: new Date('2099-01-01Z'),
          effective_to: new Date('2099-02-01Z'),
          draft_id: ids.programme,
        },
      ),
    ).rejects.toMatchObject({ status: 403 });
    expect(db.tables.university_qualification_policies ?? []).toEqual([]);
    await module.close();
  });
});

describe('the registration and panel writers apply the same three checks', () => {
  const actor = {
    ...universityTestContext(ids.tenant, ids.publisher, 'admin', ids.school),
    mfaVerified: false,
    impersonated: false,
  };
  async function publication(db: Database) {
    const service = new UniversityPolicyLifecycleService(db.prisma);
    const { fact } = await service.draft(
      { ...actor, userId: ids.author },
      {
        family: 'workload',
        organization_id: ids.school,
        programme_key: '',
        base_id: null,
        intent_id: 'parity-draft',
        reason: 'Institution review',
        evidence: ['minutes-one'],
        effective_from: new Date('2099-01-01Z'),
        effective_to: new Date('2099-02-01Z'),
        values: registrationValues.workload,
      },
    );
    return () =>
      service.publish(actor, {
        family: 'workload',
        organization_id: ids.school,
        programme_key: '',
        base_id: null,
        draft_id: fact.id,
        intent_id: 'parity-publish',
        reason: 'Independent review',
        evidence: ['review'],
      });
  }
  const panel = (db: Database) => () =>
    new ResearchGovernanceService(db.prisma).decide(actor, {
      action: 'issue',
      organizationId: ids.school,
      subjectUserId: subject,
      capability: 'research.ethics.approve',
      intentId: '80000000-0000-4000-8000-000000000009',
      reason: 'Institution recorded its decision',
      evidence: 'Independent review record',
      provenance: 'Institution register, item 1',
      validFrom: new Date('2099-01-02Z'),
      validTo: new Date('2099-02-01Z'),
    });
  const writers = [
    {
      name: 'registration publication',
      family: 'tertiary.policy.workload',
      write: publication,
    },
    {
      name: 'panel decision',
      family: 'university.research_capabilities',
      write: (db: Database) => Promise.resolve(panel(db)),
    },
  ];
  const prepare = (name: string) => {
    const db = lifecycleDatabase();
    db.nominate(name);
    db.tables.user_roles.push({
      id: 'subject-role',
      tenant_id: ids.tenant,
      organization_id: ids.school,
      user_id: subject,
    });
    return db;
  };

  it.each(writers)('$name: admits the named member', async (writer) => {
    const db = prepare(writer.family);
    await expect((await writer.write(db))()).resolves.toBeDefined();
  });

  it.each(writers)(
    '$name: refuses a named person who left the school',
    async (writer) => {
      const db = prepare(writer.family);
      const write = await writer.write(db);
      db.tables.user_roles = db.tables.user_roles.filter(
        (row) => row.user_id !== ids.publisher,
      );
      await expect(write()).rejects.toMatchObject({
        response: { code: 'APPROVER_NOT_NAMED' },
      });
    },
  );

  it.each(writers)(
    '$name: sees a revocation committed while it waited for the lock',
    async (writer) => {
      const db = prepare(writer.family);
      const write = await writer.write(db);
      revokeWhileWaiting(db);
      await expect(write()).rejects.toMatchObject({ status: 403 });
    },
  );
});
