import { ConflictException, ValidationPipe } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateHearingDto,
  CreateSanctionDto,
  UpdateHearingDto,
  UpdateIncidentDto,
  UpdateSanctionDto,
} from './dto/disciplinary.dto';
import { DisciplinaryIncidentsService } from './disciplinary-incidents.service';
import { DisciplinaryHearingsService } from './disciplinary-hearings.service';
import { updateScopedSanction } from './disciplinary-sanction-update.helper';

/**
 * FR-003 (feature 60): no single mutable case `status` carries the meaning of
 * allegation, finding, sanction or appeal. The legacy DTOs reject a client
 * status and every finding field (the global pipe runs whitelist +
 * forbidNonWhitelisted, app-setup.ts); a hearing starts `pending` and its
 * decision moves only through the recorded outcome; a finalized hearing and a
 * sanction status never move through an ordinary edit.
 */

const TENANT = '00000000-0000-4000-8000-000000000001';
const ACTOR = '00000000-0000-4000-8000-000000000002';
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const ID = '00000000-0000-4000-8000-000000000003';
const actor = { tenantId: TENANT, actorId: ACTOR };

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

async function rejects(metatype: new () => object, value: object) {
  await expect(
    pipe.transform(value, { type: 'body', metatype }),
  ).rejects.toBeDefined();
}

async function accepts(metatype: new () => object, value: object) {
  await expect(
    pipe.transform(value, { type: 'body', metatype }),
  ).resolves.toBeDefined();
}

const sanctionBody = {
  incident_id: ID,
  student_id: ID,
  sanction_type: 'detention',
  approval_reference: 'APR-1',
  approver_user_id: ID,
  start_date: '2026-11-20',
};

describe('FR-003 DTOs refuse status and finding fields', () => {
  it('UpdateIncidentDto rejects status, resolution fields and tenant_id', async () => {
    await rejects(UpdateIncidentDto, { status: 'resolved' });
    await rejects(UpdateIncidentDto, { resolution_notes: 'guilty' });
    await rejects(UpdateIncidentDto, { resolution_date: '2026-11-01' });
    await rejects(UpdateIncidentDto, { tenant_id: TENANT });
    await accepts(UpdateIncidentDto, { description: 'clarified narrative' });
  });

  it('CreateSanctionDto rejects a client status and tenant_id', async () => {
    await accepts(CreateSanctionDto, sanctionBody);
    await rejects(CreateSanctionDto, { ...sanctionBody, status: 'completed' });
    await rejects(CreateSanctionDto, { ...sanctionBody, tenant_id: TENANT });
  });

  it('UpdateSanctionDto rejects status (no reopen through PATCH)', async () => {
    await rejects(UpdateSanctionDto, { status: 'active' });
    await accepts(UpdateSanctionDto, { notes: 'served at home' });
  });

  it('hearing DTOs reject the decision and rationale (the finding)', async () => {
    const hearing = {
      incident_id: ID,
      hearing_date: '2026-11-20',
      panel_members: ['Principal'],
    };
    await accepts(CreateHearingDto, hearing);
    await rejects(CreateHearingDto, { ...hearing, decision: 'expelled' });
    await rejects(CreateHearingDto, {
      ...hearing,
      decision_rationale: 'found responsible',
    });
    await rejects(UpdateHearingDto, { decision: 'expelled' });
    await rejects(UpdateHearingDto, { decision_rationale: 'x' });
    await accepts(UpdateHearingDto, { venue: 'Room 4' });
  });
});

function prismaMock() {
  const prisma: Record<string, any> = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: SCHOOL_A }]),
    },
    behavior_incidents: {
      findFirst: jest.fn().mockResolvedValue({ id: ID }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    disciplinary_hearings: {
      findFirst: jest.fn().mockResolvedValue({ id: ID, is_final: false }),
      create: jest.fn().mockResolvedValue({ id: ID }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    disciplinary_sanctions: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findFirst: jest.fn().mockResolvedValue({ id: ID }),
    },
    public_users: { findFirst: jest.fn().mockResolvedValue({ id: ACTOR }) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  prisma.$transaction = jest.fn(async (cb: (tx: unknown) => unknown) =>
    cb(prisma),
  );
  return prisma;
}

const asPrisma = (p: Record<string, any>) => p as unknown as PrismaService;

describe('FR-003 services never move a case status from a client edit', () => {
  it('a scheduled hearing is pending regardless of the request', async () => {
    const prisma = prismaMock();
    const service = new DisciplinaryHearingsService(asPrisma(prisma));
    await service.scheduleHearing(actor, {
      incident_id: ID,
      hearing_date: '2026-11-20',
      panel_members: ['Principal'],
    });
    const data = prisma.disciplinary_hearings.create.mock.calls[0][0].data;
    expect(data.decision).toBe('pending');
    expect(data).not.toHaveProperty('decision_rationale');
    expect(data.tenant_id).toBe(TENANT);
  });

  it('a finalized hearing refuses every ordinary edit with 409', async () => {
    const prisma = prismaMock();
    prisma.disciplinary_hearings.findFirst.mockResolvedValue({
      id: ID,
      is_final: true,
    });
    const service = new DisciplinaryHearingsService(asPrisma(prisma));
    await expect(
      service.updateHearing(ID, actor, { venue: 'Hall' }),
    ).rejects.toThrow(ConflictException);
    expect(prisma.disciplinary_hearings.updateMany).not.toHaveBeenCalled();
  });

  it('an incident edit writes no status even if one is smuggled past the DTO', async () => {
    const prisma = prismaMock();
    const service = new DisciplinaryIncidentsService(asPrisma(prisma));
    await service.updateIncident(ID, actor, {
      description: 'x',
      status: 'resolved',
      resolution_notes: 'guilty',
    } as never);
    const data = prisma.behavior_incidents.updateMany.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('status');
    expect(data).not.toHaveProperty('resolution_notes');
    expect(data).not.toHaveProperty('tenant_id');
  });

  it('a sanction edit writes no status even if one is smuggled past the DTO', async () => {
    const prisma = prismaMock();
    await updateScopedSanction(asPrisma(prisma), ID, actor, {
      notes: 'n',
      status: 'active',
    } as never);
    const data = prisma.disciplinary_sanctions.updateMany.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('status');
    expect(data.notes).toBe('n');
  });
});
