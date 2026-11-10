import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { loadPreloadAttendance } from './offline-preload-attendance.util';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import { resolveOfflinePreloadScope } from './offline-preload-scope.helper';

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

const CAP_STUDENTS = 1000;
const CAP_CLASSES = 500;
const CAP_SUBJECTS = 500;
const CAP_ATTENDANCE = 1000;
const CAP_MESSAGES = 200;
const ATTENDANCE_WINDOW_DAYS = 30;

export interface PreloadStudent {
  id: string;
  organization_id: string;
  admission_number: string;
  first_name: string;
  last_name: string | null;
  current_status: string;
  photo_url: string | null;
  updated_at: Date;
}

export interface PreloadClass {
  id: string;
  name: string;
  code: string | null;
  grade_level_id: string;
  academic_year_id: string;
  class_teacher_id: string | null;
  is_active: boolean;
  updated_at: Date;
}

export interface PreloadSubject {
  id: string;
  name: string;
  code: string;
  category: string | null;
  is_active: boolean;
  updated_at: Date;
}

export interface PreloadAttendance {
  id: string;
  student_id: string;
  class_id: string | null;
  date: Date;
  status: string;
  updated_at: Date | null;
}

export interface PreloadMessage {
  id: string;
  sender_id: string;
  subject: string;
  body: string;
  sent_at: Date;
  created_at: Date;
}

export interface OfflinePreloadBundle {
  students: PreloadStudent[];
  classes: PreloadClass[];
  subjects: PreloadSubject[];
  attendance: PreloadAttendance[];
  messages: PreloadMessage[];
}

@Injectable()
export class OfflinePreloadService {
  constructor(private readonly prisma: PrismaService) {}

  /** Tenant-scoped offline bundle; empty bundle when the caller has no tenant. */
  async preload(userId: string): Promise<OfflinePreloadBundle> {
    const empty: OfflinePreloadBundle = {
      students: [],
      classes: [],
      subjects: [],
      attendance: [],
      messages: [],
    };
    const callerScope = await resolveOfflinePreloadScope(this.prisma, userId);
    if (!callerScope) return empty;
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

    return { students, classes, subjects, attendance, messages };
  }
}
