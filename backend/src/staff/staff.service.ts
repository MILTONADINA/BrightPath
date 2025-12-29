import {
  Injectable,
  Inject,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { SupabaseClient } from '@supabase/supabase-js';
import { CreateStaffDto } from './dto/create-staff.dto';

@Injectable()
export class StaffService {
  constructor(
    private prisma: PrismaService,
    @Inject('SUPABASE_CLIENT') private supabase: SupabaseClient,
  ) {}

  async create(
    createStaffDto: CreateStaffDto,
    creatorId: string,
    tenantId?: string,
  ) {
    // 1. Resolve Tenant
    if (!tenantId && creatorId) {
      const creator = await this.prisma.public_users.findUnique({
        where: { id: creatorId },
        select: { tenant_id: true },
      });
      tenantId = creator?.tenant_id ?? undefined;
    }

    if (!tenantId) {
      throw new BadRequestException('Tenant ID is required to create staff');
    }

    // 2. Generate Staff Number
    const staffNumber =
      createStaffDto.staffNumber || `STAFF-${Date.now().toString().slice(-6)}`;

    // 3. Create Auth User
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
      // 4. Transactional Creation
      return await this.prisma.$transaction(async (tx) => {
        // Upsert Profile (safeguard against trigger-created profiles)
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

        // Create Staff
        const staff = await tx.staff.create({
          data: {
            user_id: userId,
            tenant_id: tenantId!,
            staff_number: staffNumber,
            employee_type: createStaffDto.employeeType || 'full_time',
            designation: createStaffDto.designation || 'Staff',
            phone: createStaffDto.phone,
            hire_date: new Date(createStaffDto.hireDate),
            date_of_birth: createStaffDto.dateOfBirth ? new Date(createStaffDto.dateOfBirth) : new Date('1990-01-01'),
            gender: createStaffDto.gender || 'not_specified',
            employment_status: 'active',
            organization_id: await this.getTenantOrganizationId(tx, tenantId!),
          },
        });

        // Create Staff Department if provided
        if (createStaffDto.departmentId) {
          await tx.staff_departments.create({
            data: {
              tenant_id: tenantId!,
              staff_id: staff.id,
              department_id: createStaffDto.departmentId,
              is_primary: true,
            },
          });
        }

        return staff;
      });
    } catch (error) {
      // Rollback Auth User
      await this.supabase.auth.admin.deleteUser(userId);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new InternalServerErrorException(
        `Failed to create staff records: ${errorMessage}`,
      );
    }
  }

  private async getTenantOrganizationId(
    tx: Prisma.TransactionClient,
    tenantId: string,
  ): Promise<string> {
    // Find first organization for tenant
    const org = await tx.organizations.findFirst({
      where: { tenant_id: tenantId },
    });
    if (org) return org.id;

    // Fallback: This is risky if strict constraints.
    // E2E Note: Ensure Tenant has Organization.
    throw new Error('Tenant has no organization defined.');
  }

  async findAll() {
    return this.prisma.staff.findMany({
      include: {
        users: true, // For name
        staff_departments: {
          include: {
            departments: true,
          },
        },
      },
    });
  }

  async findOne(id: string) {
    return this.prisma.staff.findUnique({
      where: { id },
    });
  }

  async update(id: string, data: Prisma.staffUpdateInput) {
    return this.prisma.staff.update({
      where: { id },
      data,
    });
  }

  async remove(id: string) {
    return this.prisma.staff.delete({
      where: { id },
    });
  }
}
