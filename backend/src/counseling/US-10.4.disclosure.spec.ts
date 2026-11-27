import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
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
 * US-10.4: authorize one minimum counseling disclosure.
 * Scenario BP-COUNSEL-DISCLOSE-AC-001.
 */
const TENANT = '10000000-0000-4000-8000-0000000040a1';
const SCHOOL = '20000000-0000-4000-8000-0000000040d1';
const CASE_ID = '60000000-0000-4000-8000-0000000040e2';
const COUNSELLOR = '30000000-0000-4000-8000-0000000040a3';
const AUTHORIZER = '30000000-0000-4000-8000-0000000040a4';
const RECIPIENT = '30000000-0000-4000-8000-0000000040a5';
const BASIS = 'VITAL_INTEREST';

const counsellor: CounselingActor = { tenantId: TENANT, actorId: COUNSELLOR };
const authorizer: CounselingActor = { tenantId: TENANT, actorId: AUTHORIZER };
const recipient: CounselingActor = { tenantId: TENANT, actorId: RECIPIENT };

type Row = Record<string, unknown>;

function world() {
  const grants: Record<string, string[]> = {
    [COUNSELLOR]: ['counseling.disclose.request'],
    [AUTHORIZER]: ['counseling.disclose.authorize'],
    [RECIPIENT]: ['counseling.disclose.receive'],
  };
  const disclosures: Row[] = [];
  const matches = (row: Row, where: Row) =>
    Object.entries(where).every(([key, value]) => {
      if (value && typeof value === 'object' && 'in' in value) {
        return (value as { in: unknown[] }).in.includes(row[key]);
      }
      return row[key] === value;
    });
  const tx = {
    counseling_cases: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: CASE_ID, organization_id: SCHOOL }),
    },
    counseling_case_assignments: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          where.professional_principal_id === COUNSELLOR
            ? { id: 'assignment-1' }
            : null,
        ),
      ),
    },
    counseling_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({
        version: 1,
        lawful_bases: [BASIS],
        separation_of_duty_required: true,
      }),
    },
    counseling_disclosures: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(disclosures.find((row) => matches(row, where)) ?? null),
      ),
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(disclosures.filter((row) => matches(row, where))),
      ),
      create: jest.fn(({ data }: { data: Row }) => {
        const row = {
          id: `disclosure-${disclosures.length + 1}`,
          state: 'PENDING',
          decision_intent_id: null,
          decision_digest: null,
          decided_at: null,
          created_at: new Date('2026-11-12T10:00:00.000Z'),
          ...data,
        };
        disclosures.push(row);
        return Promise.resolve(row);
      }),
      updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
        const hit = disclosures.filter((row) => matches(row, where));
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
    has: jest.fn(
      (_tenant: string, _school: string, actor: string, id: string) =>
        Promise.resolve((grants[actor] ?? []).includes(id)),
    ),
    organizationsWith: jest.fn((_tenant: string, actor: string, id: string) =>
      Promise.resolve((grants[actor] ?? []).includes(id) ? [SCHOOL] : []),
    ),
  } as unknown as CounselingCapabilityService;
  const service = new CounselingDisclosureService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    capability,
  );
  return { service, disclosures, tx, audit };
}

const fullRequest = (over: Partial<RequestDisclosureDto> = {}) =>
  ({
    reason: 'Learner safety concern raised by the district nurse',
    recipient: 'District child protection officer',
    recipient_principal_id: RECIPIENT,
    lawful_basis_code: BASIS,
    fields: ['status', 'support_plan_summary'],
    urgency: 'ROUTINE',
    intent_id: '90000000-0000-4000-8000-000000004001',
    ...over,
  }) as RequestDisclosureDto;

const reject = (over: Partial<DecideDisclosureDto> = {}) =>
  ({
    decision: 'REJECT',
    policy_reason_code: 'MINIMUM_NOT_MET',
    intent_id: '90000000-0000-4000-8000-000000004002',
    ...over,
  }) as DecideDisclosureDto;

async function codeOf(run: Promise<unknown>): Promise<string> {
  const err = await run.catch((e: unknown) => e);
  expect(err).toBeInstanceOf(DomainException);
  return (err as DomainException).code;
}

describe('US-10.4 BP-COUNSEL-DISCLOSE-AC-001: An emergency label alone cannot release a complete case', () => {
  it('an emergency label alone cannot release a complete case: no lawful basis is COUNSELING.DISCLOSURE.INCOMPLETE and writes nothing', async () => {
    const w = world();
    const code = await codeOf(
      w.service.requestDisclosure(
        counsellor,
        CASE_ID,
        fullRequest({ urgency: 'EMERGENCY', lawful_basis_code: undefined }),
      ),
    );
    expect(code).toBe(ErrorCode.COUNSELING_DISCLOSURE_INCOMPLETE);
    expect(w.disclosures).toHaveLength(0);
  });

  it('an emergency label with an unlisted basis is COUNSELING.LAWFUL_BASIS.UNLISTED', async () => {
    const w = world();
    const code = await codeOf(
      w.service.requestDisclosure(
        counsellor,
        CASE_ID,
        fullRequest({ urgency: 'EMERGENCY', lawful_basis_code: 'EMERGENCY' }),
      ),
    );
    expect(code).toBe(ErrorCode.COUNSELING_LAWFUL_BASIS_UNLISTED);
    expect(w.disclosures).toHaveLength(0);
  });

  it('a request missing any of reason, recipient or fields is incomplete', async () => {
    for (const missing of [
      { reason: '  ' },
      { recipient: undefined },
      { fields: [] },
    ]) {
      const w = world();
      const code = await codeOf(
        w.service.requestDisclosure(counsellor, CASE_ID, fullRequest(missing)),
      );
      expect(code).toBe(ErrorCode.COUNSELING_DISCLOSURE_INCOMPLETE);
    }
  });

  it('reason, recipient, lawful basis and exact fields are recorded', async () => {
    const w = world();
    const requested = await w.service.requestDisclosure(
      counsellor,
      CASE_ID,
      fullRequest(),
    );
    expect(requested).toEqual({ id: 'disclosure-1', state: 'PENDING' });
    expect(w.tx.counseling_disclosures.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        case_id: CASE_ID,
        reason: 'Learner safety concern raised by the district nurse',
        recipient: 'District child protection officer',
        lawful_basis_code: BASIS,
        fields: ['status', 'support_plan_summary'],
        policy_version: 1,
        requested_by: COUNSELLOR,
      }),
    });
  });

  it('a rejected disclosure leaves the case private: the received projection is unchanged', async () => {
    const w = world();
    const before = await w.service.listReceived(recipient, { limit: 25 });
    const requested = await w.service.requestDisclosure(
      counsellor,
      CASE_ID,
      fullRequest(),
    );
    const decided = await w.service.decideDisclosure(
      authorizer,
      CASE_ID,
      requested.id,
      reject(),
    );
    expect(decided.state).toBe('REJECTED');
    const after = await w.service.listReceived(recipient, { limit: 25 });
    expect(after).toEqual(before);
    expect(after.items).toHaveLength(0);
  });

  it('a decided disclosure is immutable and the requester cannot authorize their own request', async () => {
    const w = world();
    const requested = await w.service.requestDisclosure(
      counsellor,
      CASE_ID,
      fullRequest(),
    );
    await w.service.decideDisclosure(
      authorizer,
      CASE_ID,
      requested.id,
      reject(),
    );
    const again = await codeOf(
      w.service.decideDisclosure(
        authorizer,
        CASE_ID,
        requested.id,
        reject({
          decision: 'APPROVE',
          intent_id: '90000000-0000-4000-8000-000000004003',
        }),
      ),
    );
    expect(again).toBe(ErrorCode.COUNSELING_DISCLOSURE_ALREADY_DECIDED);
    expect(w.disclosures[0].state).toBe('REJECTED');
  });

  it('requesting never authorizes: the requester without the authorize capability gets the case 404', async () => {
    const w = world();
    const requested = await w.service.requestDisclosure(
      counsellor,
      CASE_ID,
      fullRequest(),
    );
    const err = await w.service
      .decideDisclosure(counsellor, CASE_ID, requested.id, reject())
      .catch((e: unknown) => e);
    expect((err as { getStatus: () => number }).getStatus()).toBe(404);
    expect(w.disclosures[0].state).toBe('PENDING');
  });
});
