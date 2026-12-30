import { Injectable, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthorizationSnapshot } from './authorization-snapshot.helper';
import { AuthorizationSnapshotService } from './authorization-snapshot.service';
import {
  claimEffect,
  effectDigest,
  settleEffect,
} from './ceremony-effect.helper';
import { contactDigest } from './application-intake-policy.helper';
import type { AuthCeremoniesSubmitApplicationDto } from './dto/auth-ceremonies-application.dto';

/**
 * FR-005 / US-05.5: one minimum-data application per intent. Disabled in
 * release 1 (BP-APPLICATION-SUBMIT-001 is list B); the controller's release
 * guard denies first. Once admitted:
 *  - the effect ledger makes a lost response replay the same reference;
 *  - a duplicate contact inside the school is flagged for scoped review and
 *    answered exactly like a new submission (no status of another applicant);
 *  - only `applications_intake` is written: no principal, guardian, payer or
 *    membership is created (BP-BLUEPRINT-0109); feature 04 owns the chain.
 */
@Injectable()
export class ApplicationIntakeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthorizationSnapshotService,
  ) {}

  async submit(
    s: AuthorizationSnapshot,
    dto: AuthCeremoniesSubmitApplicationDto,
  ): Promise<{ received: true; reference: string }> {
    // INV-TENANCY-012: a missing tenant is refused, never coerced to ''.
    const tenantId = s.tenantId;
    if (!tenantId) {
      throw new ForbiddenException('Tenant context required');
    }
    this.authz.require(s, {
      capability: 'application.submit',
      tenantId,
      leafSchoolId: dto.organization_id,
    });
    const schoolId = dto.organization_id;
    const contact = contactDigest(schoolId, dto.contact_email);
    const key = {
      operation: 'applications.submit' as const,
      actorId: s.subjectId,
      scope: `${tenantId}:${schoolId}`,
      intentId: dto.intent_id,
      digest: effectDigest({ ...dto }),
    };
    return this.prisma.$transaction(async (tx) => {
      const claim = await claimEffect(tx, key);
      if (claim.kind === 'replay' && claim.resultRef) {
        return { received: true as const, reference: claim.resultRef };
      }
      const duplicate = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT id FROM public.applications_intake
         WHERE tenant_id = ${tenantId}::uuid AND organization_id = ${schoolId}::uuid
           AND contact_digest = ${contact}
         LIMIT 1`);
      const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        INSERT INTO public.applications_intake
          (tenant_id, organization_id, intent_id, intended_period,
           applicant_given_name, applicant_family_name, applicant_date_of_birth,
           contact_email, contact_digest, locale, duplicate_candidate, submitted_by)
        VALUES (${tenantId}::uuid, ${schoolId}::uuid, ${dto.intent_id}, ${dto.intended_period},
                ${dto.applicant_given_name}, ${dto.applicant_family_name},
                ${dto.applicant_date_of_birth}::date, ${dto.contact_email}, ${contact},
                ${dto.locale ?? null}, ${duplicate.length > 0}, ${s.subjectId}::uuid)
        RETURNING id`);
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          school_id: schoolId,
          user_id: s.subjectId,
          action: 'application.submitted',
          resource_type: 'applications_intake',
          resource_id: rows[0].id,
          status: 'success',
        },
      });
      await settleEffect(tx, key, rows[0].id);
      return { received: true as const, reference: rows[0].id };
    });
  }
}
