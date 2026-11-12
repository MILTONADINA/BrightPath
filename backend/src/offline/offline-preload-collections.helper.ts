import { PrismaService } from '../prisma/prisma.service';
import {
  ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import { loadPreloadAttendance } from './offline-preload-attendance.util';
import { PRELOAD_DATASET_ROW_CAPS } from './offline-preload-dataset.helper';
import type { OfflinePreloadBundle } from './offline-preload.types';

/**
 * The bounded collection reads of the offline preload bundle, extracted from
 * OfflinePreloadService (service cap 200 lines). Every read is predicated on
 * the JWT tenant and, where the table carries organization_id, the admitted
 * leaf-school scope; each collection is capped by PRELOAD_DATASET_ROW_CAPS.
 */
const CAP_STUDENTS = PRELOAD_DATASET_ROW_CAPS.students;
const CAP_CLASSES = PRELOAD_DATASET_ROW_CAPS.classes;
const CAP_SUBJECTS = PRELOAD_DATASET_ROW_CAPS.subjects;
const CAP_ATTENDANCE = PRELOAD_DATASET_ROW_CAPS.attendance;
const CAP_MESSAGES = PRELOAD_DATASET_ROW_CAPS.messages;
const ATTENDANCE_WINDOW_DAYS = 30;

export type PreloadCollections = Pick<
  OfflinePreloadBundle,
  'students' | 'classes' | 'subjects' | 'attendance' | 'messages'
>;

export async function loadPreloadCollections(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  organizationScope: ActorOrganizationScope,
): Promise<PreloadCollections> {
    const attendanceSince = new Date();
    attendanceSince.setUTCDate(
      attendanceSince.getUTCDate() - ATTENDANCE_WINDOW_DAYS,
    );

    const [students, classes, subjects, attendance, messages] =
      await Promise.all([
        prisma.students.findMany({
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
        prisma.classes.findMany({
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
        prisma.subjects.findMany({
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
          prisma,
          tenantId,
          attendanceSince,
          CAP_ATTENDANCE,
          organizationScope,
        ),
        prisma.messages.findMany({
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

/** Names of the collections that hit their cap (the page may be partial). */
export function truncatedPreloadCollections(c: PreloadCollections): string[] {
  return [
    c.students.length >= CAP_STUDENTS && 'students',
    c.classes.length >= CAP_CLASSES && 'classes',
    c.subjects.length >= CAP_SUBJECTS && 'subjects',
    c.attendance.length >= CAP_ATTENDANCE && 'attendance',
    c.messages.length >= CAP_MESSAGES && 'messages',
  ].filter((name): name is string => typeof name === 'string');
}
