/**
 * FR-005 (BP-BLUEPRINT-0458-001): BrightPath never auto-posts an external
 * ledger entry and never imports an authoritative exam or identity result by
 * name or text match. POST /exchange/imports is deny-by-default, refuses every
 * import in release 1 (O-74-3), reads mappings only inside tenant + school,
 * persists nothing authoritative and audits each refusal without payload.
 */
import * as capabilities from './capabilities/provider-data-exchange.capabilities';
import { ErrorCode } from './errors/error-codes';
import * as orgGuard from './organization-tenant-guard';
import { ProviderDataExchangeImportService } from '../export/provider-data-exchange-import.service';
import { importDigest } from '../export/provider-data-exchange-import.helper';
import type { ProviderDataExchangeImportDto } from '../export/dto/provider-data-exchange-import.dto';

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const L1 = '44444444-4444-4444-8444-444444444444';
const L2 = '55555555-5555-4555-8555-555555555555';
const INTENT = '66666666-6666-4666-8666-666666666666';

const mapping = (internal: string, external: string) => ({
  internal_id: internal,
  external_id: external,
  connection: 'knec-results',
  effective_from: new Date('2026-01-01T00:00:00Z'),
  effective_to: null,
  provenance: 'registry-extract-2026',
});

function prismaWith(rows: unknown[], prior: unknown = null): any {
  return {
    identifier_mappings: { findMany: jest.fn().mockResolvedValue(rows) },
    audit_logs: {
      findFirst: jest.fn().mockResolvedValue(prior),
      create: jest.fn().mockResolvedValue({}),
    },
    students: { findMany: jest.fn(), update: jest.fn(), create: jest.fn() },
    grades: { create: jest.fn(), upsert: jest.fn() },
    ledger_entries: { create: jest.fn() },
  };
}

function dto(
  over: Partial<ProviderDataExchangeImportDto> = {},
): ProviderDataExchangeImportDto {
  return {
    intent_id: INTENT,
    connection: 'knec-results',
    kind: 'exam_result',
    records: [
      {
        match_basis: 'verified_identifier',
        external_id: 'KNEC-001',
        record_date: '2026-03-14',
        values: { mean_grade: 'A' },
      },
    ],
    ...over,
  };
}

describe('BP-BLUEPRINT-0458-001 FR-005 inbound import refusal', () => {
  beforeEach(() => {
    jest
      .spyOn(orgGuard, 'resolveActorCapabilityOrganizationId')
      .mockResolvedValue(ORG);
  });
  afterEach(() => jest.restoreAllMocks());

  it('is deny-by-default: without exchange.import.create nothing is read or audited', async () => {
    const prisma = prismaWith([]);
    await expect(
      new ProviderDataExchangeImportService(prisma).importResults(
        ACTOR,
        T,
        ['admin', 'principal'],
        dto(),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'CAPABILITY_REQUIRED' }),
    });
    expect(prisma.identifier_mappings.findMany).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  describe('with the capability granted', () => {
    beforeEach(() => {
      jest
        .spyOn(capabilities, 'assertProviderDataExchangeCapability')
        .mockImplementation(() => undefined);
    });

    it('refuses a name-keyed record with AMBIGUOUS_IDENTITY and never searches learners by name', async () => {
      const prisma = prismaWith([]);
      await expect(
        new ProviderDataExchangeImportService(prisma).importResults(
          ACTOR,
          T,
          ['admin'],
          dto({
            records: [
              {
                match_basis: 'name',
                subject_reference: 'Jane Doe',
                record_date: '2026-03-14',
                values: { mean_grade: 'A' },
              },
            ],
          }),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.AMBIGUOUS_IDENTITY });
      expect(prisma.students.findMany).not.toHaveBeenCalled();
      expect(prisma.identifier_mappings.findMany).not.toHaveBeenCalled();
    });

    it('refuses an identifier that maps to two learners with AMBIGUOUS_IDENTITY', async () => {
      const prisma = prismaWith([
        mapping(L1, 'KNEC-001'),
        mapping(L2, 'KNEC-001'),
      ]);
      await expect(
        new ProviderDataExchangeImportService(prisma).importResults(
          ACTOR,
          T,
          ['admin'],
          dto(),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.AMBIGUOUS_IDENTITY });
    });

    it('refuses even an exact verified match with INTEGRATION_CANDIDATE_NOT_ADMITTED and persists nothing', async () => {
      const prisma = prismaWith([mapping(L1, 'KNEC-001')]);
      const error = await new ProviderDataExchangeImportService(prisma)
        .importResults(ACTOR, T, ['admin'], dto())
        .catch((e: unknown) => e);
      expect(error).toMatchObject({
        code: ErrorCode.INTEGRATION_CANDIDATE_NOT_ADMITTED,
      });
      expect((error as any).details).toMatchObject({ persisted: false });
      expect(prisma.grades.create).not.toHaveBeenCalled();
      expect(prisma.grades.upsert).not.toHaveBeenCalled();
      expect(prisma.students.update).not.toHaveBeenCalled();
    });

    it('never auto-posts a ledger entry, even on an exact identifier match', async () => {
      const prisma = prismaWith([mapping(L1, 'KNEC-001')]);
      const error = await new ProviderDataExchangeImportService(prisma)
        .importResults(ACTOR, T, ['admin'], dto({ kind: 'ledger_entry' }))
        .catch((e: unknown) => e);
      expect(error).toMatchObject({
        code: ErrorCode.INTEGRATION_CANDIDATE_NOT_ADMITTED,
      });
      expect((error as any).details.corrections[0].reason).toBe(
        'ledger_entry_never_auto_posted',
      );
      expect(prisma.ledger_entries.create).not.toHaveBeenCalled();
    });

    it('reads mappings only inside tenant and school and only on the record date', async () => {
      const prisma = prismaWith([
        {
          ...mapping(L1, 'KNEC-001'),
          effective_to: new Date('2026-02-01T00:00:00Z'),
        },
      ]);
      await expect(
        new ProviderDataExchangeImportService(prisma).importResults(
          ACTOR,
          T,
          ['admin'],
          dto(),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_MAPPING_REQUIRED });
      expect(
        prisma.identifier_mappings.findMany.mock.calls[0][0].where,
      ).toMatchObject({
        tenant_id: T,
        organization_id: ORG,
        connection: 'knec-results',
      });
    });

    it('replays a refused intent without a second audit fact', async () => {
      const original = dto();
      const prisma = prismaWith([], {
        changes: {
          code: ErrorCode.AMBIGUOUS_IDENTITY,
          request_digest: importDigest(original),
          corrections: '[]',
        },
      });
      await expect(
        new ProviderDataExchangeImportService(prisma).importResults(
          ACTOR,
          T,
          ['admin'],
          original,
        ),
      ).rejects.toMatchObject({ code: ErrorCode.AMBIGUOUS_IDENTITY });
      expect(prisma.audit_logs.create).not.toHaveBeenCalled();
      expect(prisma.audit_logs.findFirst.mock.calls[0][0].where).toMatchObject({
        tenant_id: T,
        school_id: ORG,
        resource_id: INTENT,
      });
    });
  });
});
