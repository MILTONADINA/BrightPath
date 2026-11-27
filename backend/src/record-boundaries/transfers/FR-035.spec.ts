import { randomUUID } from 'node:crypto';
import { ErrorCode } from '../../common/errors/error-codes';
import { TransfersService } from './transfers.service';
import { TRANSFER_PACKET_FIELDS } from './transfer-record.helper';
import {
  T,
  codeOf,
  makeTransferWorld,
  requestBody,
} from './transfers.spec-helper';

// FR-035 (BP-TRANSFER-INTERNAL-001; BP-TRANSFER-INTERNAL-AC-001,
// BP-BLUEPRINT-0087-R02-AC-001, BP-BLUEPRINT-0206-R01-AC-001,
// BP-BLUEPRINT-0208-R01-AC-001). The transfer grants and profile admission are
// switched on for this file only, so the dual-authority rules are what is tested.
jest.mock('../../common/capabilities/record-boundaries.capabilities', () =>
  jest.requireActual('./transfers.spec-helper').grantedCapabilitiesModule(),
);

const intent = () => randomUUID();

function setup(options: Parameters<typeof makeTransferWorld>[0] = {}) {
  const world = makeTransferWorld(options);
  const service = new TransfersService(world.prisma as never);
  return { ...world, service };
}

async function approvedAtSource(service: TransfersService) {
  const opened = await service.request(T.TENANT, T.REQUESTER, requestBody());
  await service.sourceDecision(T.TENANT, T.SOURCE_APPROVER, opened.id, {
    decision: 'approve',
    reason: 'Family moved',
    intent_id: intent(),
  });
  return opened.id;
}

describe('FR-035 internal transfer: independent dual authority and minimum disclosure', () => {
  it('completes when distinct actors with their own leaf authority decide each side', async () => {
    const { service, state } = setup();
    const id = await approvedAtSource(service);
    const view = await service.destinationDecision(
      T.TENANT,
      T.DESTINATION_APPROVER,
      id,
      { decision: 'accept', intent_id: intent() },
    );
    expect(view.state).toBe('destination_accepted');
    expect(state.audits.map((a) => a.action)).toEqual([
      'transfer.requested',
      'transfer.source_decision.approve',
      'transfer.destination_decision.accept',
    ]);
    expect(state.audits.map((a) => a.school_id)).toEqual([
      T.SOURCE,
      T.SOURCE,
      T.DESTINATION,
    ]);
  });

  it('refuses the destination decision by the source approver even with destination authority', async () => {
    const roles = {
      [T.REQUESTER]: [
        { tenant_id: T.TENANT, role: 'admin', organization_id: T.SOURCE },
      ],
      [T.BOTH_SCHOOLS]: [
        { tenant_id: T.TENANT, role: 'admin', organization_id: T.SOURCE },
        { tenant_id: T.TENANT, role: 'admin', organization_id: T.DESTINATION },
      ],
    };
    const { service } = setup({ roles });
    const opened = await service.request(T.TENANT, T.REQUESTER, requestBody());
    await service.sourceDecision(T.TENANT, T.BOTH_SCHOOLS, opened.id, {
      decision: 'approve',
      intent_id: intent(),
    });
    expect(
      await codeOf(
        service.destinationDecision(T.TENANT, T.BOTH_SCHOOLS, opened.id, {
          decision: 'accept',
          intent_id: intent(),
        }),
      ),
    ).toBe(ErrorCode.TRANSFER_DECISION_NOT_INDEPENDENT);
  });

  it('refuses a move with only source authority (destination decision by a source-only actor)', async () => {
    const { service } = setup();
    const id = await approvedAtSource(service);
    expect(
      await codeOf(
        service.destinationDecision(T.TENANT, T.REQUESTER, id, {
          decision: 'accept',
          intent_id: intent(),
        }),
      ),
    ).toBe(ErrorCode.TRANSFER_AUTHORITY_REQUIRED);
  });

  it('never accepts a tenant-wide grant as leaf authority', async () => {
    const { service } = setup();
    expect(
      await codeOf(service.request(T.TENANT, T.TENANT_WIDE, requestBody())),
    ).toBe(ErrorCode.TRANSFER_AUTHORITY_REQUIRED);
  });

  it('refuses the destination decision before the source has approved', async () => {
    const { service } = setup();
    const opened = await service.request(T.TENANT, T.REQUESTER, requestBody());
    expect(
      await codeOf(
        service.destinationDecision(
          T.TENANT,
          T.DESTINATION_APPROVER,
          opened.id,
          {
            decision: 'accept',
            intent_id: intent(),
          },
        ),
      ),
    ).toBe(ErrorCode.TRANSFER_STATE_CONFLICT);
  });

  it('reveals only the approved packet to the destination before handover', async () => {
    const { service } = setup();
    const id = await approvedAtSource(service);
    const view = await service.read(T.TENANT, T.DESTINATION_APPROVER, id);
    const allowed = new Set<string>([
      ...TRANSFER_PACKET_FIELDS,
      'destination_decided_by',
      'destination_decided_at',
      'destination_reason',
    ]);
    for (const key of Object.keys(view)) expect(allowed.has(key)).toBe(true);
    expect(JSON.stringify(view)).not.toContain('Family moved');
  });

  it('answers not-found to a caller with no transfer authority and to another tenant', async () => {
    const { service } = setup();
    const opened = await service.request(T.TENANT, T.REQUESTER, requestBody());
    expect(await codeOf(service.read(T.TENANT, T.STRANGER, opened.id))).toBe(
      ErrorCode.RECORD_BOUNDARY_NOT_FOUND,
    );
    expect(
      await codeOf(
        service.read(T.OTHER_TENANT, T.OTHER_TENANT_ADMIN, opened.id),
      ),
    ).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
  });

  it('reconciles a lost request response to the same transfer with one row and one audit', async () => {
    const { service, state } = setup();
    const body = requestBody();
    const first = await service.request(T.TENANT, T.REQUESTER, body);
    const retry = await service.request(T.TENANT, T.REQUESTER, body);
    expect(retry.id).toBe(first.id);
    expect(state.transfers).toHaveLength(1);
    expect(state.audits).toHaveLength(1);
    expect(
      await codeOf(
        service.request(T.TENANT, T.REQUESTER, {
          ...body,
          effective_date: '2027-02-01',
        }),
      ),
    ).toBe(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST);
  });

  it('reconciles a lost decision response; a new intent against the decided side conflicts', async () => {
    const { service, state } = setup();
    const opened = await service.request(T.TENANT, T.REQUESTER, requestBody());
    const decision = { decision: 'approve' as const, intent_id: intent() };
    const a = await service.sourceDecision(
      T.TENANT,
      T.SOURCE_APPROVER,
      opened.id,
      decision,
    );
    const b = await service.sourceDecision(
      T.TENANT,
      T.SOURCE_APPROVER,
      opened.id,
      decision,
    );
    expect(b).toEqual(a);
    expect(state.audits).toHaveLength(2);
    expect(
      await codeOf(
        service.sourceDecision(T.TENANT, T.SOURCE_APPROVER, opened.id, {
          decision: 'refuse',
          intent_id: intent(),
        }),
      ),
    ).toBe(ErrorCode.TRANSFER_STATE_CONFLICT);
  });

  it('rolls back a transition whose audit write fails, and the retry commits it once', async () => {
    const { service, state } = setup({ failAuditOnce: true });
    const body = requestBody();
    await expect(service.request(T.TENANT, T.REQUESTER, body)).rejects.toThrow(
      'audit write failed',
    );
    expect(state.transfers).toHaveLength(0);
    const retry = await service.request(T.TENANT, T.REQUESTER, body);
    expect(state.transfers).toHaveLength(1);
    expect(state.transfers[0].id).toBe(retry.id);
  });

  it('keeps one open transfer per learner', async () => {
    const { service } = setup();
    await service.request(T.TENANT, T.REQUESTER, requestBody());
    expect(
      await codeOf(service.request(T.TENANT, T.REQUESTER, requestBody())),
    ).toBe(ErrorCode.TRANSFER_ALREADY_OPEN);
  });

  it.each([
    ['the same school', T.SOURCE],
    ['a school under another group root', T.OTHER_GROUP_SCHOOL],
    ['the group root itself', T.GROUP],
  ])('refuses %s as the destination', async (_label, destination) => {
    const { service, state } = setup();
    expect(
      await codeOf(
        service.request(
          T.TENANT,
          T.REQUESTER,
          requestBody({ destination_organization_id: destination }),
        ),
      ),
    ).toBe(ErrorCode.TRANSFER_DESTINATION_INVALID);
    expect(state.writes).toHaveLength(0);
  });
});
