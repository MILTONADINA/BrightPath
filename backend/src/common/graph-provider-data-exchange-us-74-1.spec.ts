/**
 * US-74.1 (BP-BLUEPRINT-0457-AC-001): an expired regulator schema or a wrong
 * identifier mapping is refused before transmission with a typed correction;
 * no success receipt is created and nothing is reported as submitted.
 */
import { ConflictException } from '@nestjs/common';
import * as capabilities from './capabilities/provider-data-exchange.capabilities';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import * as orgGuard from './organization-tenant-guard';
import * as tz from './tenant-timezone.util';
import { EXCHANGE_EVIDENCE_KEYS } from './graph-provider-data-exchange-policy-helper';
import { ProviderDataExchangeSubmissionService } from '../export/provider-data-exchange-submission.service';
import { ProviderDataExchangeSubmitDto } from '../export/dto/provider-data-exchange.dto';

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const L1 = '44444444-4444-4444-8444-444444444444';
const L2 = '55555555-5555-4555-8555-555555555555';
const INTENT = '66666666-6666-4666-8666-666666666666';

const fullEvidence = Object.fromEntries(
  EXCHANGE_EVIDENCE_KEYS.map((k) => [k, `ev:${k}`]),
);
const day = (s: string) => new Date(`${s}T00:00:00.000Z`);

function makePrisma(
  over: {
    schemaTo?: string | null;
    evidence?: object;
    mappings?: object[];
  } = {},
) {
  const created: any[] = [];
  const prisma: any = {
    exchange_connections: {
      findUnique: jest
        .fn()
        .mockResolvedValue({
          connection: 'moe-returns',
          kind: 'government_exam',
          evidence: over.evidence ?? fullEvidence,
        }),
    },
    exchange_schema_versions: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'sv1',
        connection: 'moe-returns',
        version: '2025-A',
        status: 'active',
        effective_from: day('2025-01-01'),
        effective_to:
          over.schemaTo === undefined
            ? null
            : over.schemaTo === null
              ? null
              : day(over.schemaTo),
      }),
    },
    identifier_mappings: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          over.mappings ?? [
            {
              internal_id: L1,
              external_id: 'EXT-1',
              connection: 'moe-returns',
              effective_from: day('2026-01-01'),
              effective_to: null,
              provenance: 'registry',
            },
          ],
        ),
    },
    exchange_submissions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(({ data }) => {
        const row = {
          id: 'sub1',
          created_at: new Date('2026-11-10T00:00:00Z'),
          ...data,
        };
        created.push(row);
        return Promise.resolve(row);
      }),
    },
    exchange_receipts: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  prisma.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(prisma));
  return { prisma, created };
}

const dto = (
  o: Partial<ProviderDataExchangeSubmitDto> = {},
): ProviderDataExchangeSubmitDto => ({
  intent_id: INTENT,
  connection: 'moe-returns',
  schema_version: '2025-A',
  purpose: 'statutory_return',
  records: [
    { internal_id: L1, record_date: '2026-03-14', values: { score: 71 } },
  ],
  ...o,
});

async function refusal(p: Promise<unknown>): Promise<DomainException> {
  try {
    await p;
  } catch (e) {
    return e as DomainException;
  }
  throw new Error('expected a refusal');
}

describe('US-74.1 versioned regulator and accounting exchange', () => {
  beforeEach(() => {
    jest
      .spyOn(capabilities, 'assertProviderDataExchangeCapability')
      .mockImplementation(() => undefined);
    jest
      .spyOn(orgGuard, 'resolveActorCapabilityOrganizationId')
      .mockResolvedValue(ORG);
    jest.spyOn(tz, 'resolveTenantLocalDate').mockResolvedValue('2026-11-10');
  });
  afterEach(() => jest.restoreAllMocks());

  it('BP-BLUEPRINT-0457-AC-001 expired schema version is refused before transmission with a typed correction', async () => {
    const { prisma, created } = makePrisma({ schemaTo: '2025-12-31' });
    const svc = new ProviderDataExchangeSubmissionService(prisma);
    const err = await refusal(svc.submit(ACTOR, T, ['admin'], dto()));
    expect(err).toBeInstanceOf(DomainException);
    expect(err.code).toBe(ErrorCode.SCHEMA_VERSION_EXPIRED);
    expect(err.details).toMatchObject({
      submission_id: 'sub1',
      corrections: [
        { field: 'schema_version', reason: 'expired', schemaVersion: '2025-A' },
      ],
    });
    expect(created).toHaveLength(1);
    expect(created[0].status).toBe('refused');
    expect(created[0].accepted_count).toBe(0);
    expect(prisma.exchange_receipts.create).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'exchange.submission.refused',
      status: 'denied',
      tenant_id: T,
      school_id: ORG,
    });
    // The audit fact names no record value.
    expect(
      JSON.stringify(prisma.audit_logs.create.mock.calls[0][0].data),
    ).not.toContain('71');
  });

  it('a wrong (non-effective) identifier mapping is refused with IDENTIFIER_MAPPING_NOT_EFFECTIVE', async () => {
    const { prisma, created } = makePrisma();
    const svc = new ProviderDataExchangeSubmissionService(prisma);
    const err = await refusal(
      svc.submit(
        ACTOR,
        T,
        ['admin'],
        dto({
          records: [{ internal_id: L1, record_date: '2025-06-01', values: {} }],
        }),
      ),
    );
    expect(err.code).toBe(ErrorCode.IDENTIFIER_MAPPING_NOT_EFFECTIVE);
    expect(created[0].status).toBe('refused');
    expect(
      prisma.identifier_mappings.findMany.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: T, organization_id: ORG });
  });

  it('a candidate connection (missing evidence) is never admitted', async () => {
    const { prisma } = makePrisma({ evidence: {} });
    const err = await refusal(
      new ProviderDataExchangeSubmissionService(prisma).submit(
        ACTOR,
        T,
        ['admin'],
        dto(),
      ),
    );
    expect(err.code).toBe(ErrorCode.INTEGRATION_CANDIDATE_NOT_ADMITTED);
  });

  it('an admitted submission is pending (never "submitted") and declares a partial batch', async () => {
    const { prisma, created } = makePrisma();
    const view: any = await new ProviderDataExchangeSubmissionService(
      prisma,
    ).submit(
      ACTOR,
      T,
      ['admin'],
      dto({
        records: [
          { internal_id: L1, record_date: '2026-03-14', values: {} },
          { internal_id: L2, record_date: '2026-03-14', values: {} },
        ],
      }),
    );
    expect(view.status).toBe('pending');
    expect(view.is_partial).toBe(true);
    expect(view.accepted_count).toBe(1);
    expect(created[0].corrections).toEqual([
      expect.objectContaining({
        internalId: L2,
        code: ErrorCode.IDENTIFIER_MAPPING_NOT_EFFECTIVE,
      }),
    ]);
  });

  it('a replayed refused intent answers the same refusal without a second row', async () => {
    const { prisma, created } = makePrisma({ schemaTo: '2025-12-31' });
    const svc = new ProviderDataExchangeSubmissionService(prisma);
    const first = await refusal(svc.submit(ACTOR, T, ['admin'], dto()));
    prisma.exchange_submissions.findFirst.mockResolvedValueOnce(created[0]);
    const second = await refusal(svc.submit(ACTOR, T, ['admin'], dto()));
    expect(second.code).toBe(first.code);
    expect(prisma.exchange_submissions.create).toHaveBeenCalledTimes(1);
  });

  it('a reused intent with different content is the idempotency conflict', async () => {
    const { prisma } = makePrisma();
    prisma.exchange_submissions.findFirst.mockResolvedValueOnce({
      id: 'old',
      payload_digest: 'f'.repeat(64),
      status: 'pending',
    });
    await expect(
      new ProviderDataExchangeSubmissionService(prisma).submit(
        ACTOR,
        T,
        ['admin'],
        dto(),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("another tenant's or school's submission answers 404", async () => {
    const { prisma } = makePrisma();
    const err = await refusal(
      new ProviderDataExchangeSubmissionService(prisma).get(
        ACTOR,
        T,
        ['admin'],
        'sub-x',
      ),
    );
    expect(err.code).toBe(ErrorCode.EXCHANGE_SUBMISSION_NOT_FOUND);
    expect(
      prisma.exchange_submissions.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'sub-x', tenant_id: T, organization_id: ORG });
  });
});
