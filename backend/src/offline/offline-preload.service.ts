import { Inject, Injectable, Optional } from '@nestjs/common';
import { OFFLINE_RECOVERY_OPERATIONS } from '../common/graph-offline-recovery-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { OfflinePreloadBundle } from './offline-preload-bundle.helper';
import {
  OFFLINE_RECOVERY_ISSUANCE,
  OfflineRecoveryIssuancePolicy,
} from './offline-recovery-issuance.helper';
import type { OfflineRecoveryIssuance } from './offline-recovery-issuance.helper';
import { loadPreloadAttendance } from './offline-preload-attendance.util';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import {
  narrowPreloadScopeToAdmitted,
  resolveOfflinePreloadOrganizationScope,
  resolveOfflinePreloadTenant,
} from './offline-preload-scope.helper';

/**
 * Offline preload bundle consumed by the portal/PWA sync service
 * (apps/portal/src/lib/offline/sync-service.ts → preloadOfflineData()).
 * Seeds IndexedDB with the tenant's core reference + recent transactional
 * data so daily workflows keep working offline (CLAUDE.md rule 6).
 *
 * Every query is tenant-scoped from the caller's JWT (never the client),
 * soft-deleted rows are excluded where the table supports it, and each
 * collection is capped so the bundle stays small on low-end 2GB / 3G
 * devices. Transactional collections (attendance) are date-windowed.
 *
 * Feature 28 FR-001 / FR-003: the profile admission for `offline.preload` is
 * asserted before any domain read (RELEASE.OPERATION.DISABLED otherwise), and
 * the bundle is stamped with the profile in force plus only the operations it
 * admits for the caller's schools.
 */

export type {
  OfflinePreloadBundle,
  OfflinePreloadProfileStamp,
  PreloadAttendance,
  PreloadClass,
  PreloadMessage,
  PreloadStudent,
  PreloadSubject,
} from './offline-preload-bundle.helper';

const CAP_STUDENTS = 1000;
const CAP_CLASSES = 500;
const CAP_SUBJECTS = 500;
const CAP_ATTENDANCE = 1000;
const CAP_MESSAGES = 200;
const ATTENDANCE_WINDOW_DAYS = 30;

@Injectable()
export class OfflinePreloadService {
  private readonly issuance: OfflineRecoveryIssuance;

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(OFFLINE_RECOVERY_ISSUANCE)
    issuance?: OfflineRecoveryIssuance,
  ) {
    // No provider means the default policy in force, which denies (fail closed).
    this.issuance = issuance ?? new OfflineRecoveryIssuancePolicy(prisma);
  }

  /** Admitted, tenant- and school-scoped offline bundle (feature 28 stamp). */
  async preload(userId: string): Promise<OfflinePreloadBundle> {
    // Identity read only, then admission, before any role or domain read.
    const tenantId = await resolveOfflinePreloadTenant(this.prisma, userId);
    const ctx = await this.issuance.admit(tenantId, userId, 'offline.preload');
    const offline_profile = {
      ...ctx.stamp,
      operations: this.issuance.filterOperations(
        OFFLINE_RECOVERY_OPERATIONS,
        ctx,
      ),
    };
    const empty: OfflinePreloadBundle = {
      students: [],
      classes: [],
      subjects: [],
      attendance: [],
      messages: [],
      offline_profile,
    };
    if (!tenantId) return empty;
    const organizationScope = narrowPreloadScopeToAdmitted(
      await resolveOfflinePreloadOrganizationScope(this.prisma, tenantId, userId),
      ctx.organizationIds,
    );

    const attendanceSince = new Date();
    attendanceSince.setUTCDate(
      attendanceSince.getUTCDate() - ATTENDANCE_WINDOW_DAYS,
    );

    const [students, classes, subjects, attendance, messages] =
      await Promise.all([
        this.prisma.students.findMany({
          where: {
            tenant_id: tenantId,
            deleted_at: null,
            ...requiredOrganizationRecordScopeWhere(organizationScope),
          },
          select: {
            id: true,
            organization_id: true,
            admission_number: true,
            first_name: true,
            last_name: true,
            current_status: true,
            photo_url: true,
            updated_at: true,
          },
          orderBy: { updated_at: 'desc' },
          take: CAP_STUDENTS,
        }),
        this.prisma.classes.findMany({
          where: {
            tenant_id: tenantId,
            ...requiredOrganizationRecordScopeWhere(organizationScope),
          },
          select: {
            id: true,
            name: true,
            code: true,
            grade_level_id: true,
            academic_year_id: true,
            class_teacher_id: true,
            is_active: true,
            updated_at: true,
          },
          orderBy: { updated_at: 'desc' },
          take: CAP_CLASSES,
        }),
        this.prisma.subjects.findMany({
          where: { tenant_id: tenantId },
          select: {
            id: true,
            name: true,
            code: true,
            category: true,
            is_active: true,
            updated_at: true,
          },
          orderBy: { updated_at: 'desc' },
          take: CAP_SUBJECTS,
        }),
        loadPreloadAttendance(
          this.prisma,
          tenantId,
          attendanceSince,
          CAP_ATTENDANCE,
          organizationScope,
        ),
        this.prisma.messages.findMany({
          // Only messages the caller is a PARTY to (sender or recipient) — the
          // preload bundle must not leak tenant-wide private correspondence to
          // any staff member. Mirrors communication-student-thread scoping.
          where: {
            tenant_id: tenantId,
            OR: [
              { sender_id: userId },
              {
                message_recipients: {
                  some: { recipient_id: userId, deleted_at: null },
                },
              },
            ],
          },
          select: {
            id: true,
            sender_id: true,
            subject: true,
            body: true,
            sent_at: true,
            created_at: true,
          },
          orderBy: { created_at: 'desc' },
          take: CAP_MESSAGES,
        }),
      ]);

    return {
      students,
      classes,
      subjects,
      attendance,
      messages,
      offline_profile,
    };
  }
}
