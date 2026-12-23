/** The school grant lock of the university writers (verifier F4, F7): it is
 * taken before the first ledger read, and a wait that outlives the
 * transaction answers with the module's stable retry conflict.
 */
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PolicyApproverPort } from './examination-policies/policy-approver.port';
import { ExaminationPoliciesService } from './examination-policies/examination-policies.service';
import { ResearchGovernanceService } from './panels/research-governance.service';
import { QualificationApproverPort } from './qualifications/qualification-authority.helper';
import { qualificationTransaction } from './qualifications/qualification-policy.helper';
import { UniversityQualificationReadsService } from './qualifications/university-qualification-reads.service';
import { UniversityQualificationsService } from './qualifications/university-qualifications.service';
import { UniversityQualificationDraftsService } from './qualifications/university-qualification-drafts.service';
import { UniversityPolicyLifecycleService } from './registration-policies/policy-lifecycle.service';
import {
  ids,
  lifecycleDatabase,
  registrationValues,
} from './university-lifecycles-http.spec-helper';
import { universityTestContext } from './university-test-context.spec-helper';

const context = universityTestContext(
  ids.tenant,
  ids.publisher,
  'admin',
  ids.school,
);
const actor = { ...context, mfaVerified: false, impersonated: false };
const from = new Date('2099-01-01Z');
const to = new Date('2099-02-01Z');

describe('the school lock comes before the first ledger read (F4)', () => {
  it('qualification writers take it at the start of their transaction', async () => {
    const db = lifecycleDatabase();
    const seen: string[] = [];
    db.locked.run = () => {
      seen.push('lock');
    };
    await qualificationTransaction(
      db.prisma,
      { tenant_id: ids.tenant, organization_id: ids.school },
      async (tx) => {
        seen.push('read');
        return tx.university_qualification_facts.findFirst({ where: {} });
      },
    );
    expect(seen).toEqual(['lock', 'read']);
  });

  it('a registration policy draft takes it before reading the ledger', async () => {
    const db = lifecycleDatabase();
    const lock = jest.fn();
    db.locked.run = lock;
    const findFirst = jest.mocked(db.prisma.tertiary_policy_facts.findFirst);
    const findMany = jest.mocked(db.prisma.tertiary_policy_facts.findMany);
    await new UniversityPolicyLifecycleService(db.prisma).draft(actor, {
      family: 'workload',
      organization_id: ids.school,
      programme_key: '',
      base_id: null,
      intent_id: 'lock-order-draft',
      reason: 'Institution review',
      evidence: ['minutes-one'],
      effective_from: from,
      effective_to: to,
      values: registrationValues.workload,
    });
    const reads = [
      ...findFirst.mock.invocationCallOrder,
      ...findMany.mock.invocationCallOrder,
    ];
    expect(reads.length).toBeGreaterThan(0);
    expect(lock).toHaveBeenCalled();
    expect(lock.mock.invocationCallOrder[0]).toBeLessThan(Math.min(...reads));
  });
});

/** A transaction that outlived its time while it waited for the lock. */
const timedOut = () =>
  new Prisma.PrismaClientKnownRequestError('Transaction already closed', {
    code: 'P2028',
    clientVersion: 'test',
  });

async function service<T>(token: new (...args: never[]) => T): Promise<T> {
  const module = await Test.createTestingModule({
    providers: [
      token,
      {
        provide: PrismaService,
        useValue: { $transaction: () => Promise.reject(timedOut()) },
      },
      { provide: QualificationApproverPort, useValue: {} },
      { provide: PolicyApproverPort, useValue: {} },
    ],
  }).compile();
  return module.get<T>(token);
}

const qualification = {
  family: 'lecturer_qualification' as const,
  programme_id: ids.programme,
  version: 1,
  supersedes_id: null,
  codes: ['criterion-one'],
  reason: 'Institution review',
  evidence: [{ reference: 'm', version: '1', recorded_from: 'register' }],
  effective_from: from,
  effective_to: to,
  intent_id: 'lock-wait',
};

describe('a lock wait past the transaction time is a stable refusal (F7)', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterAll(() => jest.restoreAllMocks());

  const refusal = (code: string) => ({ response: { code } });

  it('research governance decision', async () => {
    const writer = await service(ResearchGovernanceService);
    await expect(
      writer.decide(context, {
        action: 'issue',
        organizationId: ids.school,
        subjectUserId: ids.author,
        capability: 'research.ethics.approve',
        intentId: ids.programme,
        reason: 'Institution recorded its decision',
        evidence: 'Independent review record',
        provenance: 'Institution register, item 1',
        validFrom: from,
        validTo: to,
      }),
    ).rejects.toMatchObject(refusal('RESEARCH_GOVERNANCE_RETRY'));
  });

  it('qualification writer', async () => {
    const writer = await service(UniversityQualificationsService);
    await expect(
      writer.publishPolicy(context, ids.school, {
        ...qualification,
        draft_id: ids.programme,
      }),
    ).rejects.toMatchObject(
      refusal('QUALIFICATION_VERSION_OR_INTENT_CONFLICT'),
    );
  });

  it('qualification draft writer', async () => {
    const writer = await service(UniversityQualificationDraftsService);
    await expect(
      writer.draftPolicy(context, ids.school, qualification),
    ).rejects.toMatchObject(
      refusal('QUALIFICATION_VERSION_OR_INTENT_CONFLICT'),
    );
  });

  it('qualification read', async () => {
    const reads = await service(UniversityQualificationReadsService);
    await expect(
      reads.currentPolicy(
        context,
        ids.school,
        'lecturer_qualification',
        ids.programme,
      ),
    ).rejects.toMatchObject(
      refusal('QUALIFICATION_VERSION_OR_INTENT_CONFLICT'),
    );
  });

  it('registration policy writer', async () => {
    const writer = await service(UniversityPolicyLifecycleService);
    await expect(
      writer.publish(actor, {
        family: 'workload',
        organization_id: ids.school,
        programme_key: '',
        base_id: null,
        draft_id: ids.programme,
        intent_id: 'lock-wait',
        reason: 'Independent review',
        evidence: ['review'],
      }),
    ).rejects.toMatchObject(refusal('TERTIARY_POLICY_CHANGED'));
  });

  it('examination policy writer', async () => {
    const writer = await service(ExaminationPoliciesService);
    await expect(
      writer.transition(context, {
        organizationId: ids.school,
        programmeId: ids.programme,
        family: 'examiner_rules',
        transition: 'withdraw',
        intentId: ids.programme,
        expectedHeadId: null,
        draftId: null,
        validFrom: from,
        validTo: to,
        reason: 'Institution review',
        evidence: [{ reference: 'm', provenance: 'register' }],
        values: null,
      }),
    ).rejects.toMatchObject(refusal('RESEARCH.POLICY.VERSION_CONFLICT'));
  });
});
