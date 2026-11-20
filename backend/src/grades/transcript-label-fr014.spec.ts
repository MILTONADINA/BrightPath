import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { TranscriptLabelController } from './transcript-label.controller';
import { TranscriptLabelService } from './transcript-label.service';
import { RecordTranscriptLabelDto } from './dto/transcript-label.dto';
import { labelTranscript } from './transcript-labels.helper';

/**
 * FR-014 / US-90.8 (BP-BLUEPRINT-0586-001). The label rules are exercised through the
 * real service and controller route; the write, intent replay and audit go through
 * the Prisma/audit doubles below.
 */

const INTENT = '9a4b7c1d-3e2f-4a5b-8c6d-7e8f9a0b1c2d';
const REQUEST = '5c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f';
const TENANT = 'tenant-A';
const USER = 'registrar-1';

const RESULTS = [
  { course_code: 'MAT101', state: 'released' as const },
  { course_code: 'PHY102', state: 'pending' as const },
  { course_code: 'CHM103', state: 'appealed' as const },
  { course_code: 'BIO104', state: 'omitted' as const },
];

const body = (
  over: Partial<RecordTranscriptLabelDto> = {},
): RecordTranscriptLabelDto =>
  ({
    intent_id: INTENT,
    scope: 'interim',
    authenticity: 'unofficial',
    as_of: '2026-11-10T00:00:00.000Z',
    completeness_rule_satisfied: false,
    results: RESULTS,
    ...over,
  }) as RecordTranscriptLabelDto;

function setup(
  opts: {
    request?: { id: string } | null;
    replay?: Record<string, unknown> | null;
  } = {},
) {
  const created = { id: 'l1', request_id: REQUEST, scope: 'interim' };
  const tx = {
    // ADR-006: the school predicate reads the caller's staff rows (tenant-wide here).
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'registrar', organization_id: null }]),
    },
    transcript_requests: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.request === undefined ? { id: REQUEST } : opts.request,
        ),
    },
    transcript_label_records: {
      create: jest.fn().mockResolvedValue(created),
    },
  };
  const prisma = {
    transcript_label_records: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new TranscriptLabelService(prisma as never, audit as never);
  return { service, prisma, tx, audit, created };
}

describe('FR-014 transcript scope and authenticity labels are applied in the write path', () => {
  it('FR-014 persists an interim unofficial label set with pending, appealed and omitted results, audited in the same transaction', async () => {
    const { service, tx, audit, created } = setup();
    const row = await service.recordLabels(REQUEST, TENANT, USER, body());
    expect(row).toBe(created);
    const data = tx.transcript_label_records.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      request_id: REQUEST,
      intent_id: INTENT,
      scope: 'interim',
      authenticity: 'unofficial',
      completeness_rule_satisfied: false,
      pending_results: ['PHY102'],
      appealed_results: ['CHM103'],
      omitted_results: ['BIO104'],
      recorded_by: USER,
    });
    expect(data.as_of).toEqual(new Date('2026-11-10T00:00:00.000Z'));
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        action: 'CREATE',
        resourceType: 'TranscriptLabel',
        changes: expect.objectContaining({
          scope: 'interim',
          authenticity: 'unofficial',
          pending: 1,
          appealed: 1,
          omitted: 1,
        }),
      }),
      { tx: expect.anything() },
    );
  });

  it('FR-014 refuses a final transcript whose completeness rule is not satisfied, without writing', async () => {
    const { service, tx, audit } = setup();
    const error = await service
      .recordLabels(
        REQUEST,
        TENANT,
        USER,
        body({
          scope: 'final',
          as_of: null,
          completeness_rule_satisfied: false,
        }),
      )
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      {
        code: 'TRANSCRIPT.SCOPE.FINAL_NOT_PERMITTED',
      },
    );
    expect(tx.transcript_label_records.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-014 refuses an interim transcript without an exact as-of boundary', async () => {
    const { service, tx } = setup();
    const error = await service
      .recordLabels(REQUEST, TENANT, USER, body({ as_of: null }))
      .catch((e: unknown) => e);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      {
        code: 'TRANSCRIPT.SCOPE.AS_OF_REQUIRED',
      },
    );
    expect(tx.transcript_label_records.create).not.toHaveBeenCalled();
  });

  it('FR-014 refuses an official label because no issuance reference exists yet (FR-015), without writing', async () => {
    const { service, tx } = setup();
    const error = await service
      .recordLabels(REQUEST, TENANT, USER, body({ authenticity: 'official' }))
      .catch((e: unknown) => e);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      {
        code: 'TRANSCRIPT.AUTHENTICITY.ISSUANCE_REQUIRED',
      },
    );
    expect(tx.transcript_label_records.create).not.toHaveBeenCalled();
  });

  it('FR-014 refuses a request outside the caller tenant without writing', async () => {
    const { service, tx, audit } = setup({ request: null });
    await expect(
      service.recordLabels(REQUEST, 'tenant-other', USER, body()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.transcript_label_records.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-014 replays the stored label record for the same intent_id without a second insert', async () => {
    const original = {
      id: 'l1',
      request_id: REQUEST,
      scope: 'interim',
      authenticity: 'unofficial',
    };
    const { service, tx, audit } = setup({ replay: original });
    const row = await service.recordLabels(REQUEST, TENANT, USER, body());
    expect(row).toBe(original);
    expect(tx.transcript_label_records.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-014 refuses reuse of an intent_id for different labels', async () => {
    const original = {
      id: 'l1',
      request_id: REQUEST,
      scope: 'final',
      authenticity: 'unofficial',
    };
    const { service, tx } = setup({ replay: original });
    await expect(
      service.recordLabels(REQUEST, TENANT, USER, body()),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.transcript_label_records.create).not.toHaveBeenCalled();
  });

  it('FR-014 route: the controller passes the caller tenant and user to the service', async () => {
    const recordLabels = jest.fn().mockResolvedValue({ id: 'l1' });
    const controller = new TranscriptLabelController({
      recordLabels,
    } as never);
    const req = { user: { sub: USER, tenant_id: TENANT } };
    await controller.recordLabels(REQUEST, body(), req as never);
    expect(recordLabels).toHaveBeenCalledWith(REQUEST, TENANT, USER, body());
  });
});

describe('BP-BLUEPRINT-0586-001 FR-014 scope and authenticity are independent labels', () => {
  const ISSUANCE = { issuance_id: 'iss-1', key_id: 'key-1' };
  const label = (
    over: Partial<Parameters<typeof labelTranscript>[0]>,
  ): ReturnType<typeof labelTranscript> =>
    labelTranscript({
      scope: 'interim',
      authenticity: 'unofficial',
      as_of: '2026-11-10T00:00:00.000Z',
      completeness_rule_satisfied: false,
      results: RESULTS,
      ...over,
    });

  it('BP-BLUEPRINT-0586-001 FR-014 all four scope/authenticity combinations are labelled, and only official carries an issuance reference', () => {
    const interimUnofficial = label({});
    const finalUnofficial = label({
      scope: 'final',
      as_of: null,
      completeness_rule_satisfied: true,
    });
    const interimOfficial = label({
      authenticity: 'official',
      issuance: ISSUANCE,
    });
    const finalOfficial = label({
      scope: 'final',
      as_of: null,
      completeness_rule_satisfied: true,
      authenticity: 'official',
      issuance: ISSUANCE,
    });
    expect(
      [interimUnofficial, finalUnofficial, interimOfficial, finalOfficial].map(
        (l) => [l.scope, l.authenticity, l.issuance_reference],
      ),
    ).toEqual([
      ['interim', 'unofficial', null],
      ['final', 'unofficial', null],
      ['interim', 'official', ISSUANCE],
      ['final', 'official', ISSUANCE],
    ]);
  });

  it('BP-BLUEPRINT-0586-001 FR-014 an official interim transcript states its as-of boundary and lists pending, appealed and omitted results', () => {
    const labels = label({ authenticity: 'official', issuance: ISSUANCE });
    expect(labels.as_of).toBe('2026-11-10T00:00:00.000Z');
    expect(labels.pending_results).toEqual(['PHY102']);
    expect(labels.appealed_results).toEqual(['CHM103']);
    expect(labels.omitted_results).toEqual(['BIO104']);
  });

  it('BP-BLUEPRINT-0586-001 FR-014 an unofficial projection that presents an issuer seal is refused, and completeness never supplies authenticity', () => {
    expect(() => label({ issuance: ISSUANCE })).toThrow(
      expect.objectContaining({
        code: 'TRANSCRIPT.AUTHENTICITY.SEAL_ON_UNOFFICIAL',
      }),
    );
    expect(() =>
      label({
        scope: 'final',
        as_of: null,
        completeness_rule_satisfied: true,
        authenticity: 'official',
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'TRANSCRIPT.AUTHENTICITY.ISSUANCE_REQUIRED',
      }),
    );
  });

  it('BP-BLUEPRINT-0586-001 FR-014 the write path stores a final unofficial label with no as-of and no pending lists once completeness holds', async () => {
    const { service, tx } = setup();
    await service.recordLabels(
      REQUEST,
      TENANT,
      USER,
      body({
        scope: 'final',
        as_of: null,
        completeness_rule_satisfied: true,
        results: [{ course_code: 'MAT101', state: 'released' }],
      }),
    );
    expect(
      tx.transcript_label_records.create.mock.calls[0][0].data,
    ).toMatchObject({
      scope: 'final',
      authenticity: 'unofficial',
      as_of: null,
      pending_results: [],
      appealed_results: [],
      omitted_results: [],
    });
  });
});

describe('BP-BLUEPRINT-0586-001 US-90.8 every interim/final and official/unofficial combination is labelled independently', () => {
  it('BP-BLUEPRINT-0586-001 US-90.8 the label of each of the four combinations follows only its own scope and authenticity, with as-of and result lists shown only while interim', () => {
    const issuance = { issuance_id: 'iss-9', key_id: 'key-9' };
    const combos: Array<['interim' | 'final', 'official' | 'unofficial']> = [
      ['interim', 'unofficial'],
      ['interim', 'official'],
      ['final', 'unofficial'],
      ['final', 'official'],
    ];
    const labels = combos.map(([scope, authenticity]) =>
      labelTranscript({
        scope,
        authenticity,
        as_of: scope === 'interim' ? '2026-11-10T00:00:00.000Z' : null,
        completeness_rule_satisfied: scope === 'final',
        results: scope === 'final' ? [] : RESULTS,
        ...(authenticity === 'official' ? { issuance } : {}),
      }),
    );
    expect(labels.map((l) => [l.scope, l.authenticity])).toEqual(combos);
    // No completeness state implies authenticity: final+unofficial has no issuance.
    expect(labels[2].issuance_reference).toBeNull();
    // No seal implies all results are final: interim+official still lists open results.
    expect(labels[1].issuance_reference).toEqual(issuance);
    expect(labels[1].pending_results).toEqual(['PHY102']);
    expect(labels[1].appealed_results).toEqual(['CHM103']);
    expect(labels[1].omitted_results).toEqual(['BIO104']);
    expect(labels[1].as_of).toBe('2026-11-10T00:00:00.000Z');
    expect(labels[3]).toMatchObject({ pending_results: [], as_of: null });
  });
});
