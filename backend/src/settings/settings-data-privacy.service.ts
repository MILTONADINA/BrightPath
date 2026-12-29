import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { LifecycleRefusalException } from '../locale-policy/locale-policy-lifecycle.refusal';
import { PrismaService } from '../prisma/prisma.service';
import { RequestDataDeletionDto } from './dto/data-privacy.dto';

const PRIVACY_CATEGORY = 'data_privacy';
const DELETION_KEY = 'deletion_request';

/**
 * Tenant-scoped data-privacy writes. tenant_id and the requesting user are
 * always supplied by the controller from the JWT — never from the request body.
 *
 * `requestDataDeletion` records a right-to-erasure request (pending) and writes
 * an audit-log entry. It deliberately does NOT perform an immediate, unattended
 * destructive delete of tenant data — that runs out-of-band after review, which
 * is why the portal must surface a "request recorded" message, not a fabricated
 * "permanently removed" confirmation.
 */
@Injectable()
export class SettingsDataPrivacyService {
  constructor(private readonly prisma: PrismaService) {}

  async requestDataDeletion(
    tenantId: string,
    userId: string | undefined,
    dto: RequestDataDeletionDto,
  ) {
    const requestedAt = new Date().toISOString();
    const value = {
      status: 'pending',
      requested_by: userId ?? null,
      requested_at: requestedAt,
      reason: dto.reason ?? null,
      categories: dto.categories ?? [],
    } as Prisma.InputJsonValue;

    // Atomic: the pending erasure-request row and its mandatory compliance
    // audit entry must commit together. Run separately, an audit-insert failure
    // would leave a persisted 'pending' deletion request with NO audit trail
    // (or vice-versa) — a compliance divergence on a right-to-erasure record.
    const record = await this.prisma.$transaction(async (tx) => {
      // LC-005: the request covers the whole tenant, so a hold in force in any
      // of its schools refuses it.
      const hold = await tx.privacy_legal_holds.findFirst({
        where: {
          tenant_id: tenantId,
          released_at: null,
          OR: [{ expires_at: null }, { expires_at: { gt: new Date() } }],
        },
        select: { id: true },
      });
      if (hold) throw new LifecycleRefusalException('LOCALE.HOLD.ACTIVE');

      const settings = await tx.system_settings.upsert({
        where: {
          tenant_id_category_key: {
            tenant_id: tenantId,
            category: PRIVACY_CATEGORY,
            key: DELETION_KEY,
          },
        },
        update: { value, updated_by: userId, updated_at: new Date() },
        create: {
          tenant_id: tenantId,
          category: PRIVACY_CATEGORY,
          key: DELETION_KEY,
          value,
          updated_by: userId,
        },
      });

      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: userId ?? null,
          action: 'data_deletion_requested',
          resource_type: 'tenant',
          resource_id: tenantId,
          status: 'pending',
          changes: value,
        },
      });

      return settings;
    });

    return { id: record.id, status: 'pending', requested_at: requestedAt };
  }
}
