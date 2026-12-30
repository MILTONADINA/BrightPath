import { ErrorCode } from '../../common/errors/error-codes';
import {
  ACTIVE_RESERVATION_STATES,
  assertReservable,
  decideAcknowledgement,
} from './asj-handover.helper';
import { applyAcknowledgement } from './asj-handover-ack.helper';
import {
  ASSET,
  ACTOR,
  SCOPE,
  INTENT,
  makeFakePrisma,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

describe('FR-003 assignment compares and sets on the custody version', () => {
  it('validates current custody before reserving', () => {
    expect(() =>
      assertReservable({ custody_version: 3, status: 'in_use' }, 2, false),
    ).toThrow(expect.objectContaining({ code: ErrorCode.ASSET_STALE_CUSTODY }));
    expect(() =>
      assertReservable({ custody_version: 3, status: 'in_use' }, 3, false),
    ).not.toThrow();
  });

  it('refuses disposed, lost and out-of-service assets', () => {
    for (const status of ['disposed', 'lost']) {
      expect(() =>
        assertReservable({ custody_version: 1, status }, 1, false),
      ).toThrow();
    }
    expect(() =>
      assertReservable({ custody_version: 1, status: 'in_use' }, 1, true),
    ).toThrow();
  });

  it('treats reserved, handed-over and acknowledged as the single active reservation', () => {
    expect([...ACTIVE_RESERVATION_STATES]).toEqual([
      'RESERVED',
      'HANDED_OVER',
      'ACKNOWLEDGED',
    ]);
  });

  it('only the named recipient acknowledges', () => {
    const handover = {
      recipient_id: 'r',
      state: 'AWAITING_ACK',
      expires_at: new Date(Date.now() + 1000),
    };
    expect(() =>
      decideAcknowledgement(handover, 'someone-else', new Date()),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_HANDOVER_NOT_RECIPIENT }),
    );
    expect(decideAcknowledgement(handover, 'r', new Date())).toEqual({
      kind: 'ACKNOWLEDGE',
    });
  });

  it('acknowledgement CAS uses the base custody version, not assigned_to', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_reservations.findFirst.mockResolvedValue({
      id: 'res',
      base_custody_version: 4,
      state: 'HANDED_OVER',
    });
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    await applyAcknowledgement(
      prisma as unknown as PrismaService,
      { ...SCOPE, actorId: ACTOR },
      {
        id: 'h',
        reservation_id: 'res',
        asset_id: ASSET,
        recipient_id: ACTOR,
      },
      INTENT,
    );
    const casWhere = prisma.assets.updateMany.mock.calls[0][0].where;
    expect(casWhere).toMatchObject({ id: ASSET, custody_version: 4 });
    expect(casWhere).not.toHaveProperty('assigned_to');
    expect(prisma.assets.updateMany.mock.calls[0][0].data).toMatchObject({
      custody_version: 5,
      assigned_to: 'staff-1',
    });
  });

  it('a lost CAS marks the handover CONFLICT and allocates nothing', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_reservations.findFirst.mockResolvedValue({
      id: 'res',
      base_custody_version: 4,
      state: 'HANDED_OVER',
    });
    prisma.assets.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      applyAcknowledgement(
        prisma as unknown as PrismaService,
        SCOPE,
        {
          id: 'h',
          reservation_id: 'res',
          asset_id: ASSET,
          recipient_id: ACTOR,
        },
        INTENT,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_STALE_CUSTODY });
    expect(prisma.asset_handover_acks.create).not.toHaveBeenCalled();
    expect(prisma.asset_handovers.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ state: 'CONFLICT' }),
      }),
    );
  });
});
