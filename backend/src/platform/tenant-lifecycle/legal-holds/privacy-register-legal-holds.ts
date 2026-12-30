import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import type {
  DeletionLegalHoldPort,
  LegalHoldReading,
} from '../deletion-plan.ports';

/** The feature 24 rule: not released, and no expiry or a later one. */
const inForce = (now: Date) => ({
  released_at: null,
  OR: [{ expires_at: null }, { expires_at: { gt: now } }],
});

export type SubjectHoldReading = 'held' | 'clear' | 'unknown';

/**
 * Feature 83 FR-013: is one person held, by any identifier a hold may name
 * them by? `organizationIds` null means any school of the tenant. Pass the
 * transaction that decides: the register is locked against new rows until it
 * ends, so the answer still stands when it commits. A failed lock or read
 * answers 'unknown', never 'clear', and its transaction can do no more. Only
 * the row id is read.
 */
export async function readSubjectLegalHold(
  db: Pick<Prisma.TransactionClient, 'privacy_legal_holds' | '$queryRaw'>,
  subject: {
    tenantId: string;
    subjectRefs: string[];
    organizationIds: string[] | null;
  },
): Promise<SubjectHoldReading> {
  try {
    // SHARE conflicts with the ROW EXCLUSIVE lock of every writer and with no
    // other reader. It is table-wide: a hold written in any tenant waits.
    await db.$queryRaw(
      Prisma.sql`LOCK TABLE public.privacy_legal_holds IN SHARE MODE`,
    );
    const hold = await db.privacy_legal_holds.findFirst({
      where: {
        tenant_id: subject.tenantId,
        subject_ref: { in: subject.subjectRefs },
        ...(subject.organizationIds
          ? { organization_id: { in: subject.organizationIds } }
          : {}),
        ...inForce(new Date()),
      },
      select: { id: true },
    });
    return hold ? 'held' : 'clear';
  } catch {
    // The error is not logged: a database message can quote row values.
    new Logger('SubjectLegalHold').warn(
      'Legal-hold register read failed; the person is treated as not clear',
    );
    return 'unknown';
  }
}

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
        where: { tenant_id: tenantId, ...inForce(new Date()) },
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
