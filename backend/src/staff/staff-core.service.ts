import {
  Injectable,
  Inject,
  BadRequestException,
  InternalServerErrorException,
  ConflictException,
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
import { rollbackProvisionedAuthUser } from '../common/auth-user-rollback.helper';
import { assertInviterCanGrant } from '../onboarding/invitation-role-ceiling';
import { createStaffDatabaseRows } from './staff-core-create.helper';
import { resolveStaffProvisioningContext } from './staff-provisioning-context.helper';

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
    const context = await resolveStaffProvisioningContext(
      this.prisma,
      creatorId,
      tenantId,
      createStaffDto.organizationId,
    );
    tenantId = context.tenantId;

    // Authorization is deterministic and tenant-scoped, so reject an excessive
    // role before Supabase sends any invitation that would need compensation.
    await assertInviterCanGrant(
      this.prisma,
      tenantId,
      creatorId,
      createStaffDto.role,
    );

    const staffNumber = createStaffDto.staffNumber || generateStaffNumber();

    const authResult = await this.supabase.auth.admin.inviteUserByEmail(
      createStaffDto.email,
      {
        data: {
          full_name: createStaffDto.fullName,
          tenant_id: tenantId,
          // Invitation metadata is UX context only. The transaction below
          // creates the tenant-scoped authoritative user_roles row.
          role: createStaffDto.role,
        },
      },
    );

    if (!authResult || authResult.error !== null || !authResult.data?.user) {
      throw new BadRequestException(
        `Failed to create auth user: ${authResult?.error?.message ?? 'unknown error'}`,
      );
    }

    const userId = authResult.data.user.id;

    try {
      return await this.prisma.$transaction((tx) =>
        createStaffDatabaseRows({
          tx,
          auditService: this.auditService,
          createStaffDto,
          creatorId,
          tenantId,
          organizationId: context.organizationId,
          userId,
          staffNumber,
        }),
      );
    } catch (error) {
      try {
        await rollbackProvisionedAuthUser(this.supabase, userId);
      } catch {
        throw new InternalServerErrorException(
          'Failed to create staff records and auth rollback could not be confirmed',
        );
      }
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

  remove(id: string, tenantId: string, actorUserId: string) {
    return this.crudService.remove(id, tenantId, actorUserId);
  }
}
