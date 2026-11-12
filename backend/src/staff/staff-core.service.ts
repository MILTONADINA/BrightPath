import {
  Injectable,
  Inject,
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
import { StaffCoreCrudService } from './staff-core-crud.service';
import { generateStaffNumber } from './staff-number.util';
import { rollbackProvisionedAuthUser } from '../common/auth-user-rollback.helper';
import { assertInviterCanGrant } from '../onboarding/invitation-role-ceiling';
import {
  assertStaffHireDatePresent,
  createStaffDatabaseRows,
} from './staff-core-create.helper';
import * as directory from './staff-directory-select';
import {
  type StaffRecordUpdateArgs,
  updateStaffRecord,
} from './staff-update.helper';
import { StaffSeatReservation } from './staff-seat-reservation.helper';
import { resolveStaffProvisioningContext } from './staff-provisioning-context.helper';
import {
  BackendProvisioningPending,
  beginBackendProvisioningSaga,
  compensateBackendProvisioningSaga,
  completeBackendProvisioningSaga,
  inviteProvisionedIdentity,
} from '../common/provisioning-saga.helper';

@Injectable()
export class StaffCoreService {
  constructor(
    private prisma: PrismaService,
    @Inject('SUPABASE_CLIENT') private supabase: SupabaseClient,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
    private crudService: StaffCoreCrudService,
    private seats: StaffSeatReservation,
  ) {}

  async create(
    createStaffDto: CreateStaffDto,
    creatorId: string,
    tenantId?: string,
    operationId = '',
  ) {
    assertStaffHireDatePresent(createStaffDto);
    const context = await resolveStaffProvisioningContext(
      this.prisma,
      creatorId,
      tenantId,
      createStaffDto.organizationId,
    );
    tenantId = context.tenantId;

    // Reject an excessive role before any invitation needs compensation.
    await assertInviterCanGrant(
      this.prisma,
      tenantId,
      creatorId,
      createStaffDto.role,
      context.organizationId,
    );

    const requestedStaffNumber = createStaffDto.staffNumber?.trim() || null;
    const staffNumber = requestedStaffNumber || generateStaffNumber();
    const begun = await beginBackendProvisioningSaga(this.prisma, {
      tenantId,
      operationId:
        operationId.trim() ||
        `staff-create:${creatorId}:${createStaffDto.email.trim().toLowerCase()}`,
      email: createStaffDto.email,
      role: createStaffDto.role,
      organizationId: context.organizationId,
      source: 'backend-staff-create',
      frontendUrl: process.env.FRONTEND_URL ?? '',
      expectedResources: ['profile', 'public_user', 'staff'],
      // A fallback number is generated only after the pre-effect reservation.
      // It is not caller intent: including its randomness in the fingerprint
      // would make a retry of the same operation conflict with its own attempt.
      effect: { ...createStaffDto, staffNumber: requestedStaffNumber },
    });
    if (begun.status === 'completed') {
      const existing = await this.prisma.staff.findFirst({
        where: { tenant_id: tenantId, user_id: begun.accountId },
      });
      if (existing) return existing;
      throw new ConflictException('Completed staff provisioning is incomplete');
    }
    const saga = begun.saga;
    // FR-002: hold the seat before the provider effect; a denial sends no invite.
    const seatReservationId = await this.seats.holdOrCloseSaga(context.tenantId, saga);
    const identity = await this.seats.guardEffect(context.tenantId, seatReservationId, saga.id, () =>
      inviteProvisionedIdentity(this.prisma, this.supabase, saga, {
        full_name: createStaffDto.fullName,
        tenant_id: context.tenantId,
      }),
    );
    const userId = identity.user.id;
    // Completion mutates the in-memory saga after its UPDATE succeeds inside
    // the transaction. Preserve the last externally durable stage so a commit
    // rejection/rollback cannot make compensation compare against a stage that
    // never committed. If the commit actually landed, that conservative CAS
    // simply loses and returns the completed reconciliation identity.
    const preTransactionMetadata = saga.metadata;

    let outcome: {
      created: Awaited<ReturnType<typeof createStaffDatabaseRows>>;
      completion: Awaited<ReturnType<typeof completeBackendProvisioningSaga>>;
    };
    try {
      outcome = await this.prisma.$transaction(async (tx) => {
        const created = await createStaffDatabaseRows({
          tx,
          auditService: this.auditService,
          createStaffDto,
          creatorId,
          tenantId,
          organizationId: context.organizationId,
          userId,
          staffNumber,
          seatReservationId,
        });
        const completion = await completeBackendProvisioningSaga(
          tx,
          saga,
          identity.delivery,
        );
        return { created, completion };
      });
    } catch (error) {
      saga.metadata = preTransactionMetadata;
      try {
        await compensateBackendProvisioningSaga(this.prisma, saga, () =>
          rollbackProvisionedAuthUser(this.supabase, userId),
        );
      } catch (cleanupError) {
        if (cleanupError instanceof BackendProvisioningPending) {
          throw cleanupError;
        }
        throw new InternalServerErrorException(
          'Failed to create staff records and auth rollback could not be confirmed',
        );
      } finally {
        // FR-002: release only on saga proof of 'failed'; ambiguity keeps the hold.
        await this.seats.settleQuietly(context.tenantId, seatReservationId, saga.id);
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
      throw new InternalServerErrorException('Failed to create staff records');
    }
    return identity.delivery === 'confirmed'
      ? outcome.created
      : { ...outcome.created, ...outcome.completion };
  }

  getStats(...args: Parameters<StaffCoreCrudService['getStats']>) {
    return this.crudService.getStats(...args);
  }

  // FR-017/FR-014: minimized directory projection, capped, with completeness.
  findAll(params: directory.StaffDirectoryQuery) {
    return directory.findStaffDirectoryPage(this.prisma, params);
  }

  findOne(...args: directory.StaffDirectoryRecordArgs) {
    return directory.findStaffDirectoryRecord(this.prisma, ...args);
  }

  /** FR-017: data-class check before any write; update + audit in one tx. */
  update(...args: StaffRecordUpdateArgs) {
    return updateStaffRecord(this.prisma, ...args);
  }

  remove(...args: Parameters<StaffCoreCrudService['remove']>) {
    return this.crudService.remove(...args);
  }
}
