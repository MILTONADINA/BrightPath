import { ConflictException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import {
  completeInKindCustody,
  type CustodyContext,
} from './alumni-contribution-custody.helper';
import { correctInKindAcceptance } from './alumni-contribution-correction.helper';
import {
  CompleteInKindDto,
  CorrectInKindDto,
} from './dto/alumni-contribution-custody.dto';

// Spec: features/feature-44-alumni-contribution-model.md (FR-008, US-44.4, BP-BLUEPRINT-0699-001).
const TENANT = 'tenant-1';
const ORG = 'org-1';
const FAMILY = '33333333-3333-4333-8333-333333333333';
const ALUMNUS = '11111111-1111-4111-8111-111111111111';
const POLICY = '44444444-4444-4444-8444-444444444444';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const VERSION = '22222222-2222-4222-8222-222222222222';

const ctx: CustodyContext = {
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: false, organizationIds: [ORG] },
};

function makeDeps(
  family: Record<string, unknown> | null = {
    id: FAMILY,
    state: 'ACCEPTED',
    alumni_id: ALUMNUS,
    leaf_organization_id: ORG,
  },
  latestAcceptance: Record<string, unknown> | null = {
    version_no: 1,
    valuation_policy_version_id: POLICY,
  },
) {
  const tx = {
    alumni_contribution_families: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    alumni_contribution_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 't-1', version_no: 1 }),
    },
    in_kind_custody_completions: {
      create: jest.fn().mockResolvedValue({
        id: 'completion-1',
        acceptance_version_no: 1,
        custody_outcome: 'received',
      }),
    },
    in_kind_acceptance_versions: {
      create: jest.fn(async (args: { data: Record<string, unknown> }) => ({
        id: 'accept-2',
        version_no: args.data.version_no,
        custody_outcome: args.data.custody_outcome,
        corrects_version_no: args.data.corrects_version_no,
      })),
    },
  };
  const prisma = {
    alumni_contribution_families: {
      findFirst: jest.fn().mockResolvedValue(family),
      updateMany: tx.alumni_contribution_families.updateMany,
    },
    alumni_contribution_transitions: tx.alumni_contribution_transitions,
    in_kind_custody_completions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: tx.in_kind_custody_completions.create,
    },
    in_kind_acceptance_versions: {
      // A replay lookup carries intent_id; the latest-version lookup does not.
      findFirst: jest.fn(async (args: { where: Record<string, unknown> }) =>
        'intent_id' in args.where ? null : latestAcceptance,
      ),
      create: tx.in_kind_acceptance_versions.create,
    },
    $transaction: jest.fn(async (cb: (t: unknown) => unknown) => cb(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  // FR-003: every transition re-checks the current relationship version.
  const ports = {
    relationshipFacts: jest.fn(async (_tenant: string, id: string) =>
      id === VERSION
        ? { alumnus_id: ALUMNUS, status: 'current' as const }
        : null,
    ),
  };
  return {
    deps: {
      prisma: prisma as unknown as PrismaService,
      audit: audit as unknown as AuditService,
      ports,
    },
    prisma,
    tx,
    audit,
  };
}

const completeBody = {
  intent_id: 'complete-1',
  evidence_reference: 'receipt-scan-42',
  custody_outcome: 'received',
  relationship_version_id: VERSION,
} as CompleteInKindDto;

const correctBody = {
  intent_id: 'correct-1',
  reason: 'Two laptops were not delivered',
  custody_outcome: 'partially_received',
  relationship_version_id: VERSION,
} as CorrectInKindDto;

describe('alumni in-kind custody (FR-008, US-44.4)', () => {
  it('FR-008 completion needs its own evidence and moves ACCEPTED to CUSTODY_CONFIRMED by compare-and-swap', async () => {
    const { deps, prisma, tx, audit } = makeDeps();
    const result = await completeInKindCustody(deps, ctx, FAMILY, completeBody);
    expect(result).toMatchObject({
      id: FAMILY,
      state: 'CUSTODY_CONFIRMED',
      acceptance_version: 1,
      custody_outcome: 'received',
    });
    expect(tx.alumni_contribution_families.updateMany).toHaveBeenCalledWith({
      where: {
        id: FAMILY,
        tenant_id: TENANT,
        leaf_organization_id: ORG,
        state: 'ACCEPTED',
      },
      data: { state: 'CUSTODY_CONFIRMED' },
    });
    expect(
      tx.in_kind_custody_completions.create.mock.calls[0][0].data,
    ).toMatchObject({
      evidence_reference: 'receipt-scan-42',
      acceptance_version_no: 1,
      custody_outcome: 'received',
    });
    // FR-003: the re-checked relationship version is recorded on the transition.
    expect(
      tx.alumni_contribution_transitions.create.mock.calls[0][0].data,
    ).toMatchObject({ relationship_version_id: VERSION });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(audit.logAwait.mock.calls[0][1]).toHaveProperty('tx');
  });

  it('FR-008 completion refuses a not_received outcome: custody was not confirmed', async () => {
    const dto = plainToInstance(CompleteInKindDto, {
      ...completeBody,
      custody_outcome: 'not_received',
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('custody_outcome');
  });

  it('FR-008 completion of an offer with no acceptance version is refused and writes nothing', async () => {
    const { deps, prisma } = makeDeps(
      {
        id: FAMILY,
        state: 'ACCEPTED',
        alumni_id: ALUMNUS,
        leaf_organization_id: ORG,
      },
      null,
    );
    await expect(
      completeInKindCustody(deps, ctx, FAMILY, completeBody),
    ).rejects.toMatchObject({
      response: { code: 'contribution_state_conflict' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-008 completion replays the original record for the same intent without a second write', async () => {
    const { deps, prisma } = makeDeps();
    prisma.in_kind_custody_completions.findFirst.mockResolvedValue({
      id: 'completion-1',
      contribution_family_id: FAMILY,
      acceptance_version_no: 1,
      custody_outcome: 'received',
    });
    await expect(
      completeInKindCustody(deps, ctx, FAMILY, completeBody),
    ).resolves.toMatchObject({
      completion_id: 'completion-1',
      state: 'CUSTODY_CONFIRMED',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-008 a correction appends a linked version, keeps the original policy and records the actual custody', async () => {
    const { deps, prisma, tx, audit } = makeDeps({
      id: FAMILY,
      state: 'CUSTODY_CONFIRMED',
      alumni_id: ALUMNUS,
      leaf_organization_id: ORG,
    });
    const result = await correctInKindAcceptance(
      deps,
      ctx,
      FAMILY,
      correctBody,
    );
    expect(result).toMatchObject({
      id: FAMILY,
      acceptance_version: 2,
      corrects_version: 1,
      state: 'CORRECTED',
      custody_outcome: 'partially_received',
    });
    const appended =
      tx.in_kind_acceptance_versions.create.mock.calls[0][0].data;
    expect(appended).toMatchObject({
      version_no: 2,
      corrects_version_no: 1,
      valuation_policy_version_id: POLICY,
      custody_outcome: 'partially_received',
      correction_reason: 'Two laptops were not delivered',
    });
    // The original acceptance row is never updated: only the family moves.
    expect(tx.alumni_contribution_families.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(audit.logAwait.mock.calls[0][1]).toHaveProperty('tx');
  });

  it('FR-008 a correction of an offer that was never accepted is refused as a state conflict', async () => {
    const { deps, prisma, audit } = makeDeps({
      id: FAMILY,
      state: 'OFFERED',
      alumni_id: ALUMNUS,
      leaf_organization_id: ORG,
    });
    await expect(
      correctInKindAcceptance(deps, ctx, FAMILY, correctBody),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(JSON.stringify(audit.logAwait.mock.calls)).toContain(
      'contribution_state_conflict',
    );
  });

  it('FR-008 a correction is refused with tax treatment or a receipt flag through the whitelist', async () => {
    const dto = plainToInstance(CorrectInKindDto, {
      ...correctBody,
      tax_deductible: true,
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(
      errors.some(
        (e) =>
          e.property === 'tax_deductible' &&
          e.constraints?.whitelistValidation !== undefined,
      ),
    ).toBe(true);
  });

  it('FR-008 a record outside the caller school answers 404 before any write', async () => {
    const { deps, prisma } = makeDeps(null);
    await expect(
      correctInKindAcceptance(deps, ctx, FAMILY, correctBody),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
