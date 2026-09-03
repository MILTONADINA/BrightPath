import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RecipientItemDto } from './dto/communications.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { resolveCommunicationRecipientScope } from './communication-recipient-scope.helper';
import { type CommunicationActorContext } from './communication-actor-scope.helper';
import { authorizedCommunicationRecipientEmail } from './communication-recipient-authorization.helper';
import { attachCommunicationRecipientsAtomically } from './communication-recipient-attach.helper';

/**
 * Recipient candidate lists (students/parents/staff) for the audience selector,
 * and attaching chosen recipients to a draft. All reads and writes repeat the
 * authenticated tenant and organization authority because backend Prisma
 * bypasses RLS.
 */
@Injectable()
export class CommunicationsRecipientsService {
  constructor(private readonly prisma: PrismaService) {}

  async candidates(
    tenantId: string,
    type: string,
    organizationId?: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const school = await resolveCommunicationRecipientScope(
      this.prisma,
      tenantId,
      organizationId,
      actorScope,
    );
    if (type === 'students') return this.students(tenantId, school);
    if (type === 'parents') return this.parents(tenantId, school);
    if (type === 'staff') return this.staff(tenantId, school);
    return [];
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
    actor: CommunicationActorContext,
  ) {
    return attachCommunicationRecipientsAtomically(
      this.prisma,
      tenantId,
      communicationId,
      recipients,
      actor,
    );
  }

  async resolveAuthorizedEmail(
    tenantId: string,
    recipient: RecipientItemDto,
    actor: CommunicationActorContext,
  ): Promise<string> {
    const resolved = await authorizedCommunicationRecipientEmail(
      this.prisma,
      tenantId,
      recipient,
      actor.organizationScope,
    );
    if (!resolved.authorized || !resolved.email) {
      throw new NotFoundException('Communication recipient not found');
    }
    return resolved.email;
  }
}
