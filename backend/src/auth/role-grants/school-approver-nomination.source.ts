/**
 * Feature 30 FR-070: the school-named source over the stored approver
 * nominations. Admission is the approver check itself (FR-022, FR-026,
 * FR-037); the rows only carry the facts the source rules read.
 */
import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ApproverFamily } from '../../approver-grants/approver-families';
import { databaseNow } from '../../approver-grants/approver-grants-clock.helper';
import { nominations } from '../../approver-grants/approver-grants-read.helper';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  SchoolNomination,
  SchoolNominationSource,
} from './authority-source.ports';
import type { RoleGrantClient } from './role-grant.resolver';

/**
 * The holder family of each school-named capability (FR-070). A capability with
 * no family here is held by nobody through this source.
 */
const HOLDER_FAMILY: ReadonlyMap<string, ApproverFamily> = new Map([
  ['research.ethics.approve', 'university.research_ethics_approval'],
  ['research.supervisor.assign', 'university.research_supervisor_assignment'],
  ['research.examiner.appoint', 'university.research_examiner_appointment'],
  ['research.result.issue', 'university.research_result_issue'],
  ['research.grant.issue', 'university.research_data_grant_issue'],
]);

@Injectable()
export class SchoolApproverNominationSource implements SchoolNominationSource {
  constructor(private readonly prisma: PrismaService) {}

  async nominationsFor(
    tenantId: string,
    schoolId: string,
    capability: string,
    personId: string,
    tx: RoleGrantClient,
  ): Promise<readonly SchoolNomination[]> {
    const family = HOLDER_FAMILY.get(capability);
    if (!family) return [];
    // The port's client is the service or a transaction; both hold each table.
    const client = tx as Prisma.TransactionClient;
    const check = new NamedApproverService(this.prisma, {
      user: { tenant_id: tenantId },
    });
    // A caller's transaction makes the check lock first (FR-026).
    const own = '$connect' in client ? undefined : client;
    if (!(await check.isNamedApprover(schoolId, family, personId, own)))
      return [];
    const at = await databaseNow(client);
    if (!at) return [];
    const rows = await nominations(client, {
      tenantId,
      organizationId: schoolId,
      family,
      personId,
      at,
    });
    return rows.map((row) => ({
      tenantId: row.tenant_id,
      schoolId,
      family: capability,
      personId: row.principal_id,
      namedBy: row.granted_by,
      namerSchoolId: schoolId,
      effectiveFrom: row.effective_from,
      effectiveTo: row.effective_to,
      revokedAt: null,
    }));
  }
}
