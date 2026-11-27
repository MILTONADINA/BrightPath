import { BadRequestException } from '@nestjs/common';
import { latestLeadDisposition } from './admissions-lead-latest.helper';
import { AdmissionsLeadQueryService } from './admissions-lead-query.service';

jest.mock('./admissions-lead-latest.helper', () => ({
  latestLeadDisposition: jest.fn().mockResolvedValue('CONTACTED'),
}));

const CURSOR = '11111111-1111-4111-8111-111111111111';

function service(prisma: Record<string, unknown>) {
  const scope = { assert: jest.fn().mockResolvedValue(undefined) };
  return new AdmissionsLeadQueryService(prisma as never, scope as never);
}

describe('admissions lead query', () => {
  it('rejects a cursor that is not a lead of this school', async () => {
    const prisma = {
      admission_leads: { findFirst: jest.fn(), findMany: jest.fn() },
    };
    const query = service(prisma);
    await expect(
      query.list('tenant-1', 'actor-1', {
        organization_id: 'org-1',
        cursor: 'not-a-uuid',
      } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    prisma.admission_leads.findFirst.mockResolvedValue(null);
    await expect(
      query.list('tenant-1', 'actor-1', {
        organization_id: 'org-1',
        cursor: CURSOR,
      } as never),
    ).rejects.toThrow('Invalid pagination cursor');
    expect(prisma.admission_leads.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: CURSOR, tenant_id: 'tenant-1', organization_id: 'org-1' },
      }),
    );
  });

  it('pages live leads and caps the limit at 100', async () => {
    const row = {
      id: 'lead-1',
      purpose: 'enrol',
      channel: 'web',
      contact_name: 'Ada',
      contact_value: 'ada@example.com',
      lead_state: 'PENDING_FOLLOW_UP',
      received_at: new Date('2026-03-01T00:00:00.000Z'),
      retention_expires_at: new Date('2026-12-01T00:00:00.000Z'),
    };
    const prisma = {
      admission_leads: {
        findFirst: jest.fn().mockResolvedValue({ id: CURSOR }),
        findMany: jest.fn().mockResolvedValue([row, { ...row, id: 'lead-2' }]),
      },
    };
    const page = await service(prisma).list('tenant-1', 'actor-1', {
      organization_id: 'org-1',
      cursor: CURSOR,
      limit: 1,
      state: 'PENDING_FOLLOW_UP',
    } as never);
    expect(page.meta).toEqual({
      limit: 1,
      hasMore: true,
      nextCursor: 'lead-1',
    });
    expect(page.data[0].latest_disposition).toBe('CONTACTED');
    expect(latestLeadDisposition).toHaveBeenCalledWith(
      prisma,
      'tenant-1',
      'org-1',
      'lead-1',
    );
    expect(prisma.admission_leads.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          lead_state: 'PENDING_FOLLOW_UP',
        }),
        take: 2,
        cursor: { id: CURSOR },
        skip: 1,
      }),
    );

    prisma.admission_leads.findMany.mockResolvedValue([row]);
    const last = await service(prisma).list('tenant-1', 'actor-1', {
      organization_id: 'org-1',
    } as never);
    expect(last.meta).toEqual({ limit: 25, hasMore: false, nextCursor: null });
  });
});
