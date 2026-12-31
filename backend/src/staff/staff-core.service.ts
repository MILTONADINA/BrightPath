import {
  Injectable,
  Inject,
  InternalServerErrorException,
  ConflictException,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseClient } from '@supabase/supabase-js';
import { CreateStaffDto } from './dto/create-staff.dto';
import { StaffCoreCrudService } from './staff-core-crud.service';
import { generateStaffNumber } from './staff-number.util';
import { rollbackProvisionedAuthUser } from '../common/auth-user-rollback.helper';
import {
  assertStaffHireDatePresent,
  createStaffDatabaseRows,
} from './staff-core-create.helper';
import { rethrowStaffCreateFailure } from './staff-core-create-error.helper';
import { StaffIdentityCollision } from './staff-identity-attachment.helper';
import * as directory from './staff-directory-select';
import {
  type StaffRecordUpdateArgs,
  updateStaffRecord,
} from './staff-update.helper';
import { StaffSeatReservation } from './staff-seat-reservation.helper';
import * as provisioning from './staff-provisioning-context.helper';
import {
  BackendProvisioningPending,
  beginBackendProvisioningSaga,
  compensateBackendProvisioningSaga,
  completeBackendProvisioningSaga,
  inviteProvisionedIdentity,
  rejectBackendProvisioningIdentity,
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
    authorizingRoles?: readonly string[],
    grantedSchool?: string,
  ) {
    assertStaffHireDatePresent(createStaffDto);
    // School scope + role ceiling from the issuing route's own @Roles rows
    // (SEC-F5-REV), before any invitation needs compensation.
    const context = await provisioning.resolveAuthorizedStaffProvisioning(
      this.prisma,
      { creatorId, tenantId, dto: createStaffDto, authorizingRoles, grantedSchool }, // prettier-ignore
    );
    tenantId = context.tenantId;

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
        where: {
          tenant_id: tenantId,
          organization_id: context.organizationId,
          user_id: begun.accountId,
        },
      });
      if (existing) return existing;
      throw new ConflictException('Completed staff provisioning is incomplete');
    }
    const saga = begun.saga;
    // FR-002: hold the seat before the provider effect; a denial sends no invite.
    const seatReservationId = await this.seats.holdOrCloseSaga(
      context.tenantId,
      saga,
    );
    const identity = await this.seats.guardEffect(
      context.tenantId,
      seatReservationId,
      saga.id,
      () =>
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
        if (error instanceof StaffIdentityCollision) {
          await rejectBackendProvisioningIdentity(this.prisma, saga);
        } else {
          await compensateBackendProvisioningSaga(this.prisma, saga, () =>
            rollbackProvisionedAuthUser(this.supabase, userId),
          );
        }
      } catch (cleanupError) {
        if (cleanupError instanceof BackendProvisioningPending) {
          throw cleanupError;
        }
        throw new InternalServerErrorException(
          'Failed to create staff records and auth rollback could not be confirmed',
        );
      } finally {
        // FR-002: release only on saga proof of 'failed'; ambiguity keeps the hold.
        await this.seats.settleQuietly(
          context.tenantId,
          seatReservationId,
          saga.id,
        );
      }
      rethrowStaffCreateFailure(error);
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
