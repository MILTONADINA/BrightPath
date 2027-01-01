import { Injectable } from '@nestjs/common';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { schoolMember } from '../../approver-grants/approver-grants-read.helper';
import { SCHOOL_ROLES } from '../../auth/role-grants/first-school-role.catalogue';
import { PrismaService } from '../../prisma/prisma.service';
import {
  conductCeremonyMandate,
  conductPersonNames,
  type ConductReader,
} from './conduct-authority-mandate.helper';
import { conductRecordLabels } from './conduct-assignment-page.helper';
import type { ConductSafetyAssignmentListQueryDto } from './conduct-safety-assignment-read.dto';

const CONDUCT_FAMILIES = [
  'conduct.purpose_grants',
  'conduct.safety_appointments',
  'conduct.retention_appointments',
] as const;

/**
 * Feature 60 FR-024 (PROVISIONAL): the purpose grants of one school for the
 * person it named to grant them, and the people a named person may choose.
 */
@Injectable()
export class ConductAuthorityReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly named: NamedApproverService,
  ) {}

  async purposeGrants(
    reader: ConductReader,
    organizationId: string,
    query: ConductSafetyAssignmentListQueryDto,
  ) {
    await this.named.requireNamedApprover(
      organizationId,
      'conduct.purpose_grants',
      reader.userId,
    );
    const limit = query.limit ?? 20;
    const scope = {
      tenant_id: reader.tenantId,
      organization_id: organizationId,
    };
    const rows = await this.prisma.conduct_purpose_grants.findMany({
      where: { ...scope, ...(query.after ? { id: { gt: query.after } } : {}) },
      select: {
        id: true,
        organization_id: true,
        principal_id: true,
        partition: true,
        reason_code: true,
        version: true,
        created_at: true,
        expires_at: true,
        behavior_incident_id: true,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const ids = page.map((row) => row.id);
    const withdrawals = await this.prisma.conduct_purpose_withdrawals.findMany({
      where: { ...scope, grant_id: { in: ids } },
      select: { grant_id: true, created_at: true },
      take: ids.length,
    });
    const successors = await this.prisma.conduct_purpose_grants.findMany({
      where: { ...scope, renewed_from_id: { in: ids } },
      select: { renewed_from_id: true },
      take: ids.length,
    });
    const names = await conductPersonNames(
      this.prisma,
      reader.tenantId,
      page.map((row) => row.principal_id),
    );
    const records = await conductRecordLabels(
      this.prisma,
      reader.tenantId,
      page.flatMap((row) => row.behavior_incident_id ?? []),
    );
    return {
      pagination: 'LIVE_KEYSET' as const,
      data: page.map(({ behavior_incident_id: record, ...row }) => ({
        ...row,
        record_label: record ? (records.get(record) ?? 'One record') : null,
        principal_name: names.get(row.principal_id) ?? null,
        withdrawn_at:
          withdrawals.find((w) => w.grant_id === row.id)?.created_at ?? null,
        renewed: successors.some((s) => s.renewed_from_id === row.id),
      })),
      nextCursor: rows.length > limit ? page[page.length - 1].id : null,
      ceremony: await conductCeremonyMandate(
        this.prisma,
        reader,
        organizationId,
        'conduct.purpose_grants',
        new Date(),
      ),
    };
  }

  /** Active staff of exactly this school. A page may be shorter than `limit`. */
  async candidates(
    reader: ConductReader,
    organizationId: string,
    query: ConductSafetyAssignmentListQueryDto,
  ) {
    await this.requireAnyConductNomination(reader, organizationId);
    const limit = query.limit ?? 20;
    const rows = await this.prisma.access_grants.findMany({
      where: {
        tenant_id: reader.tenantId,
        organization_id: organizationId,
        scope_kind: 'SCHOOL',
        status: 'ACTIVE',
        role: { in: [...SCHOOL_ROLES] },
        ...(query.after ? { principal_id: { gt: query.after } } : {}),
      },
      select: { principal_id: true },
      distinct: ['principal_id'],
      orderBy: { principal_id: 'asc' },
      take: limit + 1,
    });
    const scanned = [...new Set(rows.map((row) => row.principal_id))];
    const page = scanned.slice(0, limit);
    const active = await this.prisma.public_users.findMany({
      where: {
        id: { in: page },
        tenant_id: reader.tenantId,
        status: 'active',
      },
      select: { id: true, first_name: true, last_name: true },
      orderBy: { id: 'asc' },
      take: page.length,
    });
    // FR-030: a learner is never offered.
    const learners = await this.prisma.students.findMany({
      where: { tenant_id: reader.tenantId, profile_id: { in: page } },
      select: { profile_id: true },
    });
    const learner = new Set(learners.map((row) => row.profile_id));
    const data: { id: string; name: string }[] = [];
    for (const person of active) {
      if (learner.has(person.id)) continue;
      // The same membership rule the ceremony applies to its subject.
      if (
        await schoolMember(
          this.prisma,
          reader.tenantId,
          organizationId,
          person.id,
        )
      )
        data.push({
          id: person.id,
          name: `${person.first_name} ${person.last_name}`.trim(),
        });
    }
    return {
      pagination: 'LIVE_KEYSET' as const,
      data,
      nextCursor: scanned.length > limit ? page[page.length - 1] : null,
    };
  }

  private async requireAnyConductNomination(
    reader: ConductReader,
    organizationId: string,
  ) {
    let refusal: (typeof CONDUCT_FAMILIES)[number] | undefined;
    for (const family of CONDUCT_FAMILIES) {
      const decision = await this.named.decision(
        organizationId,
        family,
        reader.userId,
      );
      if (decision === 'NAMED_APPROVER') return;
      // "Not named" outranks "not named yet" (feature-30 FR-027).
      if (!refusal || decision === 'APPROVER_NOT_NAMED') refusal = family;
    }
    await this.named.requireNamedApprover(
      organizationId,
      refusal ?? CONDUCT_FAMILIES[0],
      reader.userId,
    );
  }
}
