import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RecipientItemDto } from './dto/communications.dto';

/**
 * Recipient candidate lists (students/parents/staff) for the audience selector,
 * and attaching chosen recipients to a draft. communication_recipients.recipient_id
 * FKs to profiles, so an id that is not a tenant profile is stored as null with
 * its recipient_type preserved (never a FK error). All tenant-scoped on RLS.
 */
@Injectable()
export class CommunicationsRecipientsService {
  constructor(private readonly prisma: PrismaService) {}

  async candidates(tenantId: string, type: string, organizationId?: string) {
    const school = await this.resolveSchoolScope(tenantId, organizationId);
    if (type === 'students') return this.students(tenantId, school);
    if (type === 'parents') return this.parents(tenantId, school);
    if (type === 'staff') return this.staff(tenantId, school);
    return [];
  }

  /**
   * INV-TENANCY-003: the audience under a "School-wide Broadcast" header must
   * be a SCHOOL-wide audience. `students.organization_id` and
   * `staff.organization_id` are NOT NULL, so a tenant that holds two schools
   * has two disjoint audiences and `tenant_id` alone is not school scope —
   * selecting all would send the announcement (and paid SMS) to the other
   * school's families.
   *
   * Returns the school to filter by, or `null` when `tenant_id` IS the school
   * scope (a tenant with at most one organization). Fails closed when the
   * tenant holds several schools and the request names none: there is no
   * defensible default, and picking one would be inventing the answer.
   */
  private async resolveSchoolScope(
    tenantId: string,
    organizationId?: string,
  ): Promise<string | null> {
    if (organizationId) return organizationId;
    const organizations = await this.prisma.organizations.findMany({
      where: { tenant_id: tenantId },
      select: { id: true },
      take: 2,
    });
    if (organizations.length > 1) {
      throw new BadRequestException(
        'This tenant has more than one school; specify the school whose ' +
          'recipients you want',
      );
    }
    return null;
  }

  private async students(tenantId: string, organizationId: string | null) {
    const rows = await this.prisma.students.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        ...(organizationId ? { organization_id: organizationId } : {}),
      },
      select: {
        id: true,
        profile_id: true,
        first_name: true,
        last_name: true,
        admission_number: true,
      },
      orderBy: [{ last_name: 'asc' }, { first_name: 'asc' }],
      take: 1000,
    });
    return rows.map((r) => ({
      id: r.id,
      recipient_id: r.profile_id,
      first_name: r.first_name,
      last_name: r.last_name,
      full_name: `${r.first_name} ${r.last_name}`,
      admission_number: r.admission_number,
    }));
  }

  private async parents(tenantId: string, organizationId: string | null) {
    // PII minimization: the audience selector + attach() only need an id to
    // address a recipient. Do NOT serialize guardian email/phone here — the
    // candidates list is reachable by every COMM_SENDER_ROLE (teacher, HOD,
    // exam officer, finance), and returning contact details would let any of
    // them harvest the whole tenant's guardian directory (no per-class scope).
    const rows = await this.prisma.guardians.findMany({
      where: {
        tenant_id: tenantId,
        // A guardian belongs to a school through the students they are linked
        // to; there is no organization_id on guardians.
        ...(organizationId
          ? {
              student_guardians: {
                some: {
                  students: {
                    organization_id: organizationId,
                    deleted_at: null,
                  },
                },
              },
            }
          : {}),
      },
      select: {
        id: true,
        user_id: true,
        first_name: true,
        last_name: true,
      },
      orderBy: [{ last_name: 'asc' }, { first_name: 'asc' }],
      take: 1000,
    });
    return rows.map((r) => ({
      id: r.id,
      recipient_id: r.user_id,
      first_name: r.first_name,
      last_name: r.last_name,
      full_name: `${r.first_name} ${r.last_name}`,
    }));
  }

  private async staff(tenantId: string, organizationId: string | null) {
    const rows = await this.prisma.staff.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        ...(organizationId ? { organization_id: organizationId } : {}),
      },
      select: { id: true, user_id: true, profile_id: true, staff_number: true },
      take: 1000,
    });
    const profileIds = rows
      .map((r) => r.profile_id ?? r.user_id)
      .filter((v): v is string => !!v);
    const profiles = profileIds.length
      ? await this.prisma.profiles.findMany({
          // Prisma runs as service_role and BYPASSES RLS: without tenant_id a
          // staff row whose profile has since moved tenants would be labelled
          // with that other tenant's name (INV-TENANCY-001).
          where: { id: { in: profileIds }, tenant_id: tenantId },
          select: { id: true, full_name: true },
          take: profileIds.length,
        })
      : [];
    const nameById = new Map(profiles.map((p) => [p.id, p.full_name]));
    return rows.map((r) => {
      const pid = r.profile_id ?? r.user_id;
      return {
        id: r.id,
        recipient_id: pid,
        full_name: pid ? (nameById.get(pid) ?? null) : null,
        staff_number: r.staff_number,
      };
    });
  }

  async attach(
    tenantId: string,
    communicationId: string,
    recipients: RecipientItemDto[],
  ) {
    const exists = await this.prisma.communications.findFirst({
      where: { id: communicationId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!exists)
      throw new NotFoundException(`Communication ${communicationId} not found`);
    if (recipients.length === 0) return { added: 0 };

    const ids = [...new Set(recipients.map((r) => r.recipient_id))];
    // Tenant-scope the validation: a profile id from another tenant must NOT be
    // accepted as a recipient_id — it falls through to null (design intent),
    // never linking a foreign profile into this tenant's communication.
    const validProfiles = await this.prisma.profiles.findMany({
      where: { id: { in: ids }, tenant_id: tenantId },
      select: { id: true },
      take: ids.length,
    });
    const valid = new Set(validProfiles.map((p) => p.id));

    const result = await this.prisma.communication_recipients.createMany({
      data: recipients.map((r) => ({
        tenant_id: tenantId,
        communication_id: communicationId,
        recipient_id: valid.has(r.recipient_id) ? r.recipient_id : null,
        recipient_type: r.recipient_type,
        delivery_status: 'pending',
      })),
    });
    return { added: result.count };
  }
}
