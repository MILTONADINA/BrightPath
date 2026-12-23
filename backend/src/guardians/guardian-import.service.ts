import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { assertInviterCanGrant } from '../onboarding/invitation-role-ceiling';
import { SCHOOL_IMPORT_AUTHORIZING_ROLES } from '../onboarding/inviter-authorizing-roles';
import { rollbackProvisionedAuthUser } from '../common/auth-user-rollback.helper';
import { normalizeAdmissionNumber } from '../students/student-admission-number.helper';
import { ImportGuardianLinkDto } from './dto/import-guardian-link.dto';
import { requirePortalAddress } from '../onboarding/invitation-reissue-delivery.helper';
import { commitGuardianImport } from './guardian-import.helper';
import {
  BackendProvisioningPending,
  beginBackendProvisioningSaga,
  compensateBackendProvisioningSaga,
  completeBackendProvisioningSaga,
  inviteProvisionedIdentity,
} from '../common/provisioning-saga.helper';

@Injectable()
export class GuardianImportService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject('SUPABASE_CLIENT') private readonly supabase: SupabaseClient,
  ) {}

  async importLink(
    dto: ImportGuardianLinkDto,
    actorUserId: string,
    tenantId: string,
    operationId = '',
  ) {
    if (!actorUserId || !tenantId) {
      throw new ForbiddenException('Authenticated tenant context is required');
    }
    const email = dto.email.trim().toLowerCase();
    const admission = normalizeAdmissionNumber(dto.admission_number);
    const student = await this.prisma.students.findFirst({
      where: {
        tenant_id: tenantId,
        admission_number: admission,
        deleted_at: null,
      },
      select: { id: true, organization_id: true },
    });
    if (!student) throw new NotFoundException('Active student not found');
    // SEC-F5: only the ADMIN/PRINCIPAL rows that admitted the route may
    // authorize the learner's school (ADR-006); a PARENT/staff row there may not.
    await assertInviterCanGrant(
      this.prisma,
      tenantId,
      actorUserId,
      'parent',
      student.organization_id,
      SCHOOL_IMPORT_AUTHORIZING_ROLES,
    );

    const frontendUrl = requirePortalAddress(process.env.FRONTEND_URL);
    const begun = await beginBackendProvisioningSaga(this.prisma, {
      tenantId,
      operationId:
        operationId.trim() ||
        `guardian-import:${actorUserId}:${email}:${admission}`,
      email,
      role: 'parent',
      organizationId: student.organization_id,
      source: 'backend-guardian-import',
      frontendUrl,
      expectedResources: ['guardian', 'profile', 'public_user', 'role'],
      effect: dto,
    });
    if (begun.status === 'completed') {
      return {
        provisioning_status: 'completed',
        reconciliation_id: begun.reconciliationId,
      };
    }
    const saga = begun.saga;

    let freshAuthId: string | null = null;
    let delivery: 'confirmed' | 'in_doubt' = 'confirmed';
    let preTerminalMetadata: typeof saga.metadata | null = null;
    try {
      const result = await commitGuardianImport({
        prisma: this.prisma,
        dto,
        tenantId,
        email,
        student,
        onFreshAuth: (userId) => {
          freshAuthId = userId;
        },
        provisionFreshIdentity: async () => {
          const identity = await inviteProvisionedIdentity(
            this.prisma,
            this.supabase,
            saga,
            {
              full_name: `${dto.first_name} ${dto.last_name}`,
              tenant_id: tenantId,
              role: 'parent',
            },
          );
          freshAuthId = identity.user.id;
          delivery = identity.delivery;
          return identity.user.id;
        },
        completeProvisioning: (tx, accountId) => {
          // The terminal transition is inside the domain transaction, whereas
          // a fresh Auth transition is already durable outside it. Retain that
          // pre-terminal stage in case the transaction later rolls back.
          preTerminalMetadata = saga.metadata;
          return completeBackendProvisioningSaga(tx, saga, delivery, accountId);
        },
      });
      return result;
    } catch (error) {
      if (!freshAuthId && saga.metadata.stage === 'failed') throw error;
      if (error instanceof BackendProvisioningPending && !freshAuthId) {
        throw error;
      }
      if (preTerminalMetadata) saga.metadata = preTerminalMetadata;
      await compensateBackendProvisioningSaga(this.prisma, saga, () =>
        freshAuthId
          ? rollbackProvisionedAuthUser(this.supabase, freshAuthId)
          : Promise.resolve(),
      );
      throw error;
    }
  }
}
