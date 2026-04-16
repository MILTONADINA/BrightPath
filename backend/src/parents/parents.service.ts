import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ParentsService {
  constructor(private prisma: PrismaService) {}

  // ============================================
  // PARENT CHILDREN
  // ============================================

  async getParentChildren(tenantId: string, parentId: string) {
    // Parent (guardian) linked to students via student_guardians
    const links = await this.prisma.student_guardians.findMany({
      where: { guardian_id: parentId, tenant_id: tenantId },
      include: {
        students: {
          include: {
            profiles: { select: { full_name: true } },
            student_enrollments: {
              where: { status: 'enrolled', tenant_id: tenantId },
              include: {
                class_sections: {
                  select: {
                    name: true,
                    grade_levels: { select: { name: true } },
                  },
                },
              },
              take: 1,
              orderBy: { created_at: 'desc' },
            },
          },
        },
      },
      take: 500,
    });
    return links.map((l) => ({
      id: l.id,
      student_id: l.student_id,
      full_name: l.students?.profiles?.full_name,
      admission_number: l.students?.admission_number,
      class_name: l.students?.student_enrollments?.[0]?.class_sections?.name,
      grade_level:
        l.students?.student_enrollments?.[0]?.class_sections?.grade_levels
          ?.name,
    }));
  }

  async getParentLinkedStudents(tenantId: string, parentId: string) {
    const links = await this.prisma.student_guardians.findMany({
      where: { guardian_id: parentId, tenant_id: tenantId },
      include: { students: true },
      take: 100,
    });
    return links.map((l) => ({
      id: l.student_id,
      first_name: l.students?.first_name ?? '',
      last_name: l.students?.last_name ?? '',
    }));
  }

  async getParentChildrenActive(tenantId: string, parentId: string) {
    const links = await this.prisma.student_guardians.findMany({
      where: { guardian_id: parentId, tenant_id: tenantId },
      include: {
        students: {
          include: {
            profiles: { select: { full_name: true } },
            student_enrollments: { where: { status: 'enrolled', tenant_id: tenantId }, take: 1 },
          },
        },
      },
      take: 500,
    });
    // Filter only those with active enrollment
    return links
      .filter((l) => l.students?.student_enrollments?.length)
      .map((l) => ({
        id: l.student_id,
        full_name:
          l.students?.profiles?.full_name ??
          `${l.students?.first_name ?? ''} ${l.students?.last_name ?? ''}`.trim(),
        admission_number: l.students?.admission_number,
      }));
  }

  // ============================================
  // CONSENTS (based on actual schema)
  // ============================================

  async getParentalConsents(tenantId: string, parentId: string) {
    return this.prisma.parental_consents.findMany({
      where: { parent_id: parentId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async respondToConsent(tenantId: string, consentId: string, response: 'approved' | 'denied') {
    // Verify ownership before updating
    const consent = await this.prisma.parental_consents.findFirst({
      where: { id: consentId, tenant_id: tenantId },
    });
    if (!consent) {
      throw new NotFoundException('Consent record not found');
    }
    return this.prisma.parental_consents.update({
      where: { id: consentId },
      data: {
        granted: response === 'approved',
        granted_at: response === 'approved' ? new Date() : null,
      },
    });
  }

  async getConsentRecords(tenantId: string, parentId: string) {
    return this.prisma.parental_consents.findMany({
      where: { parent_id: parentId, tenant_id: tenantId },
      include: { students: { select: { first_name: true, last_name: true } } },
      take: 100,
    });
  }

  async grantConsent(
    tenantId: string,
    parentId: string,
    studentId: string,
    consentType: string,
    granted: boolean,
  ) {
    const existing = await this.prisma.parental_consents.findFirst({
      where: {
        parent_id: parentId,
        student_id: studentId,
        consent_type: consentType,
        tenant_id: tenantId,
      },
    });
    if (existing) {
      return this.prisma.parental_consents.update({
        where: { id: existing.id },
        data: { granted, granted_at: granted ? new Date() : null },
      });
    }
    return this.prisma.parental_consents.create({
      data: {
        parent_id: parentId,
        student_id: studentId,
        consent_type: consentType,
        granted,
        granted_at: granted ? new Date() : null,
        tenant_id: tenantId,
      },
    });
  }

  // ============================================
  // STUDENT CLASS INFO (for parent messages)
  // ============================================

  async getStudentClassInfo(tenantId: string, studentId: string) {
    const enrollment = await this.prisma.student_enrollments.findFirst({
      where: { student_id: studentId, status: 'enrolled', tenant_id: tenantId },
      include: {
        class_sections: { select: { name: true, class_teacher_id: true } },
      },
      orderBy: { created_at: 'desc' },
    });
    if (!enrollment) return null;

    let classTeacher: { id: string; name: string; email: string } | null = null;
    if (enrollment.class_sections?.class_teacher_id) {
      const staff = await this.prisma.staff.findFirst({
        where: { id: enrollment.class_sections.class_teacher_id, tenant_id: tenantId },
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

    // Get subject teachers from timetable
    const timetableEntries = await this.prisma.timetable_entries.findMany({
      where: { class_section_id: enrollment.class_section_id, tenant_id: tenantId },
      select: {
        teacher_id: true,
        subject_id: true,
        subjects: { select: { name: true } },
      },
      distinct: ['teacher_id', 'subject_id'],
      take: 200,
    });

    // Batch-fetch all unique teacher IDs in a single query
    const uniqueTeacherIds = [...new Set(
      timetableEntries.map((e) => e.teacher_id).filter((id): id is string => !!id),
    )];

    const staffMembers = uniqueTeacherIds.length > 0
      ? await this.prisma.staff.findMany({
          where: { id: { in: uniqueTeacherIds }, tenant_id: tenantId },
          include: { profiles: { select: { full_name: true, email: true } } },
          take: 500,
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

  // ============================================
  // USER PROFILE & PREFERENCES (for parent profile page)
  // ============================================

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
      },
    });
  }

  async getNotificationPreferences(tenantId: string, userId: string) {
    // notification_preferences may not have tenant_id column,
    // but we verify the user belongs to the tenant first
    const profile = await this.prisma.profiles.findFirst({
      where: { id: userId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!profile) {
      throw new NotFoundException('User not found in tenant');
    }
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
    // Verify user belongs to tenant before updating preferences
    const profile = await this.prisma.profiles.findFirst({
      where: { id: userId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!profile) {
      throw new NotFoundException('User not found in tenant');
    }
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

  // ============================================
  // SCHOOL PRINCIPAL (for parent messages)
  // ============================================

  async getSchoolPrincipal(tenantId: string, organizationId: string) {
    // Principal is staff with designation containing 'principal'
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
