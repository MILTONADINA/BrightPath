import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { TranscriptDisclosureController } from './transcript-disclosure.controller';
import { TranscriptDisclosureService } from './transcript-disclosure.service';
import { TranscriptDeliveryService } from './transcript-delivery.service';
import {
  RecordDisclosureGrantDto,
  SelectTranscriptRequestDto,
} from './dto/transcript-disclosure.dto';
import { RecordTranscriptDeliveryDto } from './dto/transcript-delivery.dto';

/**
 * FR-016 / US-90.9 (BP-BLUEPRINT-0587-001) and FR-022 (BP-BLUEPRINT-0589-001).
 * Disclosure authority is checked for the exact purpose and recipient, the selection is
 * re-authorized when the recipient changes, and a withdrawn grant refuses new disclosure.
 */

const REQUEST = '5c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f';
const STUDENT = '6d2e3f4a-5b6c-4d7e-9f80-a1b2c3d4e5f6';
const TENANT = 'tenant-A';
const USER = 'registrar-1';
const SELECT_INTENT = '7e3f4a5b-6c7d-4e8f-8a91-b2c3d4e5f607';
const GRANT_INTENT = '8f4a5b6c-7d8e-4f90-9ba2-c3d4e5f60718';
const DELIVERY_INTENT = '9a5b6c7d-8e9f-4a01-8cb3-d4e5f6071829';

interface Fixture {
  request?: { id: string; student_id: string } | null;
  student?: { id: string } | null;
  grant?: { status: string } | null;
  selection?: { purpose_code: string; recipient_id: string } | null;
  replay?: Record<string, unknown> | null;
}

function fixtures(opts: Fixture = {}) {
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
          opts.request === undefined
            ? { id: REQUEST, student_id: STUDENT }
            : opts.request,
        ),
    },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.student === undefined ? { id: STUDENT } : opts.student,
        ),
    },
    transcript_disclosure_grants: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.grant === undefined ? { status: 'granted' } : opts.grant,
        ),
      create: jest.fn().mockResolvedValue({ id: 'g1', status: 'granted' }),
    },
    transcript_request_selections: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.selection === undefined
            ? { purpose_code: 'transfer', recipient_id: 'school-B' }
            : opts.selection,
        ),
      create: jest.fn().mockResolvedValue({ id: 's1' }),
    },
    transcript_delivery_records: {
      create: jest.fn().mockResolvedValue({ id: 'd1' }),
    },
  };
  const prisma = {
    transcript_disclosure_grants: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
    },
    transcript_request_selections: {
      findFirst: jest.fn().mockResolvedValue(opts.replay ?? null),
    },
    transcript_delivery_records: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const disclosure = new TranscriptDisclosureService(
    prisma as never,
    audit as never,
  );
  const delivery = new TranscriptDeliveryService(
    prisma as never,
    audit as never,
  );
  return { disclosure, delivery, tx, prisma, audit };
}

const selectBody = (
  over: Partial<SelectTranscriptRequestDto> = {},
): SelectTranscriptRequestDto =>
  ({
    intent_id: SELECT_INTENT,
    purpose_code: ' transfer ',
    recipient_id: 'school-B',
    transcript_type: 'unofficial',
    ...over,
  }) as SelectTranscriptRequestDto;

const deliveryBody = (
  over: Partial<RecordTranscriptDeliveryDto> = {},
): RecordTranscriptDeliveryDto =>
  ({
    intent_id: DELIVERY_INTENT,
    purpose_code: 'transfer',
    recipient_id: 'school-B',
    delivered_at: '2026-11-10T09:00:00.000Z',
    ...over,
  }) as RecordTranscriptDeliveryDto;

describe('FR-016 purpose and recipient are authorized per exact pair', () => {
  it('FR-016 selects a purpose and recipient only when a current grant exists for that exact pair, audited in the same transaction', async () => {
    const { disclosure, tx, audit } = fixtures();
    await disclosure.selectForRequest(REQUEST, TENANT, USER, selectBody());
    expect(tx.transcript_disclosure_grants.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          purpose_code: 'transfer',
          recipient_id: 'school-B',
        },
      }),
    );
    expect(
      tx.transcript_request_selections.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      request_id: REQUEST,
      purpose_code: 'transfer',
      recipient_id: 'school-B',
      transcript_type: 'unofficial',
      selected_by: USER,
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'TranscriptRequestSelection' }),
      { tx: expect.anything() },
    );
  });

  it('FR-016 refuses a selection with no grant for the pair, without writing (purpose alone grants nothing)', async () => {
    const { disclosure, tx, audit } = fixtures({ grant: null });
    await expect(
      disclosure.selectForRequest(REQUEST, TENANT, USER, selectBody()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.transcript_request_selections.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-016 refuses a request outside the tenant or without a current student, without writing', async () => {
    const outside = fixtures({ request: null });
    await expect(
      outside.disclosure.selectForRequest(
        REQUEST,
        'tenant-other',
        USER,
        selectBody(),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    const noStudent = fixtures({ student: null });
    await expect(
      noStudent.disclosure.selectForRequest(
        REQUEST,
        TENANT,
        USER,
        selectBody(),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      noStudent.tx.transcript_request_selections.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-016 delivery is refused when the recipient was substituted after selection and not re-selected', async () => {
    const { delivery, tx, audit } = fixtures({
      selection: { purpose_code: 'transfer', recipient_id: 'school-A' },
    });
    await expect(
      delivery.recordDelivery(REQUEST, TENANT, USER, deliveryBody()),
    ).rejects.toMatchObject({
      response: { code: 'DISCLOSURE.RESELECTION_REQUIRED' },
    });
    expect(tx.transcript_delivery_records.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-016 delivery is refused without a current grant for the exact pair', async () => {
    const { delivery, tx } = fixtures({ grant: null });
    await expect(
      delivery.recordDelivery(REQUEST, TENANT, USER, deliveryBody()),
    ).rejects.toMatchObject({
      response: { code: 'DISCLOSURE.NOT_AUTHORIZED' },
    });
    expect(tx.transcript_delivery_records.create).not.toHaveBeenCalled();
  });
});

describe('FR-022 withdrawal of publication permission refuses new disclosure', () => {
  it('FR-022 a withdrawn latest grant refuses a new selection and a new delivery', async () => {
    const withdrawn = fixtures({ grant: { status: 'withdrawn' } });
    await expect(
      withdrawn.disclosure.selectForRequest(
        REQUEST,
        TENANT,
        USER,
        selectBody(),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      withdrawn.delivery.recordDelivery(REQUEST, TENANT, USER, deliveryBody()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      withdrawn.tx.transcript_delivery_records.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-022 records a withdrawal as an append-only row that keeps the pair and actor', async () => {
    const { disclosure, tx, audit } = fixtures();
    const dto = {
      intent_id: GRANT_INTENT,
      purpose_code: ' transfer ',
      recipient_id: 'school-B',
      status: 'withdrawn',
    } as RecordDisclosureGrantDto;
    await disclosure.recordGrant(TENANT, USER, dto);
    expect(
      tx.transcript_disclosure_grants.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      intent_id: GRANT_INTENT,
      purpose_code: 'transfer',
      recipient_id: 'school-B',
      status: 'withdrawn',
      granted_by: USER,
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'TranscriptDisclosureGrant',
        changes: expect.objectContaining({ status: 'withdrawn' }),
      }),
      { tx: expect.anything() },
    );
  });

  it('FR-016 replays the same grant intent without a second insert and refuses intent reuse for another pair', async () => {
    const original = {
      purpose_code: 'transfer',
      recipient_id: 'school-B',
      status: 'granted',
    };
    const replaying = fixtures({ replay: original });
    const same = await replaying.disclosure.recordGrant(TENANT, USER, {
      intent_id: GRANT_INTENT,
      purpose_code: 'transfer',
      recipient_id: 'school-B',
      status: 'granted',
    } as RecordDisclosureGrantDto);
    expect(same).toBe(original);
    expect(replaying.audit.logAwait).not.toHaveBeenCalled();
    await expect(
      replaying.disclosure.recordGrant(TENANT, USER, {
        intent_id: GRANT_INTENT,
        purpose_code: 'scholarship',
        recipient_id: 'school-B',
        status: 'granted',
      } as RecordDisclosureGrantDto),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('FR-016 route wiring', () => {
  it('FR-016 route: POST selection passes tenant and actor from the authenticated request to the service', async () => {
    const { disclosure } = fixtures();
    const spy = jest.spyOn(disclosure, 'selectForRequest');
    const controller = new TranscriptDisclosureController(disclosure);
    const req = { user: { tenant_id: TENANT, sub: USER } };
    await controller.selectForRequest(REQUEST, selectBody(), req as never);
    expect(spy).toHaveBeenCalledWith(REQUEST, TENANT, USER, expect.any(Object));
  });
});

describe('BP-BLUEPRINT-0587-001 FR-016 purpose, recipient and type are selected under per-recipient authority', () => {
  /** A grant ledger where only school-B holds a current grant for "transfer". */
  const perRecipientGrants = (f: ReturnType<typeof fixtures>) => {
    f.tx.transcript_disclosure_grants.findFirst.mockImplementation(
      ({ where }: { where: { purpose_code: string; recipient_id: string } }) =>
        Promise.resolve(
          where.purpose_code === 'transfer' && where.recipient_id === 'school-B'
            ? { status: 'granted' }
            : null,
        ),
    );
    return f;
  };

  it('BP-BLUEPRINT-0587-001 FR-016 swapping the recipient on a second selection is re-authorized for the new recipient and refused without its own grant', async () => {
    const f = perRecipientGrants(fixtures());
    await f.disclosure.selectForRequest(REQUEST, TENANT, USER, selectBody());
    expect(f.tx.transcript_request_selections.create).toHaveBeenCalledTimes(1);

    await expect(
      f.disclosure.selectForRequest(
        REQUEST,
        TENANT,
        USER,
        selectBody({
          intent_id: '1b2c3d4e-5f60-4a71-8b82-93a4b5c6d7e8',
          recipient_id: 'school-C',
        }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(f.tx.transcript_request_selections.create).toHaveBeenCalledTimes(1);
    expect(
      f.tx.transcript_disclosure_grants.findFirst,
    ).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ recipient_id: 'school-C' }),
      }),
    );
  });

  it('BP-BLUEPRINT-0587-001 FR-016 the same recipient under a different purpose is not covered by the existing grant', async () => {
    const f = perRecipientGrants(fixtures());
    await expect(
      f.disclosure.selectForRequest(
        REQUEST,
        TENANT,
        USER,
        selectBody({ purpose_code: 'scholarship' }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(f.tx.transcript_request_selections.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0587-001 FR-016 a delivery to the substituted recipient needs that recipient to be selected again, and the selected pair delivers', async () => {
    const f = perRecipientGrants(fixtures());
    f.tx.transcript_request_selections.findFirst.mockResolvedValue({
      purpose_code: 'transfer',
      recipient_id: 'school-B',
    });
    await expect(
      f.delivery.recordDelivery(
        REQUEST,
        TENANT,
        USER,
        deliveryBody({ recipient_id: 'school-C' }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'DISCLOSURE.RESELECTION_REQUIRED' },
    });
    expect(f.tx.transcript_delivery_records.create).not.toHaveBeenCalled();
    await f.delivery.recordDelivery(REQUEST, TENANT, USER, deliveryBody());
    expect(f.tx.transcript_delivery_records.create).toHaveBeenCalledTimes(1);
  });
});

describe('BP-BLUEPRINT-0587-001 US-90.9 purpose and recipient are re-authorized, never assumed from the use case', () => {
  it('BP-BLUEPRINT-0587-001 US-90.9 choosing scholarship alone grants nothing, a substituted recipient is refused, and the delivery that follows is stored as delivery only', async () => {
    const f = fixtures();
    // Only school-B holds a current grant, and only for the scholarship purpose.
    f.tx.transcript_disclosure_grants.findFirst.mockImplementation(
      ({ where }: { where: { purpose_code: string; recipient_id: string } }) =>
        Promise.resolve(
          where.purpose_code === 'scholarship' &&
            where.recipient_id === 'school-B'
            ? { status: 'granted' }
            : null,
        ),
    );
    // Purpose alone, for a recipient with no grant: refused, nothing selected.
    await expect(
      f.disclosure.selectForRequest(
        REQUEST,
        TENANT,
        USER,
        selectBody({ purpose_code: 'scholarship', recipient_id: 'school-X' }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(f.tx.transcript_request_selections.create).not.toHaveBeenCalled();

    await f.disclosure.selectForRequest(
      REQUEST,
      TENANT,
      USER,
      selectBody({ purpose_code: 'scholarship' }),
    );
    expect(f.tx.transcript_request_selections.create).toHaveBeenCalledTimes(1);
    // Substituting the recipient re-runs authorization for the new recipient.
    await expect(
      f.disclosure.selectForRequest(
        REQUEST,
        TENANT,
        USER,
        selectBody({
          intent_id: '2c3d4e5f-6071-4a82-9c93-a4b5c6d7e8f9',
          purpose_code: 'scholarship',
          recipient_id: 'school-C',
        }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(f.tx.transcript_request_selections.create).toHaveBeenCalledTimes(1);

    f.tx.transcript_request_selections.findFirst.mockResolvedValue({
      purpose_code: 'scholarship',
      recipient_id: 'school-B',
    });
    await f.delivery.recordDelivery(
      REQUEST,
      TENANT,
      USER,
      deliveryBody({ purpose_code: 'scholarship' }),
    );
    const data = f.tx.transcript_delivery_records.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      claim: 'delivery_only',
      purpose_code: 'scholarship',
      recipient_id: 'school-B',
      tenant_id: TENANT,
    });
    expect(JSON.stringify(data)).not.toMatch(/accepted|recogni[sz]ed|relied/i);
  });
});
