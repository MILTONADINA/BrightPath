/**
 * Feature 49 FR-018 with feature 30 FR-025..FR-028: the four evidence families
 * reach the school-named approver adapter, and each publication asks on the
 * transaction it writes in.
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
import {
  prismaClientDouble,
  prismaTxDouble,
} from '../common/testing/prisma-double.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { AlumniOutcomesModule } from './alumni-outcomes.module';
import { AlumniWirePrerequisitesService } from './alumni-wire-prerequisites.service';
import {
  NAMED_EVIDENCE_APPROVER,
  type EvidenceApproverFamily,
  type NamedEvidenceApprover,
} from './governed-evidence/evidence-contract';
import { publishEvidence } from './governed-evidence/evidence-steps';
import { GovernedAlumniEvidenceService } from './governed-evidence/governed-alumni-evidence.service';
import { publishWirePrerequisite } from './governed-evidence/wire-prerequisite-steps';

// SIMULATION until approver-grants round 4 joins: the four names below are not
// on this branch's closed list. Delete this mock at the join.
jest.mock('../approver-grants/approver-families', () => {
  const actual = jest.requireActual<
    typeof import('../approver-grants/approver-families')
  >('../approver-grants/approver-families');
  const listed: readonly string[] = [
    ...actual.APPROVER_FAMILIES,
    'METRIC_VALUES',
    'GEOGRAPHY',
    'JOURNEY',
    'WIRE_PREREQUISITE',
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

const FAMILIES: EvidenceApproverFamily[] = [
  'METRIC_VALUES',
  'GEOGRAPHY',
  'JOURNEY',
  'WIRE_PREREQUISITE',
];

const outsideThisModule = (token: unknown) =>
  /Alumni|ALUMNI|Evidence|EVIDENCE|NamedApprover|NAMED_APPROVER/.test(
    typeof token === 'function' ? token.name : String(token),
  )
    ? undefined
    : {};

async function bound(w: ReturnType<typeof world>) {
  const module = await Test.createTestingModule({
    imports: [AlumniOutcomesModule],
  })
    .useMocker(outsideThisModule)
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .compile();
  const context = ContextIdFactory.create();
  module.registerRequestByContextId({ user: { tenant_id: TENANT } }, context);
  const port = await module.resolve<NamedEvidenceApprover>(
    NAMED_EVIDENCE_APPROVER,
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

/** The writing transaction: the approver tables plus the draft under review. */
function writingTx(w: ReturnType<typeof world>, submittedBy: string) {
  const submissions = {
    findFirst: jest.fn(() =>
      Promise.resolve({ id: 'draft-1', submitted_by: submittedBy }),
    ),
  };
  const publications = { findFirst: jest.fn(), create: jest.fn() };
  const tx = prismaTxDouble({
    ...w.db,
    alumni_evidence_submissions: submissions,
    alumni_evidence_publications: publications,
  });
  return { tx, publications };
}

const publish = (
  family: EvidenceApproverFamily,
  tx: ReturnType<typeof writingTx>['tx'],
  port: NamedEvidenceApprover,
) =>
  family === 'WIRE_PREREQUISITE'
    ? publishWirePrerequisite(tx, ctx(PERSON), 'draft-1', port, new Date())
    : publishEvidence(tx, ctx(PERSON), family, 'draft-1', {
        reader: { loadVerified: () => Promise.resolve(null) },
        approvers: port,
        now: new Date(),
      });

describe('AC2 the evidence families are bound', () => {
  it.each(FAMILIES)(
    'AC2 %s admits the named person and refuses the author, the unnamed and another school',
    async (family) => {
      const w = world();
      name(w, family);
      const { module, port } = await bound(w);
      await expect(port.isNamedApprover(SCHOOL, family, PERSON)).resolves.toBe(
        true,
      );
      await expect(port.isNamedApprover(SCHOOL, family, OTHER)).resolves.toBe(
        false,
      );
      await expect(port.isNamedApprover(SIBLING, family, PERSON)).resolves.toBe(
        false,
      );
      const own = writingTx(w, PERSON);
      await expect(publish(family, own.tx, port)).rejects.toMatchObject({
        response: { code: 'ALUMNI.EVIDENCE.SELF_APPROVAL_REFUSED' },
      });
      expect(own.publications.create).not.toHaveBeenCalled();
      await module.close();
    },
  );
});

/**
 * A publishing service over a client whose write transaction is serializable:
 * the grant adapter would refuse to answer on it (FR-026).
 */
function serializableWrite(events: string[]) {
  const tx = prismaTxDouble({
    $executeRaw: jest.fn(() => Promise.resolve(1)),
    $queryRaw: jest.fn(() =>
      Promise.resolve([{ epoch_ms: Date.now(), isolation: 'serializable' }]),
    ),
    alumni_evidence_submissions: {
      findFirst: jest.fn(() =>
        Promise.resolve({ id: 'draft-1', submitted_by: OTHER }),
      ),
    },
    alumni_evidence_publications: {
      findFirst: jest.fn(() =>
        Promise.resolve({ id: 'pub-1', version: 1, state: 'AVAILABLE' }),
      ),
    },
  });
  return prismaClientDouble({
    $transaction: jest.fn(async (step: (held: typeof tx) => unknown) => {
      events.push('write started');
      const result = await step(tx);
      events.push('write committed');
      return result;
    }),
  });
}

/** Records when the guard transaction releases the school lock. */
function watchGuard(w: ReturnType<typeof world>, events: string[]) {
  const run = w.db.$transaction.getMockImplementation();
  w.db.$transaction.mockImplementation(async (step) => {
    try {
      return await run?.(step);
    } finally {
      events.push('guard released');
    }
  });
}

const admitted = { isAdmitted: () => Promise.resolve(true) };
const SERVICES = [
  [
    'WIRE_PREREQUISITE',
    (prisma: PrismaService, port: NamedEvidenceApprover) =>
      new AlumniWirePrerequisitesService(prisma, port, admitted).publish(
        ctx(PERSON),
        'draft-1',
      ),
  ],
  [
    'METRIC_VALUES',
    (prisma: PrismaService, port: NamedEvidenceApprover) =>
      new GovernedAlumniEvidenceService(
        prisma,
        undefined,
        port,
        admitted,
      ).publish(ctx(PERSON), 'METRIC_VALUES', 'draft-1'),
  ],
] as const;

describe('AC3 a serializable publication holds the question on a guard', () => {
  it.each(SERVICES)(
    'AC3 %s publication asks under the school lock until the write commits',
    async (family, publishThrough) => {
      const w = world();
      name(w, family);
      const { module, port } = await bound(w);
      const events: string[] = [];
      watchGuard(w, events);
      w.db.$executeRaw.mockImplementation((query) => {
        events.push(`lock ${String(query?.values[0])}`);
        return Promise.resolve(1);
      });
      await expect(
        publishThrough(serializableWrite(events), port),
      ).resolves.toMatchObject({ replayed: true });
      expect(events).toEqual([
        'write started',
        `lock access-role-grants:${TENANT}:${SCHOOL}`,
        'write committed',
        'guard released',
      ]);
      await module.close();
    },
  );

  it.each(SERVICES)(
    'AC3 %s publication is refused when the nomination is withdrawn first',
    async (family, publishThrough) => {
      const w = world();
      name(w, family);
      const { module, port } = await bound(w);
      withdrawOnLock(w);
      await expect(
        publishThrough(serializableWrite([]), port),
      ).rejects.toMatchObject({
        response: { code: 'ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED' },
      });
      await module.close();
    },
  );
});

describe('AC3 the evidence binding asks on the transaction it is given', () => {
  it.each(FAMILIES)(
    'AC3 %s: a nomination withdrawn while the publication waits is refused',
    async (family) => {
      const w = world();
      name(w, family);
      const { module, port } = await bound(w);
      await expect(port.isNamedApprover(SCHOOL, family, PERSON)).resolves.toBe(
        true,
      );
      const other = writingTx(w, OTHER);
      withdrawOnLock(w);
      await expect(publish(family, other.tx, port)).rejects.toMatchObject({
        response: { code: 'ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED' },
      });
      expect(other.publications.create).not.toHaveBeenCalled();
      await module.close();
    },
  );
});
