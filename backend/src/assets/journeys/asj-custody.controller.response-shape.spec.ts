import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { AssetJourneyCustodyController } from './asj-custody.controller';
import { AssetJourneyHandoverService } from './asj-handover.service';
import { AssetJourneyTransitionsService } from './asj-transitions.service';
import {
  fakePrisma,
  modelRow,
  uuid,
} from '../asset-response-shape.spec-helper';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual<object>('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));

import { resolveJourneyScope } from './asj-context.helper';

/** INV-CONTRACT-023: reservation, handover, acknowledgement and transition publish the stored rows. */
const TENANT = uuid(1);
const SCHOOL = uuid(2);
const ACTOR = uuid(3);
const RECIPIENT = uuid(4);
const ASSET = uuid(5);
const where = { tenant_id: TENANT, organization_id: SCHOOL };

const check = (handler: string, value: unknown) =>
  expect(
    routeResponseMismatches(AssetJourneyCustodyController, handler, value),
  ).toEqual([]);

beforeEach(() => {
  jest.mocked(resolveJourneyScope).mockResolvedValue({
    tenantId: TENANT,
    organizationId: SCHOOL,
    actorId: ACTOR,
  });
});

describe('INV-CONTRACT-023 asset custody journey responses match their published DTOs', () => {
  it('reserve: first write and replay', async () => {
    const prisma = fakePrisma();
    prisma.assets.findFirst.mockResolvedValue({
      custody_version: 2,
      status: 'in_use',
    });
    prisma.profiles.findFirst.mockResolvedValue({ id: RECIPIENT });
    const svc = new AssetJourneyHandoverService(prisma as never);
    const body = {
      organizationId: SCHOOL,
      intent_id: uuid(6),
      recipientId: RECIPIENT,
      baseCustodyVersion: 2,
    };
    const first = await svc.reserve(ACTOR, ASSET, body);
    prisma.asset_reservations.findFirst.mockResolvedValueOnce(first);
    const replay = await svc.reserve(ACTOR, ASSET, body);
    expect(replay).toEqual(first);
    check('reserve', first);
    check('reserve', replay);
  });

  it('handover: first write and replay', async () => {
    const prisma = fakePrisma();
    const reservation = modelRow('asset_reservations', {
      ...where,
      id: uuid(7),
      asset_id: ASSET,
      recipient_id: RECIPIENT,
      state: 'RESERVED',
    });
    prisma.asset_reservations.findFirst.mockResolvedValue(reservation);
    const svc = new AssetJourneyHandoverService(prisma as never);
    const body = {
      organizationId: SCHOOL,
      handoverId: uuid(8),
      reservationId: uuid(7),
    };
    const first = await svc.createHandover(ACTOR, body);
    prisma.asset_handovers.findFirst.mockResolvedValueOnce(first);
    const replay = await svc.createHandover(ACTOR, body);
    expect(replay).toEqual(first);
    check('handover', first);
    check('handover', replay);
  });

  it('acknowledge: first acknowledgement and replay', async () => {
    const prisma = fakePrisma();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    const handover = modelRow('asset_handovers', {
      ...where,
      handover_id: uuid(8),
      reservation_id: uuid(7),
      asset_id: ASSET,
      recipient_id: RECIPIENT,
      state: 'AWAITING_ACK',
      expires_at: new Date('2999-01-01T00:00:00.000Z'),
    });
    prisma.asset_handovers.findFirst.mockResolvedValue(handover);
    prisma.asset_reservations.findFirst.mockResolvedValue(
      modelRow('asset_reservations', {
        ...where,
        id: uuid(7),
        state: 'HANDED_OVER',
        base_custody_version: 2,
      }),
    );
    prisma.staff.findFirst.mockResolvedValue({ id: uuid(9) });
    const svc = new AssetJourneyHandoverService(prisma as never);
    const body = { organizationId: SCHOOL, intent_id: uuid(10) };
    const first = await svc.acknowledge(RECIPIENT, uuid(8), body);
    prisma.asset_handovers.findFirst.mockResolvedValue({
      ...handover,
      state: 'ACKNOWLEDGED',
    });
    prisma.asset_handover_acks.findFirst.mockResolvedValue(first);
    const replay = await svc.acknowledge(RECIPIENT, uuid(8), body);
    expect(replay).toEqual(first);
    check('acknowledge', first);
    check('acknowledge', replay);
  });

  it.each([
    ['applied revoke from a holder', 'REVOKE', true, undefined],
    ['reassign to a new holder', 'REASSIGN', true, uuid(11)],
    ['conflict on a stale base, no holder', 'RETURN', false, undefined],
  ] as const)(
    'transition (%s): first write and replay',
    async (_l, kind, reserved, toHolderId) => {
      const prisma = fakePrisma();
      prisma.assets.findFirst.mockResolvedValue({
        custody_version: reserved ? 3 : 4,
        assigned_to: reserved ? uuid(9) : null,
      });
      prisma.asset_reservations.findFirst.mockResolvedValue(
        reserved
          ? modelRow('asset_reservations', {
              ...where,
              asset_id: ASSET,
              recipient_id: RECIPIENT,
              state: 'ACKNOWLEDGED',
            })
          : null,
      );
      prisma.profiles.findFirst.mockResolvedValue({ id: toHolderId });
      const svc = new AssetJourneyTransitionsService(prisma as never);
      const body = {
        organizationId: SCHOOL,
        intent_id: uuid(12),
        kind,
        baseCustodyVersion: 3,
        reason: 'End of term',
        ...(toHolderId ? { toHolderId } : {}),
      };
      const first = await svc.transition(ACTOR, ASSET, body);
      prisma.asset_assignment_transitions.findFirst.mockResolvedValueOnce(
        first,
      );
      const replay = await svc.transition(ACTOR, ASSET, body);
      expect(replay).toEqual(first);
      check('transition', first);
      check('transition', replay);
    },
  );
});
