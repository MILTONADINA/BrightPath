import {
  Injectable,
  Inject,
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { Prisma } from '@prisma/client';
import { SupabaseClient } from '@supabase/supabase-js';
import { CreateStaffDto } from './dto/create-staff.dto';

@Injectable()
export class StaffCoreService {
  constructor(
    private prisma: PrismaService,
    @Inject('SUPABASE_CLIENT') private supabase: SupabaseClient,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
  ) {}

  async create(
    createStaffDto: CreateStaffDto,
    creatorId: string,
    tenantId?: string,
  ) {
    if (!tenantId && creatorId) {
      const creator = await this.prisma.profiles.findUnique({
        where: { id: creatorId },
        select: { tenant_id: true },
      });
      tenantId = creator?.tenant_id ?? undefined;
    }

    if (!tenantId) {
      throw new BadRequestException('Tenant ID is required to create staff');
    }

    const staffNumber =
      createStaffDto.staffNumber || `STAFF-${Date.now().toString().slice(-6)}`;

    const { data: authData, error: authError } =
      await this.supabase.auth.admin.inviteUserByEmail(createStaffDto.email, {
        data: {
          full_name: createStaffDto.fullName,
          tenant_id: tenantId,
          role: 'staff',
        },
      });

    if (authError || !authData.user) {
      throw new BadRequestException(
        `Failed to create auth user: ${authError?.message}`,
      );
    }

    const userId = authData.user.id;

    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.profiles.upsert({
          where: { id: userId },
          create: {
            id: userId,
            tenant_id: tenantId,
            full_name: createStaffDto.fullName,
            email: createStaffDto.email,
            phone: createStaffDto.phone,
            status: 'active',
            created_at: new Date(),
            updated_at: new Date(),
          },
          update: {
            full_name: createStaffDto.fullName,
            phone: createStaffDto.phone,
            tenant_id: tenantId,
          },
        });

        const staff = await tx.staff.create({
          data: {
            user_id: userId,
            tenant_id: tenantId,
            staff_number: staffNumber,
            employee_type: createStaffDto.employeeType || 'full_time',
            designation: createStaffDto.designation || 'Staff',
            department: createStaffDto.departmentId,
            phone: createStaffDto.phone,
            hire_date: new Date(createStaffDto.hireDate),
            date_of_birth: createStaffDto.dateOfBirth
              ? new Date(createStaffDto.dateOfBirth)
              : new Date('1990-01-01'),
            gender: createStaffDto.gender || 'not_specified',
            employment_status: 'active',
            organization_id: await this.getTenantOrganizationId(tx, tenantId),
          },
        });

        this.auditService.log({
          tenantId: tenantId!,
          userId: creatorId,
          action: 'CREATE',
          resourceType: 'Staff',
          resourceId: staff.id,
          changes: { email: createStaffDto.email, staffNumber, designation: createStaffDto.designation },
        });

        return staff;
      });
    } catch (error) {
      await this.supabase.auth.admin.deleteUser(userId);
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      throw new InternalServerErrorException(
        `Failed to create staff records: ${errorMessage}`,
      );
    }
  }

  private async getTenantOrganizationId(
    tx: Prisma.TransactionClient,
    tenantId: string,
  ): Promise<string> {
    const org = await tx.organizations.findFirst({
      where: { tenant_id: tenantId },
    });
    if (org) return org.id;
    throw new NotFoundException('Tenant has no organization defined.');
  }

  async getStats(tenantId: string) {
    const where: Prisma.staffWhereInput = { tenant_id: tenantId };

    const [total, active, onLeave, teaching, fullTime, partTime, contract] =
      await Promise.all([
        this.prisma.staff.count({ where }),
        this.prisma.staff.count({ where: { ...where, employment_status: 'active' } }),
        this.prisma.staff.count({ where: { ...where, employment_status: 'on_leave' } }),
        this.prisma.staff.count({ where: { ...where, staffSubjectAssignments: { some: {} } } }),
        this.prisma.staff.count({ where: { ...where, employee_type: 'full_time' } }),
        this.prisma.staff.count({ where: { ...where, employee_type: 'part_time' } }),
        this.prisma.staff.count({ where: { ...where, employee_type: 'contract' } }),
      ]);

    return { total, active, onLeave, teaching, nonTeaching: total - teaching, fullTime, partTime, contract };
  }

  async findAll(params: {
    tenantId: string;
    organizationId?: string;
    employmentType?: string;
    employmentStatus?: string;
    department?: string;
    isTeachingStaff?: boolean;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const { tenantId, organizationId, employmentType, employmentStatus, department, search, page = 1, limit = 50 } = params;
    const where: Prisma.staffWhereInput = { tenant_id: tenantId };

    if (organizationId) where.organization_id = organizationId;
    if (employmentType) where.employee_type = employmentType;
    if (employmentStatus) where.employment_status = employmentStatus;
    if (department) where.department = department;
    if (search) {
      where.OR = [
        { staff_number: { contains: search, mode: 'insensitive' } },
        { designation: { contains: search, mode: 'insensitive' } },
        { profiles: { full_name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.staff.findMany({ where, take: limit, skip, include: { users: true, profiles: true }, orderBy: { created_at: 'desc' } }),
      this.prisma.staff.count({ where }),
    ]);

    return { data, meta: { total, page, limit } };
  }

  async findOne(id: string, tenantId: string) {
    return this.prisma.staff.findFirst({
      where: { id, tenant_id: tenantId },
      include: { users: true, profiles: true },
    });
  }

  async update(id: string, tenantId: string, data: Prisma.staffUpdateInput) {
    const existing = await this.prisma.staff.findFirst({ where: { id, tenant_id: tenantId } });
    if (!existing) throw new BadRequestException('Staff member not found');
    return this.prisma.staff.update({ where: { id }, data });
  }

  async remove(id: string, tenantId: string) {
    const existing = await this.prisma.staff.findFirst({ where: { id, tenant_id: tenantId } });
    if (!existing) throw new BadRequestException('Staff member not found');
    return this.prisma.staff.deleteMany({ where: { id, tenant_id: tenantId } });
  }
}
