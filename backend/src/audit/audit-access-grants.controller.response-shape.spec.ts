import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AuditAccessGrantService } from './audit-access-grant.service';
import { AuditAccessGrantsController } from './audit-access-grants.controller';

/**
 * INV-CONTRACT-023: request, approve and revoke publish what the grant
 * service's `view` returns, on rows shaped like `audit_exceptional_grants`.
 * Only the disclosure receipt writer is stubbed.
 */
jest.mock('./audit-disclosure.helper', () => ({
  ...jest.requireActual<object>('./audit-disclosure.helper'),
  writeAuditDisclosureReceipt: jest.fn(async () => undefined),
}));

const TENANT = '10000000-0000-4000-8000-000000000001';
const REQUESTER = '40000000-0000-4000-8000-000000000001';
const APPROVER = '40000000-0000-4000-8000-000000000002';
const GRANTEE = '40000000-0000-4000-8000-000000000003';

type GrantRow = Record<string, unknown> & { id: string; tenant_id: string };

function memoryPrisma() {
  const rows: GrantRow[] = [];
  let next = 0;
  const matches = (row: GrantRow, where: Record<string, unknown>) =>
    Object.entries(where).every(([key, value]) => row[key] === value);
  const client = {
    audit_exceptional_grants: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          const row = rows.find((r) => matches(r, where));
          return row ? { ...row } : null;
        },
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        next += 1;
        const row: GrantRow = {
          id: `a0000000-0000-4000-8000-00000000000${next}`,
          tenant_id: TENANT,
          approver_id: null,
          approved_at: null,
          revoked_at: null,
          revoked_by: null,
          ...data,
        };
        rows.push(row);
        return { ...row };
      }),
      updateMany: jest.fn(
        async (args: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const hits = rows.filter((r) => matches(r, args.where));
          hits.forEach((r) => Object.assign(r, args.data));
          return { count: hits.length };
        },
      ),
    },
    $transaction: jest.fn(
      async (fn: (tx: unknown) => unknown): Promise<unknown> => fn(client),
    ),
  };
  return client;
}

describe('INV-CONTRACT-023 audit access-grant responses match the published DTO', () => {
  it('request, its replay, approve, approve replay, revoke and revoke replay', async () => {
    const service = new AuditAccessGrantService(memoryPrisma() as never);
    const requester = { userId: REQUESTER, correlationId: null };
    const approver = { userId: APPROVER, correlationId: 'corr-1' };
    const dto = {
      tenant_id: TENANT,
      grantee_id: GRANTEE,
      purpose: 'SUPPORT_INCIDENT',
      purpose_reference: 'INC-42',
      duration_minutes: 30,
      intent_id: '80000000-0000-4000-8000-000000000001',
    };
    const requested = await service.request(requester, dto as never);
    const requestReplay = await service.request(requester, dto as never);
    const approved = await service.approve(approver, requested.id, {
      tenant_id: TENANT,
    } as never);
    const approveReplay = await service.approve(approver, requested.id, {
      tenant_id: TENANT,
    } as never);
    const revoked = await service.revoke(approver, requested.id, TENANT);
    const revokeReplay = await service.revoke(approver, requested.id, TENANT);
    expect([requested.status, approved.status, revoked.status]).toEqual([
      'PENDING_APPROVAL',
      'ACTIVE',
      'REVOKED',
    ]);
    const mismatches = [
      ...[requested, requestReplay].flatMap((body) =>
        routeResponseMismatches(AuditAccessGrantsController, 'request', body),
      ),
      ...[approved, approveReplay].flatMap((body) =>
        routeResponseMismatches(AuditAccessGrantsController, 'approve', body),
      ),
      ...[revoked, revokeReplay].flatMap((body) =>
        routeResponseMismatches(AuditAccessGrantsController, 'revoke', body),
      ),
    ];
    expect(mismatches).toEqual([]);
  });
});
