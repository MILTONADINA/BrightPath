import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TranscriptDeliveryController } from './transcript-delivery.controller';
import { TranscriptDeliveryService } from './transcript-delivery.service';
import { RecordTranscriptDeliveryDto } from './dto/transcript-delivery.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { buildTranscriptDeliveryRecord } from './transcript-delivery-record.helper';

/**
 * FR-017 / US-90.9 (BP-BLUEPRINT-0587-001). Delivery is recorded through the real
 * service and controller route; a delivery never becomes an acceptance claim.
 */

const INTENT = '6f1c2a7e-9b1d-4c6e-8a2f-3d4e5f607182';
const REQUEST = '3b9e5d1a-2c4f-4a7b-9d8e-1f2a3b4c5d6e';
const TENANT = 'tenant-A';
const USER = 'registrar-1';

const body = (over: Partial<RecordTranscriptDeliveryDto> = {}) =>
  ({
    intent_id: INTENT,
    purpose_code: ' transfer ',
    recipient_id: 'school-B',
    delivered_at: '2026-11-10T09:00:00.000Z',
    ...over,
  }) as RecordTranscriptDeliveryDto;

function setup(
  opts: {
    request?: { id: string } | null;
    replay?: Record<string, unknown> | null;
    createError?: unknown;
    grant?: { status: string } | null;
    selection?: { purpose_code: string; recipient_id: string } | null;
  } = {},
) {
  const created = {
    id: 'd1',
    request_id: REQUEST,
    purpose_code: 'transfer',
    recipient_id: 'school-B',
    claim: 'delivery_only',
    outcome_status: 'not_evidenced',
  };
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
    // FR-016: a current grant and a matching selection are required for delivery.
    transcript_disclosure_grants: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.grant === undefined ? { status: 'granted' } : opts.grant,
        ),
    },
    transcript_request_selections: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.selection === undefined
            ? { purpose_code: 'transfer', recipient_id: 'school-B' }
            : opts.selection,
        ),
    },
    transcript_delivery_records: {
      create: jest.fn().mockImplementation(() => {
        if (opts.createError) return Promise.reject(opts.createError);
        return Promise.resolve(created);
      }),
    },
  };
  const prisma = {
    transcript_delivery_records: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new TranscriptDeliveryService(
    prisma as never,
    audit as never,
  );
  return { service, prisma, tx, audit, created };
}

describe('FR-017 transcript delivery is delivery-only and atomic', () => {
  it('FR-017 records delivery with claim delivery_only and outcome not_evidenced, audited in the same transaction', async () => {
    const { service, tx, audit, created } = setup();
    const row = await service.recordDelivery(REQUEST, TENANT, USER, body());
    expect(row).toBe(created);
    const data = tx.transcript_delivery_records.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      request_id: REQUEST,
      intent_id: INTENT,
      purpose_code: 'transfer',
      claim: 'delivery_only',
      outcome_status: 'not_evidenced',
      recorded_by: USER,
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        action: 'CREATE',
        resourceType: 'TranscriptDelivery',
        changes: expect.objectContaining({
          claim: 'delivery_only',
          outcome: 'not_evidenced',
        }),
      }),
      { tx: expect.anything() },
    );
  });

  it('FR-017 ignores a client-asserted outcome: the persisted row is never evidenced', async () => {
    const { service, tx } = setup();
    const smuggled = {
      ...body(),
      outcome_status: 'evidenced',
      outcome_evidence_id: 'x',
    };
    await service.recordDelivery(REQUEST, TENANT, USER, smuggled);
    const data = tx.transcript_delivery_records.create.mock.calls[0][0].data;
    expect(data.outcome_status).toBe('not_evidenced');
    expect(data).not.toHaveProperty('outcome_evidence_id');
  });

  it('FR-017 refuses a request outside the caller tenant without inserting or auditing', async () => {
    const { service, tx, audit } = setup({ request: null });
    await expect(
      service.recordDelivery(REQUEST, 'tenant-other', USER, body()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.transcript_delivery_records.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
    expect(tx.transcript_requests.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: REQUEST, tenant_id: 'tenant-other' },
      }),
    );
  });

  it('FR-017 replays the original delivery for the same intent_id without a second insert', async () => {
    const original = {
      request_id: REQUEST,
      purpose_code: 'transfer',
      recipient_id: 'school-B',
      id: 'd1',
    };
    const { service, tx, audit } = setup({ replay: original });
    const row = await service.recordDelivery(REQUEST, TENANT, USER, body());
    expect(row).toBe(original);
    expect(tx.transcript_delivery_records.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-017 refuses reuse of an intent_id for a different delivery', async () => {
    const original = {
      request_id: REQUEST,
      purpose_code: 'scholarship',
      recipient_id: 'school-B',
      id: 'd1',
    };
    const { service } = setup({ replay: original });
    await expect(
      service.recordDelivery(REQUEST, TENANT, USER, body()),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-017 maps a concurrent duplicate intent (P2002) to the winning record', async () => {
    const winner = {
      request_id: REQUEST,
      purpose_code: 'transfer',
      recipient_id: 'school-B',
      id: 'd9',
    };
    const p2002 = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const { service, prisma } = setup({ createError: p2002 });
    prisma.transcript_delivery_records.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    await expect(
      service.recordDelivery(REQUEST, TENANT, USER, body()),
    ).resolves.toBe(winner);
  });

  it('FR-017 route: POST deliveries passes tenant and actor from the authenticated request to the service', async () => {
    const { service } = setup();
    const spy = jest.spyOn(service, 'recordDelivery');
    const controller = new TranscriptDeliveryController(service);
    const req = { user: { tenant_id: TENANT, sub: USER } };
    await controller.recordDelivery(REQUEST, body(), req as never);
    expect(spy).toHaveBeenCalledWith(REQUEST, TENANT, USER, expect.any(Object));
  });
});

describe('BP-BLUEPRINT-0587-001 FR-017 a grant authorizes delivery only, never an acceptance claim', () => {
  const INPUT = {
    request_id: REQUEST,
    purpose_code: 'scholarship',
    recipient_id: 'school-B',
    delivered_at: '2026-11-10T09:00:00.000Z',
  };

  it('BP-BLUEPRINT-0587-001 FR-017 a scholarship delivery without authentic outcome evidence states delivery only and carries no accepted, recognised or relied field', () => {
    const record = buildTranscriptDeliveryRecord(INPUT);
    expect(record.claim).toBe('delivery_only');
    expect(record.outcome).toEqual({ status: 'not_evidenced' });
    expect(Object.keys(record).sort()).toEqual([
      'claim',
      'delivery',
      'outcome',
      'purpose_code',
      'recipient_id',
      'request_id',
    ]);
    expect(JSON.stringify(record)).not.toMatch(
      /accept|recogni[sz]|reli(ed|ance)/i,
    );
  });

  it('BP-BLUEPRINT-0587-001 FR-017 only separate authentic evidence upgrades the outcome, and the delivery claim itself stays delivery_only', () => {
    const record = buildTranscriptDeliveryRecord({
      ...INPUT,
      outcome: {
        evidence_id: 'ev-1',
        source: 'verified_callback',
        observed_at: '2026-11-12T00:00:00.000Z',
      },
    });
    expect(record.outcome).toEqual({
      status: 'evidenced',
      evidence_id: 'ev-1',
      observed_at: '2026-11-12T00:00:00.000Z',
    });
    expect(record.claim).toBe('delivery_only');
    expect(() =>
      buildTranscriptDeliveryRecord({
        ...INPUT,
        outcome: {
          evidence_id: '  ',
          source: 'verified_callback',
          observed_at: '2026-11-12T00:00:00.000Z',
        },
      }),
    ).toThrow(/evidence_id is required/);
  });

  it('BP-BLUEPRINT-0587-001 FR-017 the delivery route DTO rejects a client-supplied outcome, acceptance or claim field', async () => {
    const forged = plainToInstance(RecordTranscriptDeliveryDto, {
      ...body(),
      outcome_status: 'evidenced',
      claim: 'accepted',
    });
    const errors = await validate(forged, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual([
      'claim',
      'outcome_status',
    ]);
  });

  it('BP-BLUEPRINT-0587-001 FR-017 a delivery with no current grant for the recipient is refused and nothing is recorded as delivered', async () => {
    const { service, tx, audit } = setup({ grant: null });
    await expect(
      service.recordDelivery(REQUEST, TENANT, USER, body()),
    ).rejects.toMatchObject({
      response: { code: 'DISCLOSURE.NOT_AUTHORIZED' },
    });
    expect(tx.transcript_delivery_records.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });
});
