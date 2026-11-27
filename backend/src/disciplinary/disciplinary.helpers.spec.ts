import { NotFoundException } from '@nestjs/common';
import {
  assertHearingInTenant,
  assertIncidentInTenant,
} from './disciplinary.helpers';

describe('disciplinary.helpers tenant guards', () => {
  const prisma = {
    behavior_incidents: { findFirst: jest.fn() },
    disciplinary_hearings: { findFirst: jest.fn() },
  };
  beforeEach(() => jest.resetAllMocks());

  it('accepts a live incident of the tenant, predicating tenant and soft delete', async () => {
    prisma.behavior_incidents.findFirst.mockResolvedValue({ id: 'i1' });
    await expect(
      assertIncidentInTenant(prisma as never, 't1', 'i1'),
    ).resolves.toBeUndefined();
    expect(prisma.behavior_incidents.findFirst).toHaveBeenCalledWith({
      where: { id: 'i1', tenant_id: 't1', deleted_at: null },
      select: { id: true },
    });
  });

  it('answers 404 for a missing or foreign incident', async () => {
    prisma.behavior_incidents.findFirst.mockResolvedValue(null);
    await expect(
      assertIncidentInTenant(prisma as never, 't1', 'i1'),
    ).rejects.toThrow(new NotFoundException('Incident not found'));
  });

  it('accepts a hearing of the tenant', async () => {
    prisma.disciplinary_hearings.findFirst.mockResolvedValue({ id: 'h1' });
    await expect(
      assertHearingInTenant(prisma as never, 't1', 'h1'),
    ).resolves.toBeUndefined();
    expect(prisma.disciplinary_hearings.findFirst).toHaveBeenCalledWith({
      where: { id: 'h1', tenant_id: 't1' },
      select: { id: true },
    });
  });

  it('answers 404 for a missing or foreign hearing', async () => {
    prisma.disciplinary_hearings.findFirst.mockResolvedValue(null);
    await expect(
      assertHearingInTenant(prisma as never, 't1', 'h1'),
    ).rejects.toThrow(new NotFoundException('Hearing not found'));
  });
});
