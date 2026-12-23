/**
 * Feature 47 FR-007 with feature 30 FR-025..FR-028: the alumni policy families
 * reach the school-named approver adapter, and every writing consumer asks on
 * the transaction it writes in.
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
import { EncryptionService } from '../common/encryption.service';
import { PrismaService } from '../prisma/prisma.service';
import { AlumniModule } from './alumni.module';
import { AlumniCostApprovalService } from './governed-policies/cost-approval.service';
import { AlumniDirectoryDisclosureService } from './governed-policies/directory-disclosure.service';
import { requireIndependentApprover } from './governed-policies/governed-policy-helper';
import {
  ALUMNI_POLICY_PORTS,
  type AlumniPolicyPorts,
} from './governed-policies/governed-policy.ports';
import {
  ACTOR,
  APPROVER,
  EVIDENCE,
  fixture,
  NOW,
  VALUES,
} from './governed-policies/governed-policy.spec-helper';
import { AlumniQuietHoursService } from './governed-policies/quiet-hours.service';

// SIMULATION until approver-grants round 4 joins: the two names below are not on
// this branch's closed list. Delete this mock at the join.
jest.mock('../approver-grants/approver-families', () => {
  const actual = jest.requireActual<
    typeof import('../approver-grants/approver-families')
  >('../approver-grants/approver-families');
  const listed: readonly string[] = [
    ...actual.APPROVER_FAMILIES,
    'alumni.directory_disclosure',
    'alumni.cost_owner',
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

const PENDING = ['alumni.directory_disclosure', 'alumni.cost_owner'] as const;

const outsideThisModule = (token: unknown) =>
  /Alumni|ALUMNI|NamedApprover|NAMED_APPROVER/.test(
    typeof token === 'function' ? token.name : String(token),
  )
    ? undefined
    : {};

async function bound(w: ReturnType<typeof world>) {
  const module = await Test.createTestingModule({ imports: [AlumniModule] })
    .useMocker(outsideThisModule)
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .overrideProvider(EncryptionService)
    .useValue({})
    .compile();
  const context = ContextIdFactory.create();
  module.registerRequestByContextId({ user: { tenant_id: TENANT } }, context);
  const ports = await module.resolve<AlumniPolicyPorts>(
    ALUMNI_POLICY_PORTS,
    context,
    { strict: false },
  );
  return { module, ports };
}

const name = (w: ReturnType<typeof world>, family: string) =>
  w.nominated({ operations: [approverOperation(family)] });

/** A revocation commits while the caller waits for the school grant lock. */
const withdrawOnLock = (w: ReturnType<typeof world>) =>
  w.db.$executeRaw.mockImplementation((query) => {
    if (String(query?.values[0]).startsWith('access-role-grants:'))
      w.db.access_grants.rows.splice(0);
    return Promise.resolve(1);
  });

describe('AC2 the pending alumni families are bound', () => {
  it.each(PENDING)(
    'AC2 %s admits the named person and refuses the author, the unnamed and another school',
    async (family) => {
      const w = world();
      name(w, family);
      const { module, ports } = await bound(w);
      const deps = {
        ...fixture().deps,
        ports,
      };
      const decide = (userId: string, drafter: string) =>
        requireIndependentApprover(
          deps,
          { tenantId: TENANT, organizationId: SCHOOL, userId },
          { actor_id: drafter },
          family,
        );
      await expect(decide(PERSON, OTHER)).resolves.toBeUndefined();
      await expect(decide(PERSON, PERSON)).rejects.toMatchObject({
        response: { code: 'ALUMNI_POLICY_SELF_APPROVAL' },
      });
      await expect(decide(OTHER, PERSON)).rejects.toMatchObject({
        response: { code: 'ALUMNI_POLICY_NAMED_APPROVER_REQUIRED' },
      });
      await expect(
        ports.isNamedApprover(SIBLING, family, PERSON),
      ).resolves.toBe(false);
      await module.close();
    },
  );
});

describe('AC3 the alumni binding asks on the transaction it is given', () => {
  it.each(PENDING)(
    'AC3 %s: a nomination withdrawn while the write waits is refused',
    async (family) => {
      const w = world();
      name(w, family);
      const { module, ports } = await bound(w);
      await expect(ports.isNamedApprover(SCHOOL, family, PERSON)).resolves.toBe(
        true,
      );
      withdrawOnLock(w);
      await expect(
        ports.isNamedApprover(SCHOOL, family, PERSON, w.tx),
      ).resolves.toBe(false);
      await module.close();
    },
  );
});

/**
 * Admits a question asked outside the write and refuses the same question asked
 * on the writing transaction: a consumer that drops its transaction writes.
 */
function withdrawnBeforeTheWrite(f: ReturnType<typeof fixture>) {
  f.ports.isNamedApprover.mockImplementation((...asked: unknown[]) =>
    Promise.resolve(asked[3] === undefined),
  );
}
const refused = {
  response: { code: 'ALUMNI_POLICY_NAMED_APPROVER_REQUIRED' },
};
/** The receipts, the effect rows and whether the question carried the transaction. */
function nothingWritten(
  f: ReturnType<typeof fixture>,
  family: string,
  before: number,
) {
  expect(f.receipts).toHaveLength(before);
  expect(f.ports.isNamedApprover).toHaveBeenLastCalledWith(
    ACTOR.organizationId,
    family,
    APPROVER.userId,
    f.db,
  );
}

describe('AC3 each alumni writing consumer passes its transaction', () => {
  const request = {
    ...EVIDENCE,
    purpose: 'FUNDRAISING' as const,
    channel: 'SMS' as const,
    budgetReference: 'budget-1',
    amountMinor: '250000',
    currency: 'KES',
    expiresAt: null,
  };

  it('AC3 cost approval', async () => {
    const f = fixture();
    const service = new AlumniCostApprovalService(f.deps);
    const asked = await service.request(ACTOR, request);
    withdrawnBeforeTheWrite(f);
    await expect(
      service.approve(
        APPROVER,
        {
          ...EVIDENCE,
          intentId: 'idem-approve-1',
          requestId: asked.receipt.id,
          expectedVersion: 0,
        },
        NOW,
      ),
    ).rejects.toMatchObject(refused);
    nothingWritten(f, 'alumni.cost_owner', 1);
    expect(f.approvals).toHaveLength(0);
  });

  it('AC3 cost revocation', async () => {
    const f = fixture();
    const service = new AlumniCostApprovalService(f.deps);
    const asked = await service.request(ACTOR, request);
    await service.approve(
      APPROVER,
      {
        ...EVIDENCE,
        intentId: 'idem-approve-1',
        requestId: asked.receipt.id,
        expectedVersion: 0,
      },
      NOW,
    );
    withdrawnBeforeTheWrite(f);
    await expect(
      service.revoke(
        APPROVER,
        {
          ...EVIDENCE,
          intentId: 'idem-revoke-1',
          purpose: 'FUNDRAISING',
          channel: 'SMS',
          expectedVersion: 1,
        },
        NOW,
      ),
    ).rejects.toMatchObject(refused);
    nothingWritten(f, 'alumni.cost_owner', 2);
  });

  it('AC3 directory disclosure publication', async () => {
    const f = fixture();
    const service = new AlumniDirectoryDisclosureService(f.deps);
    const draft = await service.propose(ACTOR, {
      ...EVIDENCE,
      minCohort: 10,
      mode: 'DENY',
      effectiveFrom: NOW.toISOString(),
      effectiveUntil: null,
    });
    withdrawnBeforeTheWrite(f);
    await expect(
      service.publish(
        APPROVER,
        {
          ...EVIDENCE,
          intentId: 'idem-publish-1',
          proposalId: draft.receipt.id,
          expectedVersion: 0,
        },
        NOW,
      ),
    ).rejects.toMatchObject(refused);
    nothingWritten(f, 'alumni.directory_disclosure', 1);
    expect(f.disclosure).toHaveLength(0);
  });

  it('AC3 quiet hours publication', async () => {
    const f = fixture();
    const service = new AlumniQuietHoursService(f.deps);
    const draft = await service.propose(ACTOR, { ...EVIDENCE, ...VALUES });
    withdrawnBeforeTheWrite(f);
    await expect(
      service.publish(
        APPROVER,
        {
          ...EVIDENCE,
          intentId: 'idem-publish-2',
          proposalId: draft.receipt.id,
          expectedVersion: 0,
        },
        NOW,
      ),
    ).rejects.toMatchObject(refused);
    nothingWritten(f, 'alumni.quiet_hours', 1);
    expect(f.quiet).toHaveLength(0);
  });
});
