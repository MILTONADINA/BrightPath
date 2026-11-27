import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  completeInKindCustody,
  type CustodyContext,
} from './alumni-contribution-custody.helper';
import { correctInKindAcceptance } from './alumni-contribution-correction.helper';
import type {
  CompleteInKindDto,
  CorrectInKindDto,
} from './dto/alumni-contribution-custody.dto';

const TENANT = 'tenant-1';
const ORG = 'org-1';
const FAMILY = '33333333-3333-4333-8333-333333333333';
const ALUMNUS = '11111111-1111-4111-8111-111111111111';
const VERSION = '22222222-2222-4222-8222-222222222222';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const ctx: CustodyContext = {
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: false, organizationIds: [ORG] },
};
const completeBody = {
  intent_id: 'i-1',
  evidence_reference: 'r',
  custody_outcome: 'received',
  relationship_version_id: VERSION,
} as CompleteInKindDto;
const correctBody = {
  intent_id: 'i-2',
  reason: 'why',
  custody_outcome: 'partially_received',
  relationship_version_id: VERSION,
} as CorrectInKindDto;

function build(state = 'ACCEPTED', relationshipOk = true) {
  const tx = {
    alumni_contribution_families: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    alumni_contribution_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 't', version_no: 1 }),
    },
    in_kind_custody_completions: {
      create: jest
        .fn()
        .mockResolvedValue({
          id: 'c-1',
          acceptance_version_no: 1,
          custody_outcome: 'received',
        }),
    },
    in_kind_acceptance_versions: {
      create: jest.fn(async (a: { data: Record<string, unknown> }) => ({
        id: 'a-2',
        version_no: a.data.version_no,
        custody_outcome: a.data.custody_outcome,
        corrects_version_no: 1,
      })),
    },
  };
  const prisma = {
    alumni_contribution_families: {
      findFirst: jest
        .fn()
        .mockResolvedValue({
          id: FAMILY,
          state,
          alumni_id: ALUMNUS,
          leaf_organization_id: ORG,
        }),
    },
    in_kind_custody_completions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    in_kind_acceptance_versions: {
      findFirst: jest.fn(async (a: { where: Record<string, unknown> }) =>
        'intent_id' in a.where
          ? null
          : { version_no: 3, valuation_policy_version_id: 'p-1' },
      ),
    },
    $transaction: jest.fn(async (cb: (t: unknown) => unknown) => cb(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const ports = {
    relationshipFacts: jest.fn(async () =>
      relationshipOk
        ? { alumnus_id: ALUMNUS, status: 'current' as const }
        : null,
    ),
  };
  return { deps: { prisma, audit, ports } as never, prisma, tx, audit, ports };
}

describe('loadInKindFamily scope (via completion)', () => {
  it('limits a school-scoped caller to the leaf organizations and in-kind family', async () => {
    const s = build();
    await completeInKindCustody(s.deps, ctx, FAMILY, completeBody);
    expect(
      s.prisma.alumni_contribution_families.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: FAMILY,
      tenant_id: TENANT,
      family: 'in_kind',
      leaf_organization_id: { in: [ORG] },
    });
  });

  it('adds no school predicate for a tenant-wide caller', async () => {
    const s = build();
    await completeInKindCustody(
      s.deps,
      { ...ctx, scope: { tenantWide: true, organizationIds: [] } },
      FAMILY,
      completeBody,
    );
    expect(
      s.prisma.alumni_contribution_families.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: FAMILY,
      tenant_id: TENANT,
      family: 'in_kind',
    });
  });

  it('answers 404 for a family without a leaf school', async () => {
    const s = build();
    s.prisma.alumni_contribution_families.findFirst.mockResolvedValue({
      id: FAMILY,
      state: 'ACCEPTED',
      alumni_id: ALUMNUS,
      leaf_organization_id: null,
    });
    await expect(
      completeInKindCustody(s.deps, ctx, FAMILY, completeBody),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe.each([
  [
    'completeInKindCustody',
    (d: never, b = completeBody) =>
      completeInKindCustody(d, ctx, FAMILY, b as CompleteInKindDto),
    'ACCEPTED',
    completeBody,
  ],
  [
    'correctInKindAcceptance',
    (d: never, b = correctBody) =>
      correctInKindAcceptance(d, ctx, FAMILY, b as CorrectInKindDto),
    'ACCEPTED',
    correctBody,
  ],
])('%s shared guards', (_name, run, state, body) => {
  it('replays the original record for the same intent and family without a transaction', async () => {
    const s = build(state);
    const row = {
      id: 'x-1',
      contribution_family_id: FAMILY,
      acceptance_version_no: 1,
      version_no: 2,
      custody_outcome: 'received',
      corrects_version_no: 1,
    };
    s.prisma.in_kind_custody_completions.findFirst.mockResolvedValue(row);
    s.prisma.in_kind_acceptance_versions.findFirst.mockResolvedValue(row);
    const out = await run(s.deps, body);
    expect(out.id).toBe(FAMILY);
    expect(s.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses an intent that was already used for another family', async () => {
    const s = build(state);
    const row = {
      id: 'x-1',
      contribution_family_id: 'other-family',
      acceptance_version_no: 1,
      version_no: 2,
      custody_outcome: 'received',
      corrects_version_no: 1,
    };
    s.prisma.in_kind_custody_completions.findFirst.mockResolvedValue(row);
    s.prisma.in_kind_acceptance_versions.findFirst.mockResolvedValue(row);
    await expect(run(s.deps, body)).rejects.toMatchObject({
      response: { code: 'intent_replay_mismatch' },
    });
  });

  it('requires an authenticated actor', async () => {
    const s = build(state);
    const anon = {
      ...ctx,
      actorUserId: undefined,
    } as unknown as CustodyContext;
    const call =
      _name === 'completeInKindCustody'
        ? completeInKindCustody(s.deps, anon, FAMILY, completeBody)
        : correctInKindAcceptance(s.deps, anon, FAMILY, correctBody);
    await expect(call).rejects.toBeInstanceOf(ForbiddenException);
    expect(s.ports.relationshipFacts).not.toHaveBeenCalled();
  });

  it('refuses a stale relationship with an audited, identifier-free refusal before any write', async () => {
    const s = build(state, false);
    await expect(run(s.deps, body)).rejects.toMatchObject({
      response: { code: 'relationship_stale' },
    });
    expect(s.prisma.$transaction).not.toHaveBeenCalled();
    expect(JSON.stringify(s.audit.logAwait.mock.calls)).not.toContain(FAMILY);
    expect(s.audit.logAwait.mock.calls[0][1]).toEqual({ failClosed: true });
  });

  it('refuses when no acceptance version exists', async () => {
    const s = build(state);
    s.prisma.in_kind_acceptance_versions.findFirst.mockResolvedValue(null);
    await expect(run(s.deps, body)).rejects.toMatchObject({
      response: { code: 'contribution_state_conflict' },
    });
    expect(s.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a stale expected_version', async () => {
    const s = build(state);
    await expect(
      run(s.deps, { ...body, expected_version: 1 } as never),
    ).rejects.toMatchObject({
      response: { code: 'contribution_version_conflict' },
    });
  });

  it('refuses when the compare-and-set on the family state loses', async () => {
    const s = build(state);
    s.tx.alumni_contribution_families.updateMany.mockResolvedValue({
      count: 0,
    });
    await expect(run(s.deps, body)).rejects.toBeInstanceOf(ConflictException);
    expect(s.audit.logAwait).not.toHaveBeenCalled();
  });

  it('maps a unique-key race to a version conflict and rethrows other failures', async () => {
    const raced = build(state);
    raced.prisma.$transaction.mockRejectedValue(
      Object.assign(new Error('dup'), { code: 'P2002' }),
    );
    await expect(run(raced.deps, body)).rejects.toMatchObject({
      response: { code: 'contribution_version_conflict' },
    });
    const broken = build(state);
    broken.prisma.$transaction.mockRejectedValue(new Error('db down'));
    await expect(run(broken.deps, body)).rejects.toThrow('db down');
  });
});

describe('correction state rules', () => {
  it('records from_state CORRECTED when correcting an already corrected family', async () => {
    const s = build('CORRECTED');
    await correctInKindAcceptance(s.deps, ctx, FAMILY, correctBody);
    expect(
      s.tx.alumni_contribution_families.updateMany.mock.calls[0][0].where.state,
    ).toBe('CORRECTED');
    expect(
      s.tx.alumni_contribution_transitions.create.mock.calls[0][0].data,
    ).toMatchObject({ from_state: 'CORRECTED', to_state: 'CORRECTED' });
  });
});

describe('completion state rules', () => {
  it('refuses completing a family that is not ACCEPTED, audited without identifiers', async () => {
    const s = build('OFFERED');
    await expect(
      completeInKindCustody(s.deps, ctx, FAMILY, completeBody),
    ).rejects.toMatchObject({
      response: { code: 'contribution_state_conflict' },
    });
    expect(s.prisma.$transaction).not.toHaveBeenCalled();
    expect(JSON.stringify(s.audit.logAwait.mock.calls)).toContain(
      'contribution_state_conflict',
    );
  });
});
