import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { SecurityIncidentsWriteService } from './security-incidents-write.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SecurityIncidentsWriteService', () => {
  let service: SecurityIncidentsWriteService;
  const profileFind = jest.fn();
  const incidentFindFirst = jest.fn();
  const incidentUpdate = jest.fn();
  const incidentUpdateMany = jest.fn();
  const targetProfileFind = jest.fn();
  const SCOPE = { tenantWide: true, organizationIds: [] };
  const prisma = {
    profiles: { findUnique: profileFind, findFirst: targetProfileFind },
    security_incidents: {
      findFirst: incidentFindFirst,
      update: incidentUpdate,
      updateMany: incidentUpdateMany,
    },
  } as unknown as PrismaService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SecurityIncidentsWriteService(prisma);
    incidentUpdate.mockImplementation(({ data }) => ({ id: 'inc-1', ...data }));
    incidentUpdateMany.mockResolvedValue({ count: 1 });
    targetProfileFind.mockResolvedValue({ organization_id: 'school-a' });
  });

  const withTenant = () => profileFind.mockResolvedValue({ tenant_id: 't-1' });

  it('throws Forbidden when the caller has no tenant', async () => {
    profileFind.mockResolvedValue(null);
    await expect(
      service.update('c-1', 'inc-1', {}, SCOPE),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('throws NotFound when the incident is not in the caller tenant', async () => {
    withTenant();
    incidentFindFirst.mockResolvedValue(null);
    await expect(
      service.update('c-1', 'inc-1', {}, SCOPE),
    ).rejects.toBeInstanceOf(NotFoundException);
    // Ownership re-asserted with the caller's tenant.
    expect(incidentFindFirst.mock.calls[0][0].where).toEqual({
      id: 'inc-1',
      tenant_id: 't-1',
    });
  });

  it('maps only provided fields and always bumps updated_at', async () => {
    withTenant();
    incidentFindFirst.mockResolvedValue({ id: 'inc-1', resolved_at: null });
    await service.update(
      'c-1',
      'inc-1',
      {
        title: 'New',
        description: 'D',
        incident_type: 'theft',
        severity: 'high',
        location: 'Gate',
        action_taken: 'A',
        resolution: 'R',
      },
      SCOPE,
    );
    // The write itself is tenant-predicated (the backend bypasses RLS).
    expect(incidentUpdate.mock.calls[0][0].where).toEqual({
      id: 'inc-1',
      tenant_id: 't-1',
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

  it('denies a school-A role mutating a school-B reporter incident', async () => {
    withTenant();
    incidentFindFirst.mockResolvedValue({
      id: 'inc-1',
      resolved_at: null,
      reported_by: 'school-b-reporter',
    });
    targetProfileFind.mockResolvedValue({ organization_id: 'school-b' });

    await expect(
      service.update(
        'school-a-admin',
        'inc-1',
        { title: 'forbidden' },
        { tenantWide: false, organizationIds: ['school-a'] },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(incidentUpdate).not.toHaveBeenCalled();
  });

  it('preserves same-school incident mutation', async () => {
    withTenant();
    incidentFindFirst.mockResolvedValue({
      id: 'inc-1',
      resolved_at: null,
      reported_by: 'school-a-reporter',
    });

    await expect(
      service.update(
        'school-a-admin',
        'inc-1',
        { title: 'allowed' },
        { tenantWide: false, organizationIds: ['school-a'] },
      ),
    ).resolves.toMatchObject({ id: 'inc-1', title: 'allowed' });
  });

  it('stamps resolved_at/by when transitioning to a terminal status', async () => {
    withTenant();
    incidentFindFirst.mockResolvedValue({ id: 'inc-1', resolved_at: null });
    await service.update('c-1', 'inc-1', { status: 'resolved' }, SCOPE);
    const data = incidentUpdateMany.mock.calls[0][0].data;
    expect(data.status).toBe('resolved');
    expect(data.resolved_at).toBeInstanceOf(Date);
    expect(data.resolved_by).toBe('c-1');
    expect(incidentUpdateMany.mock.calls[0][0].where).toEqual({
      id: 'inc-1',
      tenant_id: 't-1',
      resolved_at: null,
    });
    expect(incidentUpdate).not.toHaveBeenCalled();
  });

  it('does NOT overwrite an existing resolved_at on re-resolve', async () => {
    withTenant();
    const already = new Date('2020-01-01');
    incidentFindFirst.mockResolvedValue({ id: 'inc-1', resolved_at: already });
    await service.update('c-1', 'inc-1', { status: 'closed' }, SCOPE);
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
    await service.update('c-1', 'inc-1', { status: 'investigating' }, SCOPE);
    const data = incidentUpdate.mock.calls[0][0].data;
    expect(data.resolved_at).toBeNull();
    expect(data.resolved_by).toBeNull();
  });

  it('rejects a losing concurrent first resolution without overwriting the winner', async () => {
    withTenant();
    incidentFindFirst.mockResolvedValue({
      id: 'inc-1',
      resolved_at: null,
      reported_by: 'reporter-1',
    });
    incidentUpdateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.update(
        'second-responder',
        'inc-1',
        { status: 'resolved' },
        SCOPE,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(incidentUpdate).not.toHaveBeenCalled();
  });
});
