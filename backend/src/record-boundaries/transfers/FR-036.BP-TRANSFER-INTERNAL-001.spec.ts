import { randomUUID } from 'node:crypto';
import { TransfersService } from './transfers.service';
import {
  TRANSFER_PACKET_APPROVED_LEARNER_FIELDS,
  TRANSFER_PACKET_FIELDS,
  TRANSFER_WRITE_SURFACE,
} from './transfer-record.helper';
import { T, makeTransferWorld, requestBody } from './transfers.spec-helper';

jest.mock('../../common/capabilities/record-boundaries.capabilities', () =>
  jest.requireActual('./transfers.spec-helper').grantedCapabilitiesModule(),
);

const REASON = 'Unpaid term fees and a suspension record held at source';

async function completed() {
  const world = makeTransferWorld();
  const service = new TransfersService(world.prisma as never);
  const opened = await service.request(T.TENANT, T.REQUESTER, requestBody());
  await service.sourceDecision(T.TENANT, T.SOURCE_APPROVER, opened.id, {
    decision: 'approve',
    reason: REASON,
    intent_id: randomUUID(),
  });
  await service.destinationDecision(
    T.TENANT,
    T.DESTINATION_APPROVER,
    opened.id,
    {
      decision: 'accept',
      intent_id: randomUUID(),
    },
  );
  return { ...world, service, id: opened.id };
}

describe('BP-TRANSFER-INTERNAL-001 FR-036 a transfer with debt and conduct records retains protected history and copies no authority or payer link', () => {
  it('BP-TRANSFER-INTERNAL-001 FR-036: the transfer writes only its own record and audit rows and never touches learner, finance, conduct, guardian, payer or role tables', async () => {
    const { state } = await completed();
    const surface = new Set(
      TRANSFER_WRITE_SURFACE.map(([d, m]) => `${d}.${m}`),
    );
    expect(state.writes.length).toBeGreaterThan(0);
    for (const [delegate, method] of state.writes) {
      expect(surface.has(`${delegate}.${method}`)).toBe(true);
    }
    const touched = new Set(state.writes.map(([d]) => d));
    for (const table of [
      'students',
      'student_guardians',
      'payer_links',
      'invoices',
      'payments',
      'discipline_records',
      'conduct_records',
      'user_roles',
      'enrolment_memberships',
    ]) {
      expect(touched.has(table)).toBe(false);
    }
  });

  it('BP-TRANSFER-INTERNAL-001 FR-036: the debt and conduct reason stays at the source and the destination approver gets no source-school fields', async () => {
    const { service, id, state } = await completed();
    const destination = await service.read(
      T.TENANT,
      T.DESTINATION_APPROVER,
      id,
    );
    expect(JSON.stringify(destination)).not.toContain(REASON);
    for (const key of ['source_reason', 'requested_by', 'source_decided_by']) {
      expect(destination).not.toHaveProperty(key);
    }
    const source = await service.read(T.TENANT, T.SOURCE_APPROVER, id);
    expect(source).toEqual(expect.objectContaining({ source_reason: REASON }));
    expect(state.transfers.find((t) => t.id === id)).toEqual(
      expect.objectContaining({
        source_decision: 'approve',
        source_decided_by: T.SOURCE_APPROVER,
      }),
    );
  });

  it('BP-TRANSFER-INTERNAL-001 FR-036: the packet carries no guardian, payer, debt, conduct, health or profile field', () => {
    const forbidden =
      /guardian|parent|payer|debt|balance|fee|invoice|conduct|discipline|health|medical|name|birth|address|phone|email/;
    expect(TRANSFER_PACKET_FIELDS.length).toBeGreaterThan(0);
    for (const field of TRANSFER_PACKET_FIELDS)
      expect(forbidden.test(field)).toBe(false);
    expect(TRANSFER_PACKET_APPROVED_LEARNER_FIELDS).toEqual([]);
  });
});
