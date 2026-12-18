import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '../../auth/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductEvidenceChainService } from './conduct-evidence-chain.service';
import { ConductEvidenceDisclosureService } from './conduct-evidence-disclosure.service';
import { appendCustodyEvent } from './conduct-evidence-custody.policy';
import { retentionOutcomeJson } from './conduct-retention-run.helper';
import {
  RetentionStep,
  executeRetentionPlan,
} from './conduct-retention.policy';

/**
 * FR-014 (BP-BLUEPRINT-0743-RETENTION-001) seal enforcement on reads. The run
 * rows are produced by the real plan executor and stored shape; the real
 * disclosure and custody-read services decide. Only Prisma is stubbed, and the
 * stub applies the run query's tenant, school and item containment filters.
 */
const TENANT = '00000000-0000-4000-8000-000000000001';
const SCHOOL = '00000000-0000-4000-8000-00000000000a';
const OTHER_SCHOOL = '00000000-0000-4000-8000-00000000000b';
const PRINCIPAL = '00000000-0000-4000-8000-0000000000aa';
const ITEM = '00000000-0000-4000-8000-0000000000e1';
const OTHER_ITEM = '00000000-0000-4000-8000-0000000000e2';
const NOW = new Date('2026-12-11T08:00:00Z');
const DIGEST = 'sha256:aaa';

type Run = {
  tenant_id: string;
  organization_id: string;
  outcomes: unknown;
  executed_at: Date;
};

function run(
  steps: RetentionStep[],
  executedAt: string,
  over: Partial<Run> = {},
): Run {
  const outcomes = executeRetentionPlan(
    {
      id: 'plan',
      approvedBy: 'reviewer',
      legalBasisRef: 'school-policy-ref',
      steps,
    },
    new Set(),
  ).map(retentionOutcomeJson);
  return {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    outcomes,
    executed_at: new Date(executedAt),
    ...over,
  };
}

const step = (
  action: RetentionStep['action'],
  copy: RetentionStep['copy'] = 'evidence',
  itemId = ITEM,
): RetentionStep => ({ action, copy, itemId });

/** Applies tenant, school, `outcomes.array_contains` item filter, order and take. */
function runsDelegate(runs: Run[]) {
  return {
    findMany: jest.fn(async (args: any) => {
      const where = args.where;
      const wanted = where.outcomes.array_contains as { item_id: string }[];
      return runs
        .filter(
          (r) =>
            r.tenant_id === where.tenant_id &&
            r.organization_id === where.organization_id &&
            Array.isArray(r.outcomes) &&
            wanted.every((w) =>
              (r.outcomes as any[]).some((o) => o?.item_id === w.item_id),
            ),
        )
        .sort((a, b) => b.executed_at.getTime() - a.executed_at.getTime())
        .slice(0, args.take);
    }),
  };
}

function build(runs: Run[], grants = ['protected_evidence']) {
  const chain = appendCustodyEvent([], {
    kind: 'ingested',
    objectDigest: DIGEST,
    custodianId: 'custodian-1',
  }).map((e) => ({
    seq: e.seq,
    kind: e.kind,
    object_digest: e.objectDigest,
    custodian_id: e.custodianId,
    chain_digest: e.chainDigest,
    intent_id: 'i',
    request_digest: 'r',
    created_at: NOW,
  }));
  const prisma = {
    user_roles: {
      findMany: jest.fn(async () => [
        { role: UserRole.ADMIN, organization_id: SCHOOL },
      ]),
    },
    conduct_evidence_items: {
      findFirst: jest.fn(async () => ({ id: ITEM, organization_id: SCHOOL })),
    },
    conduct_purpose_grants: {
      findMany: jest.fn(async () =>
        grants.map((partition) => ({
          partition,
          principal_id: PRINCIPAL,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          expires_at: null,
        })),
      ),
    },
    conduct_custody_events: { findMany: jest.fn(async () => chain) },
    conduct_retention_runs: runsDelegate(runs),
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  const db = prisma as unknown as PrismaService;
  return {
    prisma,
    disclosure: new ConductEvidenceDisclosureService(db),
    chain: new ConductEvidenceChainService(db),
  };
}

const disclose = (b: ReturnType<typeof build>) =>
  b.disclosure.disclose(TENANT, PRINCIPAL, ITEM, DIGEST, NOW);
const readCustody = (b: ReturnType<typeof build>) =>
  b.chain.readCustody(TENANT, PRINCIPAL, ITEM);
const SEALED = { response: { code: 'RETENTION_SEALED' } };

describe('FR-014 conduct retention seal enforcement on evidence reads', () => {
  it('refuses disclosure of an item whose latest retention outcome is sealed, before the chain is read or a disclosure is audited', async () => {
    const b = build([run([step('seal')], '2026-12-01T00:00:00Z')]);
    await expect(disclose(b)).rejects.toMatchObject(SEALED);
    expect(b.prisma.conduct_custody_events.findMany).not.toHaveBeenCalled();
    expect(b.prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('refuses the custody read of a sealed item without pretending it was deleted', async () => {
    const b = build([run([step('seal')], '2026-12-01T00:00:00Z')]);
    const failure = await readCustody(b).catch((e: unknown) => e);
    expect(failure).toMatchObject(SEALED);
    expect((failure as { status?: number }).status).toBe(422);
    expect(b.prisma.conduct_custody_events.findMany).not.toHaveBeenCalled();
  });

  it('denies when the seal names any copy of the item, even beside a retained evidence copy in the same run', async () => {
    const b = build([
      run(
        [step('retain', 'evidence'), step('seal', 'export')],
        '2026-12-01T00:00:00Z',
      ),
    ]);
    await expect(disclose(b)).rejects.toMatchObject(SEALED);
    await expect(readCustody(b)).rejects.toMatchObject(SEALED);
  });

  it('keeps an earlier seal on a copy that a later run does not mention', async () => {
    const b = build([
      run([step('seal', 'export')], '2026-12-01T00:00:00Z'),
      run([step('retain', 'evidence')], '2026-12-05T00:00:00Z'),
    ]);
    await expect(disclose(b)).rejects.toMatchObject(SEALED);
  });

  it('follows the latest reviewed outcome for the same copy', async () => {
    const b = build([
      run([step('seal', 'evidence')], '2026-12-01T00:00:00Z'),
      run([step('retain', 'evidence')], '2026-12-05T00:00:00Z'),
    ]);
    await expect(disclose(b)).resolves.toEqual({
      evidence_id: ITEM,
      object_digest: DIGEST,
    });
  });

  it('discloses and reads an item that is unsealed, sealed only in another school, or not named by any run', async () => {
    const b = build([
      run([step('retain')], '2026-12-01T00:00:00Z'),
      run([step('seal', 'evidence', OTHER_ITEM)], '2026-12-02T00:00:00Z'),
      run([step('seal')], '2026-12-03T00:00:00Z', {
        organization_id: OTHER_SCHOOL,
      }),
    ]);
    await expect(disclose(b)).resolves.toEqual({
      evidence_id: ITEM,
      object_digest: DIGEST,
    });
    await expect(readCustody(b)).resolves.toMatchObject({
      evidence_id: ITEM,
      chain_ok: true,
    });
    expect(b.prisma.conduct_retention_runs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          outcomes: { array_contains: [{ item_id: ITEM }] },
        },
      }),
    );
    expect(b.prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('fails closed on an outcome for the item it cannot interpret', async () => {
    const b = build([
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        outcomes: [{ copy: 'evidence', item_id: ITEM, state: 'mystery' }],
        executed_at: new Date('2026-12-01T00:00:00Z'),
      },
    ]);
    await expect(disclose(b)).rejects.toMatchObject(SEALED);
  });

  /** `count` runs, newest first from 2026-12-10, each retaining `copies` of ITEM. */
  const retainedPage = (count: number, copies: RetentionStep['copy'][]) =>
    Array.from({ length: count }, (_, k) =>
      run(
        copies.map((copy) => step('retain', copy)),
        new Date(Date.UTC(2026, 11, 10) - k * 60_000).toISOString(),
      ),
    );

  it('fails closed when a full page of runs leaves a copy undecided, since an older seal may lie past the page', async () => {
    // 100 newer runs decide only the evidence copy; the 101st (oldest) seals
    // export and is never read, so the truncated history must deny.
    const b = build([
      ...retainedPage(100, ['evidence']),
      run([step('seal', 'export')], '2026-11-01T00:00:00Z'),
    ]);
    await expect(disclose(b)).rejects.toMatchObject(SEALED);
    await expect(readCustody(b)).rejects.toMatchObject(SEALED);
    expect(b.prisma.conduct_retention_runs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 100 }),
    );
  });

  it('discloses past a full page once every copy is decided by a newer unsealed outcome', async () => {
    const b = build([
      ...retainedPage(100, ['evidence', 'projection', 'export', 'backup']),
      run([step('seal', 'export')], '2026-11-01T00:00:00Z'),
    ]);
    await expect(disclose(b)).resolves.toEqual({
      evidence_id: ITEM,
      object_digest: DIGEST,
    });
  });

  it('keeps the purpose-grant refusal first, so a caller without the grant learns nothing about a seal', async () => {
    const b = build(
      [run([step('seal')], '2026-12-01T00:00:00Z')],
      ['allegation'],
    );
    await expect(disclose(b)).rejects.toBeInstanceOf(ForbiddenException);
    expect(b.prisma.conduct_retention_runs.findMany).not.toHaveBeenCalled();
  });
});
