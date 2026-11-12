import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { prepareBulkImport } from './bulk-import-preflight.helper';
import {
  bindStaffV1ProfileSource,
  STAFF_ACCOUNT_DATA_CLASS,
  STAFF_FIELD_PROPERTIES,
} from '../staff/staff-v1-data-class.helper';
import type { BulkImportRequestDto } from './dto/bulk-import.dto';

const tenantId = '11111111-1111-4111-8111-111111111111';
const actorId = '22222222-2222-4222-8222-222222222222';
const organizationId = '33333333-3333-4333-8333-333333333333';
const scope = { tenantWide: false, organizationIds: [organizationId] };
const staff = {
  full_name: 'Teacher One',
  role: 'teacher',
  email: 'teacher@school.test',
  phone: '+254700000001',
  date_of_birth: '1990-01-01',
  gender: 'female',
};

describe('bulk import preflight admission', () => {
  const findSchool = jest.fn();
  const findTenant = jest.fn();
  const findRoles = jest.fn();
  const prisma = {
    organizations: { findFirst: findSchool },
    tenants: { findUnique: findTenant },
    user_roles: { findMany: findRoles },
  } as unknown as PrismaService;
  const request = (rows = [staff]): BulkImportRequestDto => ({
    entityType: 'staff',
    organizationId,
    rows,
  });

  // Feature 17 FR-017: these staff rows carry HR columns, admissible only
  // under a signed profile whose staff data class admits them.
  afterEach(() => bindStaffV1ProfileSource(null));

  beforeEach(() => {
    bindStaffV1ProfileSource(() => ({
      signed: true,
      dataClasses: [
        {
          data_class: STAFF_ACCOUNT_DATA_CLASS,
          admitted_fields: Object.keys(STAFF_FIELD_PROPERTIES),
        },
      ],
    }));
    jest.resetAllMocks();
    findSchool.mockResolvedValue({ id: organizationId });
    findTenant.mockResolvedValue({ timezone: 'Africa/Nairobi' });
    findRoles.mockResolvedValue([
      { role: 'admin', organization_id: organizationId },
    ]);
  });

  it.each([
    [tenantId, ''],
    ['', actorId],
  ])(
    'rejects a missing tenant or actor before database access',
    async (tenant, actor) => {
      await expect(
        prepareBulkImport(prisma, request(), tenant, actor, scope),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(findSchool).not.toHaveBeenCalled();
      expect(findTenant).not.toHaveBeenCalled();
      expect(findRoles).not.toHaveBeenCalled();
    },
  );

  it('bounds staff admission before school and role queries', async () => {
    await expect(
      prepareBulkImport(
        prisma,
        request(Array.from({ length: 101 }, () => staff)),
        tenantId,
        actorId,
        scope,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(findSchool).not.toHaveBeenCalled();
  });

  it('rejects an inactive or non-operational target before resolving calendar defaults', async () => {
    findSchool.mockResolvedValue(null);
    await expect(
      prepareBulkImport(prisma, request(), tenantId, actorId, scope),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(findSchool).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: organizationId,
        tenant_id: tenantId,
        is_active: true,
        NOT: { type: 'group' },
        schools: { is: { tenant_id: tenantId, is_active: true } },
      }),
      select: { id: true },
    });
    expect(findTenant).not.toHaveBeenCalled();
    expect(findRoles).not.toHaveBeenCalled();
  });

  it('prepares a valid batch and checks each distinct grant in the target school', async () => {
    const result = await prepareBulkImport(
      prisma,
      request([staff, { ...staff, email: 'another@school.test' }]),
      tenantId,
      actorId,
      scope,
    );
    expect(result.result).toMatchObject({ valid: true, validRows: 2 });
    expect(result.prepared.map((row) => row.sourceRow)).toEqual([2, 3]);
    expect(findRoles).toHaveBeenCalledTimes(1);
    expect(findRoles.mock.calls[0][0].where).toMatchObject({
      tenant_id: tenantId,
      user_id: actorId,
    });
  });

  it('does not borrow an admin grant from another school for staff admission', async () => {
    findRoles.mockResolvedValue([
      { role: 'admin', organization_id: 'other-school' },
    ]);
    await expect(
      prepareBulkImport(prisma, request(), tenantId, actorId, scope),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a valid staff row that would grant authority beyond the inviter', async () => {
    await expect(
      prepareBulkImport(
        prisma,
        request([{ ...staff, role: 'principal' }]),
        tenantId,
        actorId,
        scope,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('reports a non-staff role as invalid input without offering rows for execution', async () => {
    const result = await prepareBulkImport(
      prisma,
      request([{ ...staff, role: 'owner' }]),
      tenantId,
      actorId,
      scope,
    );
    expect(result.result).toMatchObject({ valid: false, invalidRows: 1 });
    expect(result.result.errors).toContainEqual(
      expect.objectContaining({ row: 2, field: 'role' }),
    );
    expect(result.prepared).toEqual([]);
    expect(findRoles).not.toHaveBeenCalled();
  });

  it('propagates a role-read outage rather than treating it as permission', async () => {
    const outage = new Error('role read unavailable');
    findRoles.mockRejectedValue(outage);
    await expect(
      prepareBulkImport(prisma, request(), tenantId, actorId, scope),
    ).rejects.toBe(outage);
  });
});
