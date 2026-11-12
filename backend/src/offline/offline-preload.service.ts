import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { loadPreloadAttendance } from './offline-preload-attendance.util';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import { resolveOfflinePreloadScope } from './offline-preload-scope.helper';
import { assertOfflinePreloadBundleListed } from './offline-preload-profile-gate.helper';
import {
  assertOfflineJourneyAdmitted,
  OfflineJourneyDescriptor,
  STAFF_PRELOAD_JOURNEY_DESCRIPTOR,
} from './offline-journey-descriptor';
import type { OfflinePreloadBundle } from './offline-preload.types';
import {
  describePreloadDataset,
  PRELOAD_DATASET_ROW_CAPS,
} from './offline-preload-dataset.helper';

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
 */

const CAP_STUDENTS = PRELOAD_DATASET_ROW_CAPS.students;
const CAP_CLASSES = PRELOAD_DATASET_ROW_CAPS.classes;
const CAP_SUBJECTS = PRELOAD_DATASET_ROW_CAPS.subjects;
const CAP_ATTENDANCE = PRELOAD_DATASET_ROW_CAPS.attendance;
const CAP_MESSAGES = PRELOAD_DATASET_ROW_CAPS.messages;
const ATTENDANCE_WINDOW_DAYS = 30;

export type {
  PreloadStudent,
  PreloadClass,
  PreloadSubject,
  PreloadAttendance,
  PreloadMessage,
  OfflinePreloadBundle,
} from './offline-preload.types';

@Injectable()
export class OfflinePreloadService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Tenant-scoped offline bundle; empty bundle when the caller has no tenant.
   * Refuses (FR-029) with SYNC.DATASET.NOT_LISTED before any read while the
   * release profile does not list the bundle (it does not: deny by default),
   * then (FR-002) unless the journey descriptor is admitted.
   */
  async preload(
    userId: string,
    descriptor: OfflineJourneyDescriptor = STAFF_PRELOAD_JOURNEY_DESCRIPTOR,
  ): Promise<OfflinePreloadBundle> {
    assertOfflinePreloadBundleListed();
    assertOfflineJourneyAdmitted(descriptor);
    const emptyBundle = (): OfflinePreloadBundle => ({
      dataset: describePreloadDataset({
        scoped: false,
        observedAt: new Date(),
        truncated: [],
      }),
      students: [],
      classes: [],
      subjects: [],
      attendance: [],
      messages: [],
    });
    const callerScope = await resolveOfflinePreloadScope(this.prisma, userId);
    if (!callerScope) return emptyBundle();
    const { tenantId, organizationScope } = callerScope;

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

    const observedAt = new Date();
    const truncated = [
      students.length >= CAP_STUDENTS && 'students',
      classes.length >= CAP_CLASSES && 'classes',
      subjects.length >= CAP_SUBJECTS && 'subjects',
      attendance.length >= CAP_ATTENDANCE && 'attendance',
      messages.length >= CAP_MESSAGES && 'messages',
    ].filter((name): name is string => typeof name === 'string');
    const dataset = describePreloadDataset({
      scoped: true,
      observedAt,
      truncated,
    });
    return { dataset, students, classes, subjects, attendance, messages };
  }
}
