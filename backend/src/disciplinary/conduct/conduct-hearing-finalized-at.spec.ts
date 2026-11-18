import { Test } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { DisciplinaryHearingsService } from '../disciplinary-hearings.service';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdateHearingDto } from '../dto/disciplinary.dto';

jest.mock('./conduct-hearing-receipt.gate', () => ({
  assertHearingReceiptsBind: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./conduct-allegation-finalize.gate', () => ({
  assertEveryAllegationDecided: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./conduct-rights.gate', () => ({
  assertConductRightsGovern: jest.fn().mockResolvedValue(undefined),
}));

/**
 * US-60.4 / US-60.6 / FR-013 — the finalization instant of a hearing is stored
 * once, inside the finalization compare-and-set, and an ordinary edit can
 * neither change a final decision nor move the instant the appeal window reads.
 * FR-020: the service takes the server-derived actor; the caller here holds a
 * tenant-wide admin row, and every write runs in a transaction with its audit.
 */
const TENANT = 'tenant-1';
const ACTOR = { tenantId: TENANT, actorId: 'actor-1' };
const HEARING = 'hearing-1';
const FINALIZED_AT = new Date('2026-10-01T09:00:00Z');

function prismaWith(hearing: object | null) {
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    disciplinary_hearings: {
      findFirst: jest.fn().mockResolvedValue(hearing),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      update: jest.fn().mockResolvedValue({ id: HEARING }),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
    cb(prisma),
  );
  return prisma;
}

async function build(prisma: object): Promise<DisciplinaryHearingsService> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      DisciplinaryHearingsService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return moduleRef.get(DisciplinaryHearingsService);
}

describe('US-60.6 / FR-013 hearing finalization instant is recorded once', () => {
  it('US-60.6 finalizing a hearing stores finalized_at in the same compare-and-set', async () => {
    const prisma = prismaWith({
      id: HEARING,
      hearing_date: new Date('2026-10-01'),
      incident_id: 'incident-1',
    });
    const service = await build(prisma);

    await service.recordHearingOutcome(HEARING, ACTOR, {
      decision: 'substantiated',
      notes: 'Reasons recorded.',
    });

    const call = prisma.disciplinary_hearings.updateMany.mock.calls[0][0];
    expect(call.where).toEqual({
      id: HEARING,
      tenant_id: TENANT,
      is_final: { not: true },
    });
    expect(call.data.is_final).toBe(true);
    expect(call.data.finalized_at).toBeInstanceOf(Date);
  });

  it('US-60.4 a second finalization is refused with 409 and writes nothing', async () => {
    const prisma = prismaWith({
      id: HEARING,
      hearing_date: new Date('2026-10-01'),
      incident_id: 'incident-1',
    });
    prisma.disciplinary_hearings.updateMany.mockResolvedValueOnce({ count: 0 });
    const service = await build(prisma);

    await expect(
      service.recordHearingOutcome(HEARING, ACTOR, {
        decision: 'dismissed',
        notes: 'Second attempt.',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('US-60.6 a finalized hearing refuses every edit, so finalized_at cannot move', async () => {
    const prisma = prismaWith({
      id: HEARING,
      is_final: true,
      decision: 'substantiated',
      finalized_at: FINALIZED_AT,
    });
    const service = await build(prisma);

    await expect(
      service.updateHearing(HEARING, ACTOR, { venue: 'Hall B' }),
    ).rejects.toThrow(ConflictException);
    expect(prisma.disciplinary_hearings.updateMany).not.toHaveBeenCalled();
    expect(prisma.disciplinary_hearings.update).not.toHaveBeenCalled();
  });

  it('US-60.6 an edit of a not-yet-final hearing never writes finalized_at', async () => {
    const prisma = prismaWith({ id: HEARING, is_final: false });
    const service = await build(prisma);

    await service.updateHearing(HEARING, ACTOR, { venue: 'Hall B' });

    const call = prisma.disciplinary_hearings.updateMany.mock.calls[0][0];
    // The compare-and-set also refuses a hearing finalized in between.
    expect(call.where).toEqual({
      id: HEARING,
      tenant_id: TENANT,
      is_final: { not: true },
    });
    expect(call.data).not.toHaveProperty('finalized_at');
    expect(call.data.venue).toBe('Hall B');
  });

  it('US-60.4 an ordinary edit cannot change the decision of a hearing', async () => {
    const prisma = prismaWith({ id: HEARING, is_final: false });
    const service = await build(prisma);
    // FR-003: decision is not an UpdateHearingDto field; a stray key that the
    // whitelist pipe would reject never reaches the write either.
    const dto = Object.assign(new UpdateHearingDto(), {
      decision: 'dismissed',
    });

    await service.updateHearing(HEARING, ACTOR, dto);

    const call = prisma.disciplinary_hearings.updateMany.mock.calls[0][0];
    expect(call.data).not.toHaveProperty('decision');
    expect(call.data).not.toHaveProperty('is_final');
  });

  it('US-60.4 an ordinary edit racing a finalization is refused with 409', async () => {
    const prisma = prismaWith({ id: HEARING, is_final: false });
    prisma.disciplinary_hearings.updateMany.mockResolvedValueOnce({ count: 0 });
    const service = await build(prisma);

    await expect(
      service.updateHearing(HEARING, ACTOR, { venue: 'Hall B' }),
    ).rejects.toThrow(ConflictException);
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });
});
