import { Test } from '@nestjs/testing';
import {
  UnprocessableEntityException,
  NotFoundException,
} from '@nestjs/common';
import { DisciplinaryHearingsService } from '../disciplinary-hearings.service';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * US-60.5 / FR-012 — a sanction applies only to a final, substantiated finding
 * that no appeal overturned, and a filed appeal without a decision stays the
 * sanction. Driven through DisciplinaryHearingsService.createSanction, the call
 * the sanctions route makes after the approver and approval gates.
 */
const TENANT = 'tenant-1';
const HEARING = 'hearing-1';

function sanctionData() {
  return {
    tenant_id: TENANT,
    incident_id: 'incident-1',
    student_id: 'student-1',
    hearing_id: HEARING,
    sanction_type: 'suspension',
    start_date: new Date('2026-11-12T00:00:00Z'),
    approval_reference: 'approval-7',
    approved_by: 'approver-1',
    imposed_by: 'executor-1',
  };
}

function prismaWith(opts: {
  hearing?: object | null;
  appeals?: { id: string }[];
  decisions?: { outcome: string }[];
}) {
  return {
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    behavior_incidents: {
      findFirst: jest.fn().mockResolvedValue({ id: 'incident-1' }),
    },
    students: { findFirst: jest.fn().mockResolvedValue({ id: 'student-1' }) },
    disciplinary_hearings: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.hearing === undefined
            ? { id: HEARING, is_final: true, decision: 'substantiated' }
            : opts.hearing,
        ),
    },
    conduct_appeals: {
      findMany: jest.fn().mockResolvedValue(opts.appeals ?? []),
    },
    conduct_appeal_decisions: {
      findMany: jest.fn().mockResolvedValue(opts.decisions ?? []),
    },
    disciplinary_sanctions: {
      create: jest.fn().mockResolvedValue({ id: 'sanction-1' }),
    },
  };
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

describe('US-60.5 / FR-012 sanction applies only to a valid, unstayed finding', () => {
  it('US-60.5 a sanction on a finding that is not yet final is refused with no write', async () => {
    const prisma = prismaWith({
      hearing: { id: HEARING, is_final: false, decision: 'substantiated' },
    });
    const service = await build(prisma);

    await expect(service.createSanction(sanctionData())).rejects.toThrow(
      UnprocessableEntityException,
    );
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });

  it('US-60.5 a dismissed finding cannot carry a sanction', async () => {
    const prisma = prismaWith({
      hearing: { id: HEARING, is_final: true, decision: 'dismissed' },
    });
    const service = await build(prisma);

    await expect(service.createSanction(sanctionData())).rejects.toThrow(
      UnprocessableEntityException,
    );
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });

  it('FR-012 an appeal that overturned the finding forbids the sanction', async () => {
    const prisma = prismaWith({
      appeals: [{ id: 'appeal-1' }],
      decisions: [{ outcome: 'overturned' }],
    });
    const service = await build(prisma);

    await expect(service.createSanction(sanctionData())).rejects.toThrow(
      UnprocessableEntityException,
    );
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });

  it('FR-012 an undecided appeal stays the sanction until it is decided', async () => {
    const prisma = prismaWith({ appeals: [{ id: 'appeal-1' }], decisions: [] });
    const service = await build(prisma);

    await expect(service.createSanction(sanctionData())).rejects.toThrow(
      UnprocessableEntityException,
    );
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });

  it('FR-012 an upheld appeal leaves the substantiated finding able to carry the sanction', async () => {
    const prisma = prismaWith({
      appeals: [{ id: 'appeal-1' }],
      decisions: [{ outcome: 'upheld' }],
    });
    const service = await build(prisma);

    await service.createSanction(sanctionData());

    expect(prisma.disciplinary_sanctions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        approval_reference: 'approval-7',
        approved_by: 'approver-1',
        imposed_by: 'executor-1',
      }),
    });
  });

  it('US-60.5 a hearing outside the caller tenant is not found before any gate', async () => {
    const prisma = prismaWith({});
    prisma.disciplinary_hearings.findFirst.mockResolvedValueOnce(null);
    const service = await build(prisma);

    await expect(service.createSanction(sanctionData())).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.conduct_appeals.findMany).not.toHaveBeenCalled();
    expect(prisma.disciplinary_sanctions.create).not.toHaveBeenCalled();
  });
});
