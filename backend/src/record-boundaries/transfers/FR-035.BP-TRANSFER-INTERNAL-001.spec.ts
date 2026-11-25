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

jest.mock('../../common/capabilities/record-boundaries.capabilities', () =>
  jest.requireActual('./transfers.spec-helper').grantedCapabilitiesModule(),
);

const intent = () => randomUUID();

function setup(options: Parameters<typeof makeTransferWorld>[0] = {}) {
  const world = makeTransferWorld(options);
  return { ...world, service: new TransfersService(world.prisma as never) };
}

describe('BP-TRANSFER-INTERNAL-001 FR-035 a transfer between sibling leaf schools needs independent source and destination authority and reveals only the approved packet', () => {
  it('BP-TRANSFER-INTERNAL-001 FR-035: two distinct actors each decide their own side and each decision is audited at its own school', async () => {
    const { service, state } = setup();
    const opened = await service.request(T.TENANT, T.REQUESTER, requestBody());
    await service.sourceDecision(T.TENANT, T.SOURCE_APPROVER, opened.id, {
      decision: 'approve',
      reason: 'Relocation',
      intent_id: intent(),
    });
    const done = await service.destinationDecision(
      T.TENANT,
      T.DESTINATION_APPROVER,
      opened.id,
      {
        decision: 'accept',
        intent_id: intent(),
      },
    );
    expect(done.state).toBe('destination_accepted');
    expect(state.audits.map((a) => [a.action, a.school_id])).toEqual([
      ['transfer.requested', T.SOURCE],
      ['transfer.source_decision.approve', T.SOURCE],
      ['transfer.destination_decision.accept', T.DESTINATION],
    ]);
  });

  it('BP-TRANSFER-INTERNAL-001 FR-035: one actor holding both schools, a source-only actor, a tenant-wide grant or an early destination decision never completes the move', async () => {
    const roles = {
      [T.REQUESTER]: [
        { tenant_id: T.TENANT, role: 'admin', organization_id: T.SOURCE },
      ],
      [T.BOTH_SCHOOLS]: [
        { tenant_id: T.TENANT, role: 'admin', organization_id: T.SOURCE },
        { tenant_id: T.TENANT, role: 'admin', organization_id: T.DESTINATION },
      ],
    };
    const both = setup({ roles });
    const opened = await both.service.request(
      T.TENANT,
      T.REQUESTER,
      requestBody(),
    );
    const early = setup();
    const pending = await early.service.request(
      T.TENANT,
      T.REQUESTER,
      requestBody(),
    );
    expect(
      await codeOf(
        early.service.destinationDecision(
          T.TENANT,
          T.DESTINATION_APPROVER,
          pending.id,
          {
            decision: 'accept',
            intent_id: intent(),
          },
        ),
      ),
    ).toBe(ErrorCode.TRANSFER_STATE_CONFLICT);
    await both.service.sourceDecision(T.TENANT, T.BOTH_SCHOOLS, opened.id, {
      decision: 'approve',
      intent_id: intent(),
    });
    expect(
      await codeOf(
        both.service.destinationDecision(T.TENANT, T.BOTH_SCHOOLS, opened.id, {
          decision: 'accept',
          intent_id: intent(),
        }),
      ),
    ).toBe(ErrorCode.TRANSFER_DECISION_NOT_INDEPENDENT);
    expect(
      await codeOf(
        both.service.destinationDecision(T.TENANT, T.REQUESTER, opened.id, {
          decision: 'accept',
          intent_id: intent(),
        }),
      ),
    ).toBe(ErrorCode.TRANSFER_AUTHORITY_REQUIRED);
    expect(
      await codeOf(
        both.service.request(T.TENANT, T.TENANT_WIDE, requestBody()),
      ),
    ).toBe(ErrorCode.TRANSFER_AUTHORITY_REQUIRED);
  });

  it('BP-TRANSFER-INTERNAL-001 FR-035: the destination sees only the approved packet and an outsider or another tenant gets not-found', async () => {
    const { service } = setup();
    const opened = await service.request(T.TENANT, T.REQUESTER, requestBody());
    await service.sourceDecision(T.TENANT, T.SOURCE_APPROVER, opened.id, {
      decision: 'approve',
      reason: 'Private source note',
      intent_id: intent(),
    });
    const view = await service.read(
      T.TENANT,
      T.DESTINATION_APPROVER,
      opened.id,
    );
    const allowed = new Set<string>([
      ...TRANSFER_PACKET_FIELDS,
      'destination_decided_by',
      'destination_decided_at',
      'destination_reason',
    ]);
    for (const key of Object.keys(view)) expect(allowed.has(key)).toBe(true);
    expect(JSON.stringify(view)).not.toContain('Private source note');
    expect(await codeOf(service.read(T.TENANT, T.STRANGER, opened.id))).toBe(
      ErrorCode.RECORD_BOUNDARY_NOT_FOUND,
    );
    expect(
      await codeOf(
        service.read(T.OTHER_TENANT, T.OTHER_TENANT_ADMIN, opened.id),
      ),
    ).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
  });

  it('BP-TRANSFER-INTERNAL-001 FR-035: a lost response, a failed audit write and a second open transfer reconcile to one transition', async () => {
    const lost = setup();
    const body = requestBody();
    const first = await lost.service.request(T.TENANT, T.REQUESTER, body);
    const retry = await lost.service.request(T.TENANT, T.REQUESTER, body);
    expect(retry.id).toBe(first.id);
    expect(lost.state.transfers).toHaveLength(1);
    expect(lost.state.audits).toHaveLength(1);
    const decision = { decision: 'approve' as const, intent_id: intent() };
    const a = await lost.service.sourceDecision(
      T.TENANT,
      T.SOURCE_APPROVER,
      first.id,
      decision,
    );
    expect(
      await lost.service.sourceDecision(
        T.TENANT,
        T.SOURCE_APPROVER,
        first.id,
        decision,
      ),
    ).toEqual(a);
    expect(
      await codeOf(lost.service.request(T.TENANT, T.REQUESTER, requestBody())),
    ).toBe(ErrorCode.TRANSFER_ALREADY_OPEN);
    const failing = setup({ failAuditOnce: true });
    await expect(
      failing.service.request(T.TENANT, T.REQUESTER, body),
    ).rejects.toThrow('audit write failed');
    expect(failing.state.transfers).toHaveLength(0);
    await failing.service.request(T.TENANT, T.REQUESTER, body);
    expect(failing.state.transfers).toHaveLength(1);
  });
});
