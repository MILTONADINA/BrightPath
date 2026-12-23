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
import {
  requireProducerApprover,
  type NamedProducerApprovers,
} from './competency/tvet-producer-governance.helper';
import {
  TVET_PRODUCER_APPROVERS,
  TvetGovernedProducersService,
} from './competency/tvet-governed-producers.service';
import type { ProducerFamily } from './competency/tvet-producer-submission.types';
import { TvetAssessorQualificationController } from './tvet-assessor-qualification.controller';
import { TvetPlacementRecordController } from './tvet-placement-record.controller';
import { TvetModule } from './tvet.module';

// The "no listed nomination family" cases hold the closed list without the two
// names approver-grants round 4 adds, before and after it joins.
jest.mock('../approver-grants/approver-families', () => {
  const actual = jest.requireActual<
    typeof import('../approver-grants/approver-families')
  >('../approver-grants/approver-families');
  return {
    ...actual,
    APPROVER_FAMILIES: actual.APPROVER_FAMILIES.filter(
      (family: string) =>
        family !== 'competency_assessor_qualifications' &&
        family !== 'placement_records',
    ),
  };
});

/** Only what other modules own is mocked; a missing TVET provider still fails. */
const outsideThisModule = (token: unknown) =>
  /Tvet|TVET|NamedApprover|NAMED_APPROVER/.test(
    typeof token === 'function' ? token.name : String(token),
  )
    ? undefined
    : {};

async function compiled(w = world()) {
  const module = await Test.createTestingModule({ imports: [TvetModule] })
    .useMocker(outsideThisModule)
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .compile();
  const context = ContextIdFactory.create();
  module.registerRequestByContextId({ user: { tenant_id: TENANT } }, context);
  return {
    module,
    context,
    approvers: () =>
      module.resolve<NamedProducerApprovers>(TVET_PRODUCER_APPROVERS, context, {
        strict: false,
      }),
  };
}

const name = (w: ReturnType<typeof world>, family: string) =>
  w.nominated({ operations: [approverOperation(family)] });
const ctx = (actorId: string) => ({
  tenantId: TENANT,
  organizationId: SCHOOL,
  actorId,
});

describe('TvetModule wiring (FR-022, feature 92 FR-018)', () => {
  it.each([TvetAssessorQualificationController, TvetPlacementRecordController])(
    'AC2 compiles with its real providers and resolves %p',
    async (controller) => {
      const { module, context } = await compiled();
      const resolved = await module.resolve<object>(controller, context, {
        strict: false,
      });
      expect(resolved).toBeInstanceOf(controller);
      await expect(
        module.resolve(TvetGovernedProducersService, context, {
          strict: false,
        }),
      ).resolves.toBeInstanceOf(TvetGovernedProducersService);
      await module.close();
    },
  );

  it.each<
    [ProducerFamily, 'tvet.competency_rules' | 'tvet.evidence_invalidation']
  >([
    ['competency_rule_versions', 'tvet.competency_rules'],
    ['competency_outcome_invalidations', 'tvet.evidence_invalidation'],
  ])(
    'AC3 %s admits the person the school named and refuses the drafter',
    async (family, listed) => {
      const w = world();
      name(w, listed);
      const { module, approvers } = await compiled(w);
      const port = await approvers();
      await expect(
        requireProducerApprover(ctx(PERSON), family, OTHER, port),
      ).resolves.toBeUndefined();
      await expect(
        requireProducerApprover(ctx(OTHER), family, PERSON, port),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.NAMED_APPROVER.REQUIRED' },
      });
      await expect(
        requireProducerApprover(ctx(PERSON), family, PERSON, port),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.SELF_APPROVAL.REFUSED' },
      });
      await expect(port.isNamedApprover(SIBLING, listed, PERSON)).resolves.toBe(
        false,
      );
      await module.close();
    },
  );

  it('AC3 one family nomination does not reach the other', async () => {
    const w = world();
    name(w, 'tvet.evidence_invalidation');
    const { module, approvers } = await compiled(w);
    const port = await approvers();
    await expect(
      port.isNamedApprover(SCHOOL, 'tvet.competency_rules', PERSON),
    ).resolves.toBe(false);
    await module.close();
  });

  it.each<'competency_assessor_qualifications' | 'placement_records'>([
    'competency_assessor_qualifications',
    'placement_records',
  ])(
    'AC3 %s has no listed nomination family and keeps refusing',
    async (family) => {
      const w = world();
      name(w, 'tvet.competency_rules');
      name(w, 'tvet.evidence_invalidation');
      const { module, approvers } = await compiled(w);
      await expect(
        (await approvers()).isNamedApprover(SCHOOL, family, PERSON),
      ).resolves.toBe(false);
      expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
      await module.close();
    },
  );
});
