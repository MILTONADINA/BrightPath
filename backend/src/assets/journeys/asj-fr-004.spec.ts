import { ErrorCode } from '../../common/errors/error-codes';
import { decideTransition, statusAfterTransition } from './asj-handover.helper';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope } from './asj-context.helper';
import { AssetJourneyTransitionsService } from './asj-transitions.service';
import {
  ASSET,
  INTENT,
  SCHOOL,
  SCOPE,
  makeFakePrisma,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

describe('FR-004 revocation, loss, return and reassignment append attributable rows', () => {
  beforeEach(() => (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE));

  it('applies a transition on an acknowledged assignment at the current version', () => {
    expect(
      decideTransition({
        kind: 'RETURN',
        baseCustodyVersion: 2,
        currentCustodyVersion: 2,
        reservationState: 'ACKNOWLEDGED',
      }),
    ).toBe('APPLIED');
  });

  it('records CONFLICT for a stale base version', () => {
    expect(
      decideTransition({
        kind: 'REVOKE',
        baseCustodyVersion: 1,
        currentCustodyVersion: 2,
        reservationState: 'ACKNOWLEDGED',
      }),
    ).toBe('CONFLICT');
  });

  it('records PENDING while the handover awaits acknowledgement', () => {
    expect(
      decideTransition({
        kind: 'LOST',
        baseCustodyVersion: 2,
        currentCustodyVersion: 2,
        reservationState: 'HANDED_OVER',
      }),
    ).toBe('PENDING');
  });

  it('requires the new holder for a reassignment', () => {
    expect(() =>
      decideTransition({
        kind: 'REASSIGN',
        baseCustodyVersion: 2,
        currentCustodyVersion: 2,
        reservationState: 'ACKNOWLEDGED',
      }),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.VALIDATION_FIELD_REQUIRED }),
    );
  });

  it('marks a lost asset as lost in the projection', () => {
    expect(statusAfterTransition('LOST')).toBe('lost');
    expect(statusAfterTransition('RETURN')).toBeNull();
  });

  it('appends a CONFLICT row and changes no custody when stale', async () => {
    const prisma = makeFakePrisma();
    prisma.assets.findFirst.mockResolvedValue({
      custody_version: 5,
      assigned_to: 's',
    });
    prisma.asset_reservations.findFirst.mockResolvedValue({
      id: 'res',
      state: 'ACKNOWLEDGED',
      recipient_id: 'u',
    });
    const service = new AssetJourneyTransitionsService(
      prisma as unknown as PrismaService,
    );
    const row = await service.transition(SCOPE.actorId, ASSET, {
      organizationId: SCHOOL,
      intent_id: INTENT,
      kind: 'RETURN',
      baseCustodyVersion: 4,
      reason: 'end of term',
    });
    expect(row).toMatchObject({
      outcome: 'CONFLICT',
      from_holder_id: 'u',
      actor_id: SCOPE.actorId,
    });
    expect(prisma.assets.updateMany).not.toHaveBeenCalled();
  });

  it('a reassignment releases the old holder and opens a reservation needing a new handover', async () => {
    const prisma = makeFakePrisma();
    prisma.assets.findFirst.mockResolvedValue({
      custody_version: 5,
      assigned_to: 's',
    });
    prisma.asset_reservations.findFirst.mockResolvedValue({
      id: 'res',
      state: 'ACKNOWLEDGED',
      recipient_id: 'u',
    });
    const service = new AssetJourneyTransitionsService(
      prisma as unknown as PrismaService,
    );
    await service.transition(SCOPE.actorId, ASSET, {
      organizationId: SCHOOL,
      intent_id: INTENT,
      kind: 'REASSIGN',
      baseCustodyVersion: 5,
      reason: 'staff left',
      toHolderId: 'new-holder',
    });
    expect(prisma.asset_reservations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ state: 'RELEASED' }),
      }),
    );
    expect(prisma.asset_reservations.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          recipient_id: 'new-holder',
          state: 'RESERVED',
          base_custody_version: 6,
        }),
      }),
    );
  });
});
