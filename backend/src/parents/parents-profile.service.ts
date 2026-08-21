import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

@Injectable()
export class ParentsProfileService {
  constructor(private prisma: PrismaService) {}

  async getStudentClassInfo(tenantId: string, studentId: string) {
    const enrollment = await this.prisma.student_enrollments.findFirst({
      where: {
        deleted_at: null,
        student_id: studentId,
        status: { in: ENROLLED_STATUSES },
        tenant_id: tenantId,
      },
      include: {
        class_sections: { select: { name: true, class_teacher_id: true } },
      },
      orderBy: { created_at: 'desc' },
    });
    if (!enrollment) return null;

    let classTeacher: { id: string; name: string; email: string } | null = null;
    if (enrollment.class_sections?.class_teacher_id) {
      const staff = await this.prisma.staff.findFirst({
        where: {
          id: enrollment.class_sections.class_teacher_id,
          tenant_id: tenantId,
          deleted_at: null,
        },
        include: { profiles: { select: { full_name: true, email: true } } },
      });
      if (staff) {
        classTeacher = {
          id: staff.id,
          name: staff.profiles?.full_name ?? '',
          email: staff.profiles?.email ?? '',
        };
      }
    }

    const timetableEntries = await this.prisma.timetable_entries.findMany({
      // prisma-scan-allow-unbounded: INV-TRUTH-004 requires the complete
      // class timetable before Prisma's in-memory distinct; a raw-row take
      // lets repeated periods hide later teacher/subject pairs.
      where: {
        class_section_id: enrollment.class_section_id,
        tenant_id: tenantId,
        // Active in-tenant teachers qualify before the complete read.
        staff: { tenant_id: tenantId, deleted_at: null },
      },
      select: {
        teacher_id: true,
        subject_id: true,
        subjects: { select: { name: true } },
      },
      distinct: ['teacher_id', 'subject_id'],
    });

    const uniqueTeacherIds = [
      ...new Set(
        timetableEntries
          .map((e) => e.teacher_id)
          .filter((id): id is string => !!id),
      ),
    ];

    const staffMembers =
      uniqueTeacherIds.length > 0
        ? await this.prisma.staff.findMany({
            where: {
              id: { in: uniqueTeacherIds },
              tenant_id: tenantId,
              deleted_at: null,
            },
            include: { profiles: { select: { full_name: true, email: true } } },
            // prisma-scan-allow-unbounded: INV-TRUTH-004 — this exact lookup is
            // bounded by unique IDs from the complete timetable read above, so
            // one staff row per requested primary key is the final enrichment.
            take: uniqueTeacherIds.length,
          })
        : [];

    const staffMap = new Map(staffMembers.map((s) => [s.id, s]));

    const subjectTeachers: {
      id: string;
      name: string;
      email: string;
      subject: string;
    }[] = [];
    for (const entry of timetableEntries) {
      if (entry.teacher_id) {
        const staff = staffMap.get(entry.teacher_id);
        if (staff) {
          subjectTeachers.push({
            id: staff.id,
            name: staff.profiles?.full_name ?? '',
            email: staff.profiles?.email ?? '',
            subject: entry.subjects?.name ?? '',
          });
        }
      }
    }

    return {
      className: enrollment.class_sections?.name ?? '',
      classTeacher,
      subjectTeachers,
    };
  }

  async getUserProfile(tenantId: string, userId: string) {
    return this.prisma.profiles.findFirst({
      where: { id: userId, tenant_id: tenantId },
      select: {
        id: true,
        full_name: true,
        email: true,
        phone: true,
        avatar_url: true,
        tenant_id: true,
        school_id: true,
        organization_id: true,
      },
    });
  }

  async getNotificationPreferences(tenantId: string, userId: string) {
    const profile = await this.prisma.profiles.findFirst({
      where: { id: userId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!profile) throw new NotFoundException('User not found in tenant');
    return this.prisma.notification_preferences.findFirst({
      where: { user_id: userId },
    });
  }

  async updateNotificationPreferences(
    tenantId: string,
    userId: string,
    prefs: {
      email_enabled?: boolean;
      sms_enabled?: boolean;
      push_enabled?: boolean;
      whatsapp_enabled?: boolean;
    },
  ) {
    const profile = await this.prisma.profiles.findFirst({
      where: { id: userId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!profile) throw new NotFoundException('User not found in tenant');
    return this.prisma.notification_preferences.upsert({
      where: { user_id: userId },
      update: {
        email_enabled: prefs.email_enabled,
        sms_enabled: prefs.sms_enabled,
        push_enabled: prefs.push_enabled,
        whatsapp_enabled: prefs.whatsapp_enabled,
      },
      create: {
        user_id: userId,
        email_enabled: prefs.email_enabled ?? true,
        sms_enabled: prefs.sms_enabled ?? true,
        push_enabled: prefs.push_enabled ?? true,
        whatsapp_enabled: prefs.whatsapp_enabled ?? false,
      },
    });
  }

  async getSchoolPrincipal(tenantId: string, organizationId: string) {
    const principal = await this.prisma.staff.findFirst({
      where: {
        organization_id: organizationId,
        tenant_id: tenantId,
        designation: { contains: 'principal', mode: 'insensitive' },
        deleted_at: null,
      },
      include: { profiles: { select: { full_name: true, email: true } } },
    });
    if (!principal) return null;
    return {
      id: principal.id,
      name: principal.profiles?.full_name ?? '',
      email: principal.profiles?.email ?? '',
    };
  }
}
