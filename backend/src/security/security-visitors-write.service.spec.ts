import {
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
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
  const updateMany = jest.fn();
  const prisma = {
    profiles: { findUnique: profileFind },
    visitor_logs: { create, findFirst, update, updateMany },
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
      updateMany.mockResolvedValue({ count: 0 }); // CAS miss
      findFirst.mockResolvedValue(null); // …and the row does not exist
      await expect(service.checkOut('c-1', 'v-1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('R73: 409s when the visitor is already checked out (CAS miss, row exists)', async () => {
      withTenant();
      updateMany.mockResolvedValue({ count: 0 });
      findFirst.mockResolvedValue({ id: 'v-1' }); // row exists but not checked_in
      await expect(service.checkOut('c-1', 'v-1')).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('marks the visitor checked_out via a checked_in compare-and-set (R73)', async () => {
      withTenant();
      updateMany.mockResolvedValue({ count: 1 });
      findFirst.mockResolvedValue({
        ...baseRow,
        status: 'checked_out',
        check_out_time: new Date(),
      });
      const result = await service.checkOut('c-1', 'v-1');
      // CAS only acts on a currently checked_in row (can't re-stamp exit-time).
      const call = updateMany.mock.calls[0][0];
      expect(call.where).toEqual({
        id: 'v-1',
        tenant_id: 't-1',
        status: 'checked_in',
      });
      expect(call.data.status).toBe('checked_out');
      expect(call.data.check_out_time).toBeInstanceOf(Date);
      expect(update).not.toHaveBeenCalled();
      expect(result.status).toBe('checked_out');
    });
  });
});
