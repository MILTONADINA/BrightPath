import {
  Injectable,
  Inject,
  BadRequestException,
  InternalServerErrorException,
  ConflictException,
  NotFoundException,
  HttpException,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { Prisma } from '@prisma/client';
import { SupabaseClient } from '@supabase/supabase-js';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { StaffCoreCrudService } from './staff-core-crud.service';
import { generateStaffNumber } from './staff-number.util';

@Injectable()
export class StaffCoreService {
  constructor(
    private prisma: PrismaService,
    @Inject('SUPABASE_CLIENT') private supabase: SupabaseClient,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
    private crudService: StaffCoreCrudService,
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

    const staffNumber = createStaffDto.staffNumber || generateStaffNumber();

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
            // profiles.phone is nullable (String?) — store null when omitted.
            phone: createStaffDto.phone ?? null,
            status: 'active',
            created_at: new Date(),
            updated_at: new Date(),
          },
          update: {
            full_name: createStaffDto.fullName,
            phone: createStaffDto.phone ?? null,
            tenant_id: tenantId,
          },
        });

        const staff = await tx.staff.create({
          data: {
            user_id: userId,
            // The name/email/phone HR directory renders + searches the staff row
            // via the profile_id-joined `profiles` relation (a sibling of `users`,
            // NOT staff.users.profiles). The profiles row above is upserted keyed
            // by `userId`, so profile_id MUST be stamped with the same id or the
            // relation resolves null and the staff renders blank/unsearchable.
            profile_id: userId,
            tenant_id: tenantId,
            staff_number: staffNumber,
            employee_type: createStaffDto.employeeType || 'full_time',
            designation: createStaffDto.designation || 'Staff',
            department: createStaffDto.departmentId,
            // staff.phone is NOT NULL (String @db.VarChar(20)) — write '' (not
            // null) when the optional phone is omitted, else Prisma rejects it.
            phone: createStaffDto.phone ?? '',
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
          tenantId: tenantId,
          userId: creatorId,
          action: 'CREATE',
          resourceType: 'Staff',
          resourceId: staff.id,
          changes: {
            email: createStaffDto.email,
            staffNumber,
            designation: createStaffDto.designation,
          },
        });

        return staff;
      });
    } catch (error) {
      await this.supabase.auth.admin.deleteUser(userId);
      // A deliberately-thrown HttpException (e.g. NotFound 'Tenant has no
      // organization defined', or a validation 400) already carries the correct
      // client status — re-throw it as-is. Wrapping it in a 500 would mask the
      // real status AND fire a false Sentry alert.
      if (error instanceof HttpException) {
        throw error;
      }
      // A duplicate staff_number (unique[tenant_id, staff_number]) is a client
      // conflict, not a server fault — 409, not a 500 + false Sentry alert. The
      // wrapping InternalServerError would otherwise mask P2002 from the filter.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A staff member with this staff number already exists',
        );
      }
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

  // ── Delegated to StaffCoreCrudService ──

  getStats(tenantId: string) {
    return this.crudService.getStats(tenantId);
  }

  findAll(params: Parameters<StaffCoreCrudService['findAll']>[0]) {
    return this.crudService.findAll(params);
  }

  findOne(id: string, tenantId: string) {
    return this.crudService.findOne(id, tenantId);
  }

  update(id: string, tenantId: string, dto: UpdateStaffDto) {
    return this.crudService.update(id, tenantId, dto);
  }

  remove(id: string, tenantId: string) {
    return this.crudService.remove(id, tenantId);
  }
}
