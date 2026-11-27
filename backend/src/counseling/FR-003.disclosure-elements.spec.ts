import { HttpException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingDisclosureService } from './counseling-disclosure.service';
import {
  DecideDisclosureDto,
  RequestDisclosureDto,
} from './dto/disclosure.dto';

/**
 * FR-003 (BP-COUNSEL-DISCLOSE-001, AC BP-COUNSEL-DISCLOSE-AC-001): a disclosure
 * is authorized only with a recorded reason, recipient, lawful basis and exact
 * field list; an emergency label alone releases nothing; a rejected disclosure
 * leaves the case private (the recipient projection is unchanged).
 */
const TENANT = '10000000-0000-4000-8000-000000003001';
const SCHOOL = '20000000-0000-4000-8000-000000003001';
const CASE_ID = '60000000-0000-4000-8000-000000003001';
const REQUESTER = '30000000-0000-4000-8000-000000003001';
const DECIDER = '30000000-0000-4000-8000-000000003002';
const RECIPIENT = '30000000-0000-4000-8000-000000003003';
const INTENT = '70000000-0000-4000-8000-000000003001';
const DECISION_INTENT = '70000000-0000-4000-8000-000000003002';

const REQUEST = 'counseling.disclose.request';
const AUTHORIZE = 'counseling.disclose.authorize';
const RECEIVE = 'counseling.disclose.receive';

const actor = (actorId: string): CounselingActor => ({
  tenantId: TENANT,
  actorId,
});

const complete = (
  over: Partial<RequestDisclosureDto> = {},
): RequestDisclosureDto =>
  ({
    reason: 'Coordinated support with the district psychologist',
    recipient: 'District psychologist',
    recipient_principal_id: RECIPIENT,
    lawful_basis_code: 'vital_interest',
    fields: ['support_need_category'],
    intent_id: INTENT,
    ...over,
  }) as RequestDisclosureDto;

const decision = (
  value: 'APPROVE' | 'REJECT',
  over: Partial<DecideDisclosureDto> = {},
): DecideDisclosureDto =>
  ({
    decision: value,
    policy_reason_code: 'basis_confirmed',
    intent_id: DECISION_INTENT,
    ...over,
  }) as DecideDisclosureDto;

interface Policy {
  version: number;
  lawful_bases: string[];
  separation_of_duty_required: boolean;
}

type Row = Record<string, unknown>;

function matches(row: Row, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (value && typeof value === 'object' && 'in' in value) {
      return (value as { in: unknown[] }).in.includes(row[key]);
    }
    return row[key] === value;
  });
}

function harness(
  policy: Policy | null,
  grants: Record<string, string[]> = {
    [REQUESTER]: [REQUEST],
    [DECIDER]: [AUTHORIZE],
    [RECIPIENT]: [RECEIVE],
  },
) {
  const rows: Row[] = [];
  const tx = {
    counseling_cases: {
      findFirst: jest.fn(() =>
        Promise.resolve({ id: CASE_ID, organization_id: SCHOOL }),
      ),
    },
    counseling_case_assignments: {
      findFirst: jest.fn(
        ({ where }: { where: { professional_principal_id: string } }) =>
          Promise.resolve(
            where.professional_principal_id === REQUESTER
              ? { id: 'assignment' }
              : null,
          ),
      ),
    },
    counseling_policy_versions: {
      findFirst: jest.fn(() => Promise.resolve(policy)),
    },
    counseling_disclosures: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(rows.find((row) => matches(row, where)) ?? null),
      ),
      findMany: jest.fn(({ where, take }: { where: Row; take: number }) =>
        Promise.resolve(
          rows.filter((row) => matches(row, where)).slice(0, take),
        ),
      ),
      create: jest.fn(({ data }: { data: Row }) => {
        const row: Row = {
          id: `disclosure-${rows.length + 1}`,
          state: 'PENDING',
          decided_by: null,
          decision_intent_id: null,
          decision_digest: null,
          decided_at: null,
          created_at: new Date('2026-11-12T10:00:00.000Z'),
          ...data,
        };
        rows.push(row);
        return Promise.resolve(row);
      }),
      updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
        const hit = rows.filter((row) => matches(row, where));
        hit.forEach((row) => Object.assign(row, data));
        return Promise.resolve({ count: hit.length });
      }),
    },
  };
  const prisma = { ...tx, $transaction: jest.fn((cb) => cb(tx)) };
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const capability = {
    has: jest.fn((_t: string, _s: string, actorId: string, id: string) =>
      Promise.resolve((grants[actorId] ?? []).includes(id)),
    ),
    organizationsWith: jest.fn((_t: string, actorId: string, id: string) =>
      Promise.resolve((grants[actorId] ?? []).includes(id) ? [SCHOOL] : []),
    ),
  };
  const service = new CounselingDisclosureService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    capability as unknown as CounselingCapabilityService,
  );
  return { service, tx, rows };
}

const POLICY: Policy = {
  version: 3,
  lawful_bases: ['vital_interest', 'legal_obligation'],
  separation_of_duty_required: true,
};

async function refusal(run: Promise<unknown>): Promise<HttpException> {
  try {
    await run;
  } catch (error) {
    expect(error).toBeInstanceOf(HttpException);
    return error as HttpException;
  }
  throw new Error('expected a refusal');
}

async function expectCode(
  run: Promise<unknown>,
  status: number,
  code: ErrorCode,
): Promise<void> {
  const error = await refusal(run);
  expect(error.getStatus()).toBe(status);
  expect(error.getResponse()).toMatchObject({ code });
}

describe('FR-003 BP-COUNSEL-DISCLOSE-001: disclosure needs reason, recipient, lawful basis and exact fields', () => {
  it('records a complete request as PENDING with all four elements and the policy version', async () => {
    const h = harness(POLICY);
    const result = await h.service.requestDisclosure(
      actor(REQUESTER),
      CASE_ID,
      complete(),
    );
    expect(result).toEqual({ id: 'disclosure-1', state: 'PENDING' });
    expect(h.rows[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      case_id: CASE_ID,
      reason: 'Coordinated support with the district psychologist',
      recipient: 'District psychologist',
      lawful_basis_code: 'vital_interest',
      fields: ['support_need_category'],
      policy_version: 3,
      requested_by: REQUESTER,
    });
  });

  it.each([
    ['reason', { reason: undefined }],
    ['blank reason', { reason: '   ' }],
    ['recipient', { recipient: undefined }],
    ['lawful basis', { lawful_basis_code: undefined }],
    ['fields', { fields: undefined }],
    ['empty field list', { fields: [] }],
  ])(
    'a request missing its %s is 422 COUNSELING.DISCLOSURE.INCOMPLETE and writes nothing',
    async (_label, over) => {
      const h = harness(POLICY);
      await expectCode(
        h.service.requestDisclosure(
          actor(REQUESTER),
          CASE_ID,
          complete(over as Partial<RequestDisclosureDto>),
        ),
        422,
        ErrorCode.COUNSELING_DISCLOSURE_INCOMPLETE,
      );
      expect(h.tx.counseling_disclosures.create).not.toHaveBeenCalled();
    },
  );

  it('an emergency label without a lawful basis is 422 and releases nothing', async () => {
    const h = harness(POLICY);
    await expectCode(
      h.service.requestDisclosure(
        actor(REQUESTER),
        CASE_ID,
        complete({ urgency: 'EMERGENCY', lawful_basis_code: undefined }),
      ),
      422,
      ErrorCode.COUNSELING_DISCLOSURE_INCOMPLETE,
    );
    expect(h.tx.counseling_disclosures.create).not.toHaveBeenCalled();
  });

  it('a lawful basis not listed in the active policy version is 422 COUNSELING.LAWFUL_BASIS.UNLISTED', async () => {
    const h = harness(POLICY);
    await expectCode(
      h.service.requestDisclosure(
        actor(REQUESTER),
        CASE_ID,
        complete({ lawful_basis_code: 'public_interest' }),
      ),
      422,
      ErrorCode.COUNSELING_LAWFUL_BASIS_UNLISTED,
    );
    expect(h.tx.counseling_policy_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, organization_id: SCHOOL },
      }),
    );
    expect(h.tx.counseling_disclosures.create).not.toHaveBeenCalled();
  });

  it('with no published policy the request is 422 COUNSELING.POLICY.ABSENT (no default policy)', async () => {
    const h = harness(null);
    await expectCode(
      h.service.requestDisclosure(actor(REQUESTER), CASE_ID, complete()),
      422,
      ErrorCode.COUNSELING_POLICY_ABSENT,
    );
    expect(h.tx.counseling_disclosures.create).not.toHaveBeenCalled();
  });

  it('a rejected disclosure leaves the received-disclosures projection unchanged', async () => {
    const h = harness(POLICY);
    const before = await h.service.listReceived(actor(RECIPIENT), {
      limit: 25,
    });
    const requested = await h.service.requestDisclosure(
      actor(REQUESTER),
      CASE_ID,
      complete(),
    );
    const pending = await h.service.listReceived(actor(RECIPIENT), {
      limit: 25,
    });
    const decided = await h.service.decideDisclosure(
      actor(DECIDER),
      CASE_ID,
      requested.id,
      decision('REJECT'),
    );
    expect(decided.state).toBe('REJECTED');
    const after = await h.service.listReceived(actor(RECIPIENT), {
      limit: 25,
    });
    expect(before.items).toEqual([]);
    expect(pending).toEqual(before);
    expect(after).toEqual(before);
  });

  it('an approved disclosure shows the recipient only its recorded elements', async () => {
    const h = harness(POLICY);
    const requested = await h.service.requestDisclosure(
      actor(REQUESTER),
      CASE_ID,
      complete(),
    );
    await h.service.decideDisclosure(
      actor(DECIDER),
      CASE_ID,
      requested.id,
      decision('APPROVE'),
    );
    const page = await h.service.listReceived(actor(RECIPIENT), { limit: 25 });
    expect(page.items).toHaveLength(1);
    expect(Object.keys(page.items[0]).sort()).toEqual([
      'decided_at',
      'fields',
      'id',
      'lawful_basis_code',
      'reason',
      'recipient',
    ]);
  });

  it('separation of duty: the requester cannot decide when the policy requires it (403)', async () => {
    const h = harness(POLICY, { [REQUESTER]: [REQUEST, AUTHORIZE] });
    const requested = await h.service.requestDisclosure(
      actor(REQUESTER),
      CASE_ID,
      complete(),
    );
    await expectCode(
      h.service.decideDisclosure(
        actor(REQUESTER),
        CASE_ID,
        requested.id,
        decision('APPROVE'),
      ),
      403,
      ErrorCode.COUNSELING_SEPARATION_OF_DUTY_VIOLATED,
    );
    expect(h.tx.counseling_disclosures.updateMany).not.toHaveBeenCalled();
    expect(h.rows[0].state).toBe('PENDING');
  });

  it('separation of duty is not imposed when the active policy does not require it', async () => {
    const h = harness(
      { ...POLICY, separation_of_duty_required: false },
      { [REQUESTER]: [REQUEST, AUTHORIZE] },
    );
    const requested = await h.service.requestDisclosure(
      actor(REQUESTER),
      CASE_ID,
      complete(),
    );
    const decided = await h.service.decideDisclosure(
      actor(REQUESTER),
      CASE_ID,
      requested.id,
      decision('APPROVE'),
    );
    expect(decided.state).toBe('APPROVED');
  });

  it('a decided disclosure is immutable: a second decision intent is 409', async () => {
    const h = harness(POLICY);
    const requested = await h.service.requestDisclosure(
      actor(REQUESTER),
      CASE_ID,
      complete(),
    );
    await h.service.decideDisclosure(
      actor(DECIDER),
      CASE_ID,
      requested.id,
      decision('REJECT'),
    );
    await expectCode(
      h.service.decideDisclosure(
        actor(DECIDER),
        CASE_ID,
        requested.id,
        decision('APPROVE', {
          intent_id: '70000000-0000-4000-8000-000000003009',
        }),
      ),
      409,
      ErrorCode.COUNSELING_DISCLOSURE_ALREADY_DECIDED,
    );
    expect(h.rows[0].state).toBe('REJECTED');
  });
});
