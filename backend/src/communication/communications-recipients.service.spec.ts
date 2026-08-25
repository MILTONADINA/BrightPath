import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { CommunicationsRecipientsService } from './communications-recipients.service';
import { PrismaService } from '../prisma/prisma.service';
import { RecipientType } from './dto/communications.dto';

const TENANT = 't-1';
const SCHOOL_A = '11111111-1111-4111-8111-111111111111';
const SCHOOL_B = '22222222-2222-4222-8222-222222222222';

describe('CommunicationsRecipientsService', () => {
  let service: CommunicationsRecipientsService;
  let prisma: {
    students: { findMany: jest.Mock };
    guardians: { findMany: jest.Mock };
    staff: { findMany: jest.Mock };
    profiles: { findMany: jest.Mock };
    communications: { findFirst: jest.Mock };
    communication_recipients: { createMany: jest.Mock };
    organizations: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      students: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'stu-1',
            profile_id: null,
            first_name: 'Ada',
            last_name: 'Lovelace',
            admission_number: 'A1',
          },
        ]),
      },
      guardians: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'g-1',
            user_id: 'p-1',
            first_name: 'Mary',
            last_name: 'Doe',
            email: 'm@x.com',
            phone_primary: '123',
          },
        ]),
      },
      staff: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'st-1',
            user_id: 'u-1',
            profile_id: 'p-2',
            staff_number: 'S1',
          },
        ]),
      },
      profiles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'p-2', full_name: 'Mr Teacher' }]),
      },
      communications: { findFirst: jest.fn().mockResolvedValue({ id: 'c-1' }) },
      communication_recipients: {
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      // A single-school tenant: tenant_id IS the school scope.
      organizations: {
        findMany: jest.fn().mockResolvedValue([{ id: SCHOOL_A }]),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationsRecipientsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(CommunicationsRecipientsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('students candidates expose profile_id as recipient_id + full_name', async () => {
    const res = await service.candidates(TENANT, 'students');
    expect(res[0]).toMatchObject({
      id: 'stu-1',
      recipient_id: null,
      full_name: 'Ada Lovelace',
      admission_number: 'A1',
    });
  });

  it('parents candidates expose user_id as recipient_id', async () => {
    const res = await service.candidates(TENANT, 'parents');
    expect(res[0]).toMatchObject({
      recipient_id: 'p-1',
      full_name: 'Mary Doe',
    });
  });

  it('parents candidates do NOT leak guardian email/phone PII to comm senders', async () => {
    const res = await service.candidates(TENANT, 'parents');
    expect(res[0]).not.toHaveProperty('email');
    expect(res[0]).not.toHaveProperty('phone');
    // PII columns must never even be requested from the database.
    const select = prisma.guardians.findMany.mock.calls[0][0].select;
    expect(select).not.toHaveProperty('email');
    expect(select).not.toHaveProperty('phone_primary');
  });

  it('staff candidates join profiles for the name', async () => {
    const res = await service.candidates(TENANT, 'staff');
    expect(res[0]).toMatchObject({
      id: 'st-1',
      recipient_id: 'p-2',
      full_name: 'Mr Teacher',
      staff_number: 'S1',
    });
  });

  it('returns [] for an unknown type', async () => {
    expect(await service.candidates(TENANT, 'aliens')).toEqual([]);
  });

  it('attach stores valid profile ids and nulls the rest', async () => {
    prisma.profiles.findMany.mockResolvedValueOnce([{ id: 'p-1' }]); // only p-1 is a profile
    const res = await service.attach(TENANT, 'c-1', [
      { recipient_id: 'p-1', recipient_type: RecipientType.PARENT },
      { recipient_id: 'not-a-profile', recipient_type: RecipientType.STUDENT },
    ]);
    const data =
      prisma.communication_recipients.createMany.mock.calls[0][0].data;
    expect(data[0]).toMatchObject({
      recipient_id: 'p-1',
      recipient_type: 'parent',
    });
    expect(data[1]).toMatchObject({
      recipient_id: null,
      recipient_type: 'student',
    });
    expect(res).toEqual({ added: 2 });
    // The profile-validation query must be tenant-scoped so a foreign profile
    // id can never be accepted as a recipient.
    expect(prisma.profiles.findMany.mock.calls[0][0].where).toEqual({
      id: { in: ['p-1', 'not-a-profile'] },
      tenant_id: TENANT,
    });
  });

  describe('school scope (INV-TENANCY-003)', () => {
    it('filters students by the school the request names', async () => {
      await service.candidates(TENANT, 'students', SCHOOL_B, {
        tenantWide: false,
        organizationIds: [SCHOOL_B],
      });
      expect(prisma.students.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: TENANT,
        deleted_at: null,
        organization_id: SCHOOL_B,
      });
    });

    it('filters staff by the school the request names', async () => {
      await service.candidates(TENANT, 'staff', SCHOOL_B, {
        tenantWide: false,
        organizationIds: [SCHOOL_B],
      });
      expect(prisma.staff.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: TENANT,
        deleted_at: null,
        organization_id: SCHOOL_B,
      });
    });

    it('filters guardians through the students they are linked to', async () => {
      await service.candidates(TENANT, 'parents', SCHOOL_B, {
        tenantWide: false,
        organizationIds: [SCHOOL_B],
      });
      expect(prisma.guardians.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: TENANT,
        student_guardians: {
          some: { students: { organization_id: SCHOOL_B, deleted_at: null } },
        },
      });
    });

    it('denies a school outside the route-authorizing role rows', async () => {
      await expect(
        service.candidates(TENANT, 'students', SCHOOL_B, {
          tenantWide: false,
          organizationIds: [SCHOOL_A],
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.students.findMany).not.toHaveBeenCalled();
    });

    it('uses the sole route-authorized school when the client omits it', async () => {
      await service.candidates(TENANT, 'students', undefined, {
        tenantWide: false,
        organizationIds: [SCHOOL_B],
      });
      expect(prisma.students.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: TENANT,
        deleted_at: null,
        organization_id: SCHOOL_B,
      });
    });

    it('FAILS CLOSED on a multi-school tenant that names no school', async () => {
      prisma.organizations.findMany.mockResolvedValueOnce([
        { id: SCHOOL_A },
        { id: SCHOOL_B },
      ]);
      await expect(
        service.candidates(TENANT, 'students'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.students.findMany).not.toHaveBeenCalled();
    });

    it('does not narrow a single-school tenant (tenant_id IS the school)', async () => {
      await service.candidates(TENANT, 'students');
      expect(prisma.students.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: TENANT,
        deleted_at: null,
      });
    });

    it('tenant-scopes the staff name lookup (INV-TENANCY-001)', async () => {
      await service.candidates(TENANT, 'staff');
      expect(prisma.profiles.findMany.mock.calls[0][0].where).toEqual({
        id: { in: ['p-2'] },
        tenant_id: TENANT,
      });
    });
  });

  it('attach is a no-op for an empty recipient list', async () => {
    const res = await service.attach(TENANT, 'c-1', []);
    expect(res).toEqual({ added: 0 });
    expect(prisma.communication_recipients.createMany).not.toHaveBeenCalled();
  });

  it('attach throws NotFound when the communication is absent', async () => {
    prisma.communications.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.attach(TENANT, 'x', [
        { recipient_id: 'p-1', recipient_type: RecipientType.PARENT },
      ]),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
