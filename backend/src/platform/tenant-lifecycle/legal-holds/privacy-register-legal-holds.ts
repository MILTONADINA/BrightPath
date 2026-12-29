import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import type {
  DeletionLegalHoldPort,
  LegalHoldReading,
} from '../deletion-plan.ports';

/**
 * BP-TENANT-DELETE-001 (feature 36 FR-019): the deletion plan's legal-hold
 * reading, from the privacy_legal_holds register only. A hold kept by another
 * module (conduct, counseling, files, evidence, security incidents,
 * discussions) is NOT read here.
 *
 * A register row names a person and has no data class or store, so ANY hold in
 * force in the tenant, in any school, holds everything (for counsel to confirm).
 * "In force" is the feature 24 rule: not released, and no expiry or a later one
 * (locale-policy-erasure.helper.ts activeHold). Only the row id is read, so
 * ground, authority and subject cannot reach a plan, a log or a response.
 */
@Injectable()
export class PrivacyRegisterLegalHolds implements DeletionLegalHoldPort {
  private readonly logger = new Logger(PrivacyRegisterLegalHolds.name);

  constructor(private readonly prisma: PrismaService) {}

  async activeHolds(tenantId: string): Promise<LegalHoldReading> {
    try {
      // One row is enough: it holds everything. The oldest, so the cited
      // reference is stable while that hold stands.
      const hold = await this.prisma.privacy_legal_holds.findFirst({
        where: {
          tenant_id: tenantId,
          released_at: null,
          OR: [{ expires_at: null }, { expires_at: { gt: new Date() } }],
        },
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        select: { id: true },
      });
      return {
        status: 'known',
        holds: hold ? [{ hold_ref: hold.id, data_class: '*', store: '*' }] : [],
      };
    } catch {
      // The error is not logged: a database message can quote row values.
      this.logger.warn('Legal-hold register read failed; every item is held');
      return { status: 'unknown' };
    }
  }
}
