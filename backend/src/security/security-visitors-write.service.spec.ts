import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { SecurityVisitorsWriteService } from './security-visitors-write.service';
import { PrismaService } from '../prisma/prisma.service';

const baseRow = {
  id: 'v-1',
  tenant_id: 't-1',
  visitor_name: 'Jane',
  visitor_phone: '0700',
  purpose: 'meeting',
  visiting: 'Principal',
  badge_number: null,
  check_in_time: new Date('2026-01-01T08:00:00Z'),
  check_out_time: null,
  vehicle_registration: null,
  visitor_id_type: 'national_id',
  visitor_id_number: '123',
  status: 'checked_in',
  notes: null,
  created_at: new Date('2026-01-01T08:00:00Z'),
};

describe('SecurityVisitorsWriteService', () => {
  let service: SecurityVisitorsWriteService;
  const profileFind = jest.fn();
  const create = jest.fn();
  const findFirst = jest.fn();
  const update = jest.fn();
  const prisma = {
    profiles: { findUnique: profileFind },
    visitor_logs: { create, findFirst, update },
  } as unknown as PrismaService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SecurityVisitorsWriteService(prisma);
  });

  const withTenant = () => profileFind.mockResolvedValue({ tenant_id: 't-1' });

  describe('checkIn', () => {
    it('throws Forbidden when the caller has no tenant', async () => {
      profileFind.mockResolvedValue(null);
      await expect(
        service.checkIn('c-1', { visitor_name: 'J', purpose: 'p' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('creates the row tenant-scoped with checked_in status and maps id fields', async () => {
      withTenant();
      create.mockResolvedValue(baseRow);
      const result = await service.checkIn('c-1', {
        visitor_name: 'Jane',
        purpose: 'meeting',
      });
      const data = create.mock.calls[0][0].data;
      expect(data.tenant_id).toBe('t-1');
      expect(data.status).toBe('checked_in');
      expect(data.visiting).toBe(''); // NOT NULL column, defaulted
      expect(data.check_in_time).toBeInstanceOf(Date);
      // Mapped to the portal shape (id_type/id_number aliases).
      expect(result.id_type).toBe('national_id');
      expect(result.id_number).toBe('123');
      expect(result.tenant_id).toBe('t-1');
    });

    it('passes through supplied optional fields', async () => {
      withTenant();
      create.mockResolvedValue(baseRow);
      await service.checkIn('c-1', {
        visitor_name: 'Jane',
        purpose: 'meeting',
        visitor_phone: '0700',
        visiting: 'Principal',
        vehicle_registration: 'KAA1',
      });
      const data = create.mock.calls[0][0].data;
      expect(data.visitor_phone).toBe('0700');
      expect(data.visiting).toBe('Principal');
      expect(data.vehicle_registration).toBe('KAA1');
    });
  });

  describe('checkOut', () => {
    it('throws Forbidden when the caller has no tenant', async () => {
      profileFind.mockResolvedValue(null);
      await expect(service.checkOut('c-1', 'v-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('throws NotFound when the log is not in the caller tenant', async () => {
      withTenant();
      findFirst.mockResolvedValue(null);
      await expect(service.checkOut('c-1', 'v-1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(findFirst.mock.calls[0][0].where).toEqual({
        id: 'v-1',
        tenant_id: 't-1',
      });
    });

    it('marks the visitor checked_out with a check_out_time', async () => {
      withTenant();
      findFirst.mockResolvedValue({ id: 'v-1' });
      update.mockResolvedValue({
        ...baseRow,
        status: 'checked_out',
        check_out_time: new Date(),
      });
      const result = await service.checkOut('c-1', 'v-1');
      const data = update.mock.calls[0][0].data;
      expect(data.status).toBe('checked_out');
      expect(data.check_out_time).toBeInstanceOf(Date);
      expect(result.status).toBe('checked_out');
    });
  });
});
