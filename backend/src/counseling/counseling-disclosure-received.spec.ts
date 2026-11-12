import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { HttpException } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { CounselingActor } from './counseling-actor';
import { disclosureRequestDigest } from './counseling-disclosure.helper';
import { CounselingDisclosureService } from './counseling-disclosure.service';
import { CounselingDisclosuresReceivedController } from './counseling-disclosures-received.controller';
import {
  ReceivedDisclosureQueryDto,
  RequestDisclosureDto,
} from './dto/disclosure.dto';

const TENANT = 'tenant-1';
const SCHOOL = 'org-1';
const OTHER_SCHOOL = 'org-2';
const RECIPIENT = '6a1d0c2e-0000-4000-8000-0000000000b1';
const OTHER_PRINCIPAL = '6a1d0c2e-0000-4000-8000-0000000000b2';
const CASE_ID = '5f1d0c2e-0000-4000-8000-0000000000aa';
const REQUEST_INTENT = '9d3e0c2e-0000-4000-8000-000000000401';
const recipient: CounselingActor = { tenantId: TENANT, actorId: RECIPIENT };

interface Row {
  id: string;
  tenant_id: string;
  organization_id: string;
  case_id: string;
  reason: string;
  recipient: string;
  lawful_basis_code: string;
  fields: string[];
  state: string;
  requested_by: string;
  decided_by: string | null;
  recipient_principal_id: string | null;
  decided_at: Date | null;
  created_at: Date;
}

const row = (id: string, over: Partial<Row> = {}): Row => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  case_id: CASE_ID,
  reason: 'Child protection referral',
  recipient: 'District welfare office',
  lawful_basis_code: 'statutory_duty',
  fields: ['case_summary'],
  state: 'APPROVED',
  requested_by: 'counsellor-1',
  decided_by: 'authorizer-1',
  recipient_principal_id: RECIPIENT,
  decided_at: new Date('2026-11-10T09:00:00.000Z'),
  created_at: new Date('2026-11-10T08:00:00.000Z'),
  ...over,
});

/** A where-aware fake: findMany applies the equality, in and cursor predicates. */
function matches(r: Row, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(([key, want]) => {
    const have = (r as unknown as Record<string, unknown>)[key];
    if (want && typeof want === 'object' && 'in' in want) {
      return (want.in as unknown[]).includes(have);
    }
    return have === want;
  });
}

function harness(rows: Row[], schools: string[] = [SCHOOL]) {
  const findMany = jest.fn(
    async (args: {
      where: Record<string, unknown>;
      take: number;
      cursor?: { id: string };
    }) => {
      const sorted = rows
        .filter((r) => matches(r, args.where))
        .sort((a, b) => a.id.localeCompare(b.id));
      const start = args.cursor
        ? sorted.findIndex((r) => r.id === args.cursor?.id) + 1
        : 0;
      return sorted.slice(start, start + args.take);
    },
  );
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const capability = {
    has: jest.fn(),
    organizationsWith: jest.fn().mockResolvedValue(schools),
  };
  const service = new CounselingDisclosureService(
    { counseling_disclosures: { findMany } } as never,
    audit as never,
    capability as never,
  );
  return { service, findMany, audit, capability };
}

const page = (over: Partial<ReceivedDisclosureQueryDto> = {}) =>
  plainToInstance(ReceivedDisclosureQueryDto, over);

describe('FR-003: the recipient sees only accepted disclosures addressed to them', () => {
  it('returns an approved disclosure addressed to the caller with only its recorded elements', async () => {
    const { service } = harness([row('d-1')]);
    const result = await service.listReceived(recipient, page());
    expect(result).toEqual({
      items: [
        {
          id: 'd-1',
          reason: 'Child protection referral',
          recipient: 'District welfare office',
          lawful_basis_code: 'statutory_duty',
          fields: ['case_summary'],
          decided_at: '2026-11-10T09:00:00.000Z',
        },
      ],
      next_cursor: null,
    });
    // No case id, requester, decider or principal ever reaches the recipient.
    expect(Object.keys(result.items[0]).sort()).toEqual([
      'decided_at',
      'fields',
      'id',
      'lawful_basis_code',
      'reason',
      'recipient',
    ]);
  });

  it('adds nothing for a rejected or still pending disclosure (the case stays private)', async () => {
    const { service } = harness([
      row('d-1', { state: 'REJECTED' }),
      row('d-2', { state: 'PENDING', decided_at: null }),
    ]);
    await expect(service.listReceived(recipient, page())).resolves.toEqual({
      items: [],
      next_cursor: null,
    });
  });

  it('adds nothing for a disclosure addressed to another principal or to a name only', async () => {
    const { service } = harness([
      row('d-1', { recipient_principal_id: OTHER_PRINCIPAL }),
      row('d-2', { recipient_principal_id: null }),
    ]);
    await expect(service.listReceived(recipient, page())).resolves.toEqual({
      items: [],
      next_cursor: null,
    });
  });

  it('never reads another tenant or a school where the capability is not held', async () => {
    const { service, findMany } = harness([
      row('d-1', { tenant_id: 'tenant-2' }),
      row('d-2', { organization_id: OTHER_SCHOOL }),
    ]);
    await expect(service.listReceived(recipient, page())).resolves.toEqual({
      items: [],
      next_cursor: null,
    });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: { in: [SCHOOL] },
          recipient_principal_id: RECIPIENT,
          state: 'APPROVED',
        },
      }),
    );
  });

  it('refuses a caller without the receive capability before reading any row, auditing scope only', async () => {
    const { service, findMany, audit } = harness([row('d-1')], []);
    const err = await service
      .listReceived(recipient, page())
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpException);
    expect((err as HttpException).getStatus()).toBe(403);
    expect(
      ((err as HttpException).getResponse() as { code: string }).code,
    ).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
    expect(findMany).not.toHaveBeenCalled();
    expect(audit.log).toHaveBeenCalledWith({
      tenantId: TENANT,
      userId: RECIPIENT,
      action: 'READ',
      resourceType: 'CounselingDisclosure',
      changes: {
        scope: 'disclosure_denied',
        operation: 'disclosure.received',
        category: 'disclosure',
        purpose: 'counseling.disclose.receive',
      },
    });
  });

  it('pages by keyset at the requested size and audits the read without content', async () => {
    const { service, audit } = harness([row('d-1'), row('d-2'), row('d-3')]);
    const first = await service.listReceived(recipient, page({ limit: 2 }));
    expect(first.items.map((i) => i.id)).toEqual(['d-1', 'd-2']);
    expect(first.next_cursor).toBe('d-2');
    const second = await service.listReceived(
      recipient,
      page({ limit: 2, cursor: first.next_cursor ?? undefined }),
    );
    expect(second.items.map((i) => i.id)).toEqual(['d-3']);
    expect(second.next_cursor).toBeNull();
    expect(audit.logAwait).toHaveBeenCalledWith({
      tenantId: TENANT,
      userId: RECIPIENT,
      action: 'READ',
      resourceType: 'CounselingDisclosure',
      changes: {
        scope: 'disclosure.received.list',
        category: 'disclosure',
        purpose: 'counseling.disclose.receive',
      },
    });
  });

  it('caps a page at 100', () => {
    expect(validateSync(page({ limit: 101 })).length).toBeGreaterThan(0);
    expect(validateSync(page({ limit: 100 }))).toHaveLength(0);
  });

  it('is served by GET /counseling/disclosures/received with no role list', () => {
    const proto = CounselingDisclosuresReceivedController.prototype;
    expect(Reflect.getMetadata(METHOD_METADATA, proto.listReceived)).toBe(
      RequestMethod.GET,
    );
    expect(Reflect.getMetadata(PATH_METADATA, proto.listReceived)).toBe(
      'received',
    );
    expect(Reflect.getMetadata(SKIP_ROLES_KEY, proto.listReceived)).toBe(true);
  });
});

describe('FR-003: a request may name the recipient principal', () => {
  const dto = (over: Record<string, unknown> = {}) =>
    plainToInstance(RequestDisclosureDto, {
      reason: 'Referral',
      recipient: 'District welfare office',
      lawful_basis_code: 'statutory_duty',
      fields: ['case_summary'],
      intent_id: REQUEST_INTENT,
      ...over,
    });

  it('accepts only a uuid as the recipient principal', () => {
    expect(
      validateSync(dto({ recipient_principal_id: 'not-a-uuid' })),
    ).not.toHaveLength(0);
    expect(
      validateSync(dto({ recipient_principal_id: RECIPIENT })),
    ).toHaveLength(0);
  });

  it('binds the principal into the request digest, leaving a request without one unchanged', () => {
    const without = disclosureRequestDigest(CASE_ID, dto());
    const withOne = disclosureRequestDigest(
      CASE_ID,
      dto({ recipient_principal_id: RECIPIENT }),
    );
    const withOther = disclosureRequestDigest(
      CASE_ID,
      dto({ recipient_principal_id: OTHER_PRINCIPAL }),
    );
    expect(new Set([without, withOne, withOther]).size).toBe(3);
  });
});

describe('FR-003: the request route records the recipient principal', () => {
  it('stores the named recipient principal on the pending disclosure, null when none is named', async () => {
    const create = jest.fn(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'd-9',
        state: 'PENDING',
        ...data,
      }),
    );
    const tx = {
      counseling_cases: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: CASE_ID, organization_id: SCHOOL }),
      },
      counseling_case_assignments: {
        findFirst: jest.fn().mockResolvedValue({ id: 'asg-1' }),
      },
      counseling_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          version: 1,
          lawful_bases: ['statutory_duty'],
          separation_of_duty_required: true,
        }),
      },
      counseling_disclosures: {
        findFirst: jest.fn().mockResolvedValue(null),
        create,
      },
    };
    const service = new CounselingDisclosureService(
      {
        ...tx,
        $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
      } as never,
      {
        log: jest.fn(),
        logAwait: jest.fn().mockResolvedValue(undefined),
      } as never,
      { has: jest.fn().mockResolvedValue(true) } as never,
    );
    const request = (over: Record<string, unknown>) =>
      plainToInstance(RequestDisclosureDto, {
        reason: 'Referral',
        recipient: 'District welfare office',
        lawful_basis_code: 'statutory_duty',
        fields: ['case_summary'],
        intent_id: REQUEST_INTENT,
        ...over,
      });
    await service.requestDisclosure(
      { tenantId: TENANT, actorId: 'counsellor-1' },
      CASE_ID,
      request({ recipient_principal_id: RECIPIENT }),
    );
    await service.requestDisclosure(
      { tenantId: TENANT, actorId: 'counsellor-1' },
      CASE_ID,
      request({}),
    );
    expect(create.mock.calls[0][0].data.recipient_principal_id).toBe(RECIPIENT);
    expect(create.mock.calls[1][0].data.recipient_principal_id).toBeNull();
  });
});
