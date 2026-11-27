import { randomUUID } from 'node:crypto';
import { TransfersService } from './transfers.service';
import {
  TRANSFER_PACKET_APPROVED_LEARNER_FIELDS,
  TRANSFER_PACKET_FIELDS,
  TRANSFER_WRITE_SURFACE,
} from './transfer-record.helper';
import { T, makeTransferWorld, requestBody } from './transfers.spec-helper';

// FR-036 (BP-TRANSFER-INTERNAL-001; BP-BLUEPRINT-0471-R01-AC-001,
// BP-BLUEPRINT-0471-R02-AC-001): a transfer with debt and conduct records retains
// protected history at the source, copies no ambient source-school authority and
// links no payer or guardian grant.
jest.mock('../../common/capabilities/record-boundaries.capabilities', () =>
  jest.requireActual('./transfers.spec-helper').grantedCapabilitiesModule(),
);

const PROTECTED_REASON =
  'Outstanding fee balance and a conduct incident on file';

async function completedTransfer() {
  const world = makeTransferWorld();
  const service = new TransfersService(world.prisma as never);
  const opened = await service.request(T.TENANT, T.REQUESTER, requestBody());
  await service.sourceDecision(T.TENANT, T.SOURCE_APPROVER, opened.id, {
    decision: 'approve',
    reason: PROTECTED_REASON,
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

describe('FR-036 transfer retains protected history and links no grant', () => {
  it('writes only the transfer record and its audit rows, never learner, finance, conduct, guardian, payer or role tables', async () => {
    const { state } = await completedTransfer();
    const surface = new Set(
      TRANSFER_WRITE_SURFACE.map(([d, m]) => `${d}.${m}`),
    );
    for (const [delegate, method] of state.writes) {
      expect(surface.has(`${delegate}.${method}`)).toBe(true);
    }
    const touched = new Set(state.writes.map(([d]) => d));
    for (const table of [
      'students',
      'student_guardians',
      'parent_students',
      'payer_links',
      'invoices',
      'payments',
      'student_fees',
      'discipline_records',
      'conduct_records',
      'user_roles',
      'student_enrollments',
      'enrolment_memberships',
    ]) {
      expect(touched.has(table)).toBe(false);
    }
  });

  it('keeps the source reason (debt, conduct) at the source; the destination never sees it', async () => {
    const { service, id } = await completedTransfer();
    const destinationView = await service.read(
      T.TENANT,
      T.DESTINATION_APPROVER,
      id,
    );
    expect(JSON.stringify(destinationView)).not.toContain(PROTECTED_REASON);
    const sourceView = await service.read(T.TENANT, T.SOURCE_APPROVER, id);
    expect(sourceView).toEqual(
      expect.objectContaining({ source_reason: PROTECTED_REASON }),
    );
  });

  it('gives the destination approver no source-school view after completion (no ambient authority copied)', async () => {
    const { service, id } = await completedTransfer();
    const view = await service.read(T.TENANT, T.DESTINATION_APPROVER, id);
    expect(view).not.toHaveProperty('source_reason');
    expect(view).not.toHaveProperty('requested_by');
    expect(view).not.toHaveProperty('source_decided_by');
  });

  it('carries no guardian, payer, debt, conduct, health or profile field in the packet', () => {
    const forbidden =
      /guardian|parent|payer|debt|balance|fee|invoice|conduct|discipline|health|medical|name|birth|address|phone|email/;
    for (const field of TRANSFER_PACKET_FIELDS) {
      expect(forbidden.test(field)).toBe(false);
    }
    expect(TRANSFER_PACKET_APPROVED_LEARNER_FIELDS).toEqual([]);
  });

  it('never overwrites the source decision once made', async () => {
    const { state, id } = await completedTransfer();
    const row = state.transfers.find((t) => t.id === id);
    expect(row).toEqual(
      expect.objectContaining({
        source_decision: 'approve',
        source_decided_by: T.SOURCE_APPROVER,
        source_reason: PROTECTED_REASON,
        destination_decided_by: T.DESTINATION_APPROVER,
      }),
    );
  });
});
