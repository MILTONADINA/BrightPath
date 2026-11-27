import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { writeAuditDisclosureReceipt } from './audit-disclosure.helper';
import type {
  SecurityAuditApproveGrantDto,
  SecurityAuditRequestGrantDto,
} from './dto/security-audit.dto';

/** O-05-2: at most 60 minutes per elevation; expiry is mandatory. */
export const AUDIT_GRANT_MAX_MINUTES = 60;

export interface AuditGrantActor {
  userId: string;
  correlationId: string | null;
}

/**
 * FR-010 exceptional support disclosure: requested by one principal,
 * approved by a second, distinct principal (never the requester or the
 * grantee), purpose-bound and time-limited. Each step writes its own
 * disclosure receipt under the auditor-of-the-auditor path. Capability
 * checks (request, approve; deny-by-default) happen in the controller.
 */
@Injectable()
export class AuditAccessGrantService {
  constructor(private readonly prisma: PrismaService) {}

  private view(row: {
    id: string;
    tenant_id: string;
    grantee_id: string;
    purpose: string;
    requested_at: Date;
    approved_at: Date | null;
    expires_at: Date;
    revoked_at: Date | null;
  }) {
    const now = Date.now();
    const status = row.revoked_at
      ? 'REVOKED'
      : row.expires_at.getTime() <= now
        ? 'EXPIRED'
        : row.approved_at
          ? 'ACTIVE'
          : 'PENDING_APPROVAL';
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      grantee_id: row.grantee_id,
      purpose: row.purpose,
      status,
      requested_at: row.requested_at.toISOString(),
      approved_at: row.approved_at?.toISOString() ?? null,
      expires_at: row.expires_at.toISOString(),
      revoked_at: row.revoked_at?.toISOString() ?? null,
    };
  }

  async request(actor: AuditGrantActor, dto: SecurityAuditRequestGrantDto) {
    const prior = await this.prisma.audit_exceptional_grants.findFirst({
      where: { tenant_id: dto.tenant_id, intent_id: dto.intent_id },
    });
    if (prior) {
      const same =
        prior.requester_id === actor.userId &&
        prior.grantee_id === dto.grantee_id &&
        prior.purpose === dto.purpose &&
        prior.purpose_reference === dto.purpose_reference;
      if (!same) {
        throw new DomainException(
          ErrorCode.AUDIT_INTENT_CONFLICT,
          'Intent reused for another request',
        );
      }
      return this.view(prior);
    }
    const minutes = Math.min(dto.duration_minutes, AUDIT_GRANT_MAX_MINUTES);
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.audit_exceptional_grants.create({
        data: {
          tenant_id: dto.tenant_id,
          grantee_id: dto.grantee_id,
          requester_id: actor.userId,
          purpose: dto.purpose,
          purpose_reference: dto.purpose_reference,
          intent_id: dto.intent_id,
          requested_at: now,
          expires_at: new Date(now.getTime() + minutes * 60_000),
        },
      });
      await writeAuditDisclosureReceipt(tx, {
        tenantId: dto.tenant_id,
        actorId: actor.userId,
        support: true,
        kind: 'GRANT_REQUESTED',
        route: 'POST /audit-logs/access-grants',
        purpose: dto.purpose,
        grantId: row.id,
        correlationId: actor.correlationId,
      });
      return this.view(row);
    });
  }

  async approve(
    actor: AuditGrantActor,
    grantId: string,
    dto: SecurityAuditApproveGrantDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const grant = await tx.audit_exceptional_grants.findFirst({
        where: { id: grantId, tenant_id: dto.tenant_id },
      });
      if (!grant)
        throw new DomainException(
          ErrorCode.AUDIT_GRANT_NOT_FOUND,
          'Grant not found',
        );
      if (grant.approved_at) return this.view(grant);
      const invalid =
        actor.userId === grant.requester_id ||
        actor.userId === grant.grantee_id ||
        grant.revoked_at !== null ||
        grant.expires_at.getTime() <= Date.now();
      if (invalid) {
        throw new DomainException(
          ErrorCode.AUDIT_GRANT_INVALID,
          'This grant cannot be approved',
        );
      }
      const updated = await tx.audit_exceptional_grants.updateMany({
        where: {
          id: grantId,
          tenant_id: dto.tenant_id,
          approved_at: null,
          revoked_at: null,
        },
        data: { approver_id: actor.userId, approved_at: new Date() },
      });
      if (updated.count !== 1) {
        throw new DomainException(
          ErrorCode.AUDIT_GRANT_INVALID,
          'This grant cannot be approved',
        );
      }
      await writeAuditDisclosureReceipt(tx, {
        tenantId: dto.tenant_id,
        actorId: actor.userId,
        support: true,
        kind: 'GRANT_APPROVED',
        route: 'POST /audit-logs/access-grants/:id/approve',
        purpose: grant.purpose,
        grantId,
        correlationId: actor.correlationId,
      });
      const row = await tx.audit_exceptional_grants.findFirst({
        where: { id: grantId, tenant_id: dto.tenant_id },
      });
      return this.view(row ?? grant);
    });
  }

  async revoke(actor: AuditGrantActor, grantId: string, tenantId: string) {
    return this.prisma.$transaction(async (tx) => {
      const grant = await tx.audit_exceptional_grants.findFirst({
        where: { id: grantId, tenant_id: tenantId },
      });
      if (!grant)
        throw new DomainException(
          ErrorCode.AUDIT_GRANT_NOT_FOUND,
          'Grant not found',
        );
      if (grant.revoked_at) return this.view(grant);
      await tx.audit_exceptional_grants.updateMany({
        where: { id: grantId, tenant_id: tenantId, revoked_at: null },
        data: { revoked_at: new Date(), revoked_by: actor.userId },
      });
      await writeAuditDisclosureReceipt(tx, {
        tenantId,
        actorId: actor.userId,
        support: true,
        kind: 'GRANT_REVOKED',
        route: 'POST /audit-logs/access-grants/:id/revoke',
        purpose: grant.purpose,
        grantId,
        correlationId: actor.correlationId,
      });
      return this.view({ ...grant, revoked_at: new Date() });
    });
  }
}
