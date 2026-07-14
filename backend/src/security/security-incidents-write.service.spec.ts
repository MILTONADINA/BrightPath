import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { SecurityIncidentsWriteService } from './security-incidents-write.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SecurityIncidentsWriteService', () => {
  let service: SecurityIncidentsWriteService;
  const profileFind = jest.fn();
  const incidentFindFirst = jest.fn();
  const incidentUpdate = jest.fn();
  const prisma = {
    profiles: { findUnique: profileFind },
    security_incidents: {
      findFirst: incidentFindFirst,
      update: incidentUpdate,
    },
  } as unknown as PrismaService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SecurityIncidentsWriteService(prisma);
    incidentUpdate.mockImplementation(({ data }) => ({ id: 'inc-1', ...data }));
  });

  const withTenant = () => profileFind.mockResolvedValue({ tenant_id: 't-1' });

  it('throws Forbidden when the caller has no tenant', async () => {
    profileFind.mockResolvedValue(null);
    await expect(service.update('c-1', 'inc-1', {})).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('throws NotFound when the incident is not in the caller tenant', async () => {
    withTenant();
    incidentFindFirst.mockResolvedValue(null);
    await expect(service.update('c-1', 'inc-1', {})).rejects.toBeInstanceOf(
      NotFoundException,
    );
    // Ownership re-asserted with the caller's tenant.
    expect(incidentFindFirst.mock.calls[0][0].where).toEqual({
      id: 'inc-1',
      tenant_id: 't-1',
    });
  });

  it('maps only provided fields and always bumps updated_at', async () => {
    withTenant();
    incidentFindFirst.mockResolvedValue({ id: 'inc-1', resolved_at: null });
    await service.update('c-1', 'inc-1', {
      title: 'New',
      description: 'D',
      incident_type: 'theft',
      severity: 'high',
      location: 'Gate',
      action_taken: 'A',
      resolution: 'R',
    });
    const data = incidentUpdate.mock.calls[0][0].data;
    expect(data.title).toBe('New');
    expect(data.description).toBe('D');
    expect(data.incident_type).toBe('theft');
    expect(data.severity).toBe('high');
    expect(data.location).toBe('Gate');
    expect(data.action_taken).toBe('A');
    expect(data.resolution).toBe('R');
    expect(data.updated_at).toBeInstanceOf(Date);
    expect('status' in data).toBe(false);
  });

  it('stamps resolved_at/by when transitioning to a terminal status', async () => {
    withTenant();
    incidentFindFirst.mockResolvedValue({ id: 'inc-1', resolved_at: null });
    await service.update('c-1', 'inc-1', { status: 'resolved' });
    const data = incidentUpdate.mock.calls[0][0].data;
    expect(data.status).toBe('resolved');
    expect(data.resolved_at).toBeInstanceOf(Date);
    expect(data.resolved_by).toBe('c-1');
  });

  it('does NOT overwrite an existing resolved_at on re-resolve', async () => {
    withTenant();
    const already = new Date('2020-01-01');
    incidentFindFirst.mockResolvedValue({ id: 'inc-1', resolved_at: already });
    await service.update('c-1', 'inc-1', { status: 'closed' });
    const data = incidentUpdate.mock.calls[0][0].data;
    expect('resolved_at' in data).toBe(false);
    expect('resolved_by' in data).toBe(false);
  });

  it('clears resolution metadata when reopening', async () => {
    withTenant();
    incidentFindFirst.mockResolvedValue({
      id: 'inc-1',
      resolved_at: new Date(),
    });
    await service.update('c-1', 'inc-1', { status: 'investigating' });
    const data = incidentUpdate.mock.calls[0][0].data;
    expect(data.resolved_at).toBeNull();
    expect(data.resolved_by).toBeNull();
  });
});
