/**
 * Feature 91 FR-022 and feature 92 FR-018 with feature 30 FR-025..FR-028: the
 * TVET producer families reach the school-named approver adapter, and every
 * writing consumer asks on the transaction it writes in.
 */
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { approverOperation } from '../approver-grants/approver-families';
import {
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { publishAssessorQualification } from './competency/tvet-assessor-qualification.helper';
import {
  TVET_PRODUCER_APPROVERS,
  TvetGovernedProducersService,
} from './competency/tvet-governed-producers.service';
import { recordInvalidationReview } from './competency/tvet-invalidation-review.helper';
import { invalidateCompetencyOutcome } from './competency/tvet-outcome-invalidation.helper';
import { publishPlacementRecord } from './competency/tvet-placement-record.helper';
import {
  requireProducerApprover,
  type NamedProducerApprovers,
  type ProducerApproverFamily,
  type ProducerTx,
} from './competency/tvet-producer-governance.helper';
import { reviewProducerRequest } from './competency/tvet-producer-submission.helper';
import {
  reviewFixture,
  submissionInput,
} from './competency/tvet-producer-submission.spec-helper';
import {
  producerContext,
  producerDecision,
  producerFixture,
} from './competency/tvet-producer.spec-helper';
import { publishCompetencyRule } from './competency/tvet-rule-publication.helper';
import { TvetModule } from './tvet.module';

// SIMULATION until approver-grants round 4 joins: the two names below are not on
// this branch's closed list. Delete this mock at the join.
jest.mock('../approver-grants/approver-families', () => {
  const actual = jest.requireActual<
    typeof import('../approver-grants/approver-families')
  >('../approver-grants/approver-families');
  const listed: readonly string[] = [
    ...actual.APPROVER_FAMILIES,
    'competency_assessor_qualifications',
    'placement_records',
  ];
  return {
    ...actual,
    APPROVER_FAMILIES: listed,
    approverOperation: (family: string) => {
      if (!listed.includes(family)) throw new Error('APPROVER_FAMILY_UNKNOWN');
      return `${actual.APPROVER_OPERATION_PREFIX}${family}`;
    },
  };
});

const PENDING = [
  'competency_assessor_qualifications',
  'placement_records',
] as const;

const outsideThisModule = (token: unknown) =>
  /Tvet|TVET|NamedApprover|NAMED_APPROVER/.test(
    typeof token === 'function' ? token.name : String(token),
  )
    ? undefined
    : {};

async function bound(w: ReturnType<typeof world>) {
  const module = await Test.createTestingModule({ imports: [TvetModule] })
    .useMocker(outsideThisModule)
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .compile();
  const context = ContextIdFactory.create();
  module.registerRequestByContextId({ user: { tenant_id: TENANT } }, context);
  await module.resolve(TvetGovernedProducersService, context, {
    strict: false,
  });
  const port = await module.resolve<NamedProducerApprovers>(
    TVET_PRODUCER_APPROVERS,
    context,
    { strict: false },
  );
  return { module, port };
}

const name = (w: ReturnType<typeof world>, family: string) =>
  w.nominated({ operations: [approverOperation(family)] });
const ctx = (actorId: string) => ({
  tenantId: TENANT,
  organizationId: SCHOOL,
  actorId,
});

/** A revocation commits while the caller waits for the school grant lock. */
const withdrawOnLock = (w: ReturnType<typeof world>) =>
  w.db.$executeRaw.mockImplementation((query) => {
    if (String(query?.values[0]).startsWith('access-role-grants:'))
      w.db.access_grants.rows.splice(0);
    return Promise.resolve(1);
  });

describe('AC2 the pending TVET families are bound', () => {
  it.each(PENDING)(
    'AC2 %s admits the named person and refuses the author, the unnamed and another school',
    async (family) => {
      const w = world();
      name(w, family);
      const { module, port } = await bound(w);
      await expect(
        requireProducerApprover(ctx(PERSON), family, OTHER, port),
      ).resolves.toBeUndefined();
      await expect(
        requireProducerApprover(ctx(PERSON), family, PERSON, port),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.SELF_APPROVAL.REFUSED' },
      });
      await expect(
        requireProducerApprover(ctx(OTHER), family, PERSON, port),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.NAMED_APPROVER.REQUIRED' },
      });
      await expect(port.isNamedApprover(SIBLING, family, PERSON)).resolves.toBe(
        false,
      );
      await module.close();
    },
  );
});

describe('AC3 the TVET binding asks on the transaction it is given', () => {
  it.each(PENDING)(
    'AC3 %s: a nomination withdrawn while the write waits is refused',
    async (family) => {
      const w = world();
      name(w, family);
      const { module, port } = await bound(w);
      await expect(port.isNamedApprover(SCHOOL, family, PERSON)).resolves.toBe(
        true,
      );
      withdrawOnLock(w);
      await expect(
        port.isNamedApprover(SCHOOL, family, PERSON, w.tx),
      ).resolves.toBe(false);
      await module.close();
    },
  );
});

/**
 * Admits a question asked outside the write and refuses the same question asked
 * on the writing transaction: a consumer that drops its transaction writes.
 */
const withdrawnBeforeTheWrite = () => ({
  isNamedApprover: jest.fn(
    (
      _school: string,
      _family: ProducerApproverFamily,
      _person: string,
      tx?: ProducerTx,
    ): Promise<boolean> => Promise.resolve(tx === undefined),
  ),
});

const refused = { response: { code: 'PRODUCER.NAMED_APPROVER.REQUIRED' } };
const decision = () => ({
  ...producerDecision(),
  effectiveFrom: new Date('2026-01-01T00:00:00Z'),
});

describe('AC3 each TVET writing consumer passes its transaction', () => {
  const nothingWritten = (f: ReturnType<typeof producerFixture>) => {
    expect(f.audit).not.toHaveBeenCalled();
    // The only statements a refused write may run are advisory locks.
    for (const [sql] of f.execute.mock.calls)
      expect(String(sql.text)).toContain('pg_advisory_xact_lock');
  };
  const askedOnTx = (
    approvers: ReturnType<typeof withdrawnBeforeTheWrite>,
    family: string,
    tx: ProducerTx,
  ) =>
    expect(approvers.isNamedApprover).toHaveBeenLastCalledWith(
      producerContext.organizationId,
      family,
      producerContext.actorId,
      tx,
    );

  it('AC3 competency rule publication', async () => {
    const f = producerFixture();
    const approvers = withdrawnBeforeTheWrite();
    const submission = submissionInput('competency_rule_versions');
    if (submission.family !== 'competency_rule_versions') throw new Error();
    await expect(
      publishCompetencyRule(
        f.store,
        producerContext,
        submission.input,
        approvers,
      ),
    ).rejects.toMatchObject(refused);
    askedOnTx(approvers, 'tvet.competency_rules', f.tx);
    nothingWritten(f);
  });

  it('AC3 outcome invalidation', async () => {
    const f = producerFixture();
    const approvers = withdrawnBeforeTheWrite();
    await expect(
      invalidateCompetencyOutcome(
        f.store,
        producerContext,
        { ...decision(), outcomeId: 'o-1', expectedRuleVersionId: 'r-1' },
        approvers,
      ),
    ).rejects.toMatchObject(refused);
    askedOnTx(approvers, 'tvet.evidence_invalidation', f.tx);
    nothingWritten(f);
  });

  it('AC3 assessor qualification publication', async () => {
    const f = producerFixture();
    const approvers = withdrawnBeforeTheWrite();
    await expect(
      publishAssessorQualification(
        f.store,
        producerContext,
        {
          ...decision(),
          action: 'withdraw',
          qualificationId: 'q-1',
        },
        approvers,
      ),
    ).rejects.toMatchObject(refused);
    askedOnTx(approvers, 'competency_assessor_qualifications', f.tx);
    nothingWritten(f);
  });

  it('AC3 placement record publication', async () => {
    const f = producerFixture();
    const approvers = withdrawnBeforeTheWrite();
    await expect(
      publishPlacementRecord(
        f.store,
        producerContext,
        {
          ...decision(),
          attachmentId: 'a-1',
          partnerId: 'p-1',
          baseVersion: 0,
          withdrawn: false,
        },
        approvers,
      ),
    ).rejects.toMatchObject(refused);
    askedOnTx(approvers, 'placement_records', f.tx);
    nothingWritten(f);
  });

  it('AC3 review of a stored request', async () => {
    const f = reviewFixture(submissionInput('competency_rule_versions'));
    const approvers = withdrawnBeforeTheWrite();
    await expect(
      reviewProducerRequest(
        f.store,
        producerContext,
        {
          intentId: 'review-1',
          submissionId: f.row.id,
          decision: 'reject',
          reason: 'Checked',
          evidenceRef: 'evidence-2',
        },
        approvers,
      ),
    ).rejects.toMatchObject(refused);
    askedOnTx(approvers, 'tvet.competency_rules', f.tx);
    nothingWritten(f);
    expect(
      f.query.mock.calls.filter(([sql]) => String(sql.text).includes('INSERT')),
    ).toEqual([]);
  });

  it('AC3 downstream invalidation review', async () => {
    const f = producerFixture();
    f.query.mockResolvedValue([
      { id: 'inv-1', author_id: 'author-1', subject_id: null },
    ]);
    const approvers = withdrawnBeforeTheWrite();
    await expect(
      recordInvalidationReview(
        f.store,
        producerContext,
        {
          intentId: 'review-2',
          invalidationId: 'inv-1',
          reason: 'Checked',
          evidenceRef: 'evidence-3',
          followUpRef: 'follow-1',
        },
        approvers,
      ),
    ).rejects.toMatchObject(refused);
    askedOnTx(approvers, 'tvet.evidence_invalidation', f.tx);
    nothingWritten(f);
  });
});
