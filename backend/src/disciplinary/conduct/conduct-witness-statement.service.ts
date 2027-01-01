import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../../common/keyset-pagination.helper';
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';
import {
  CONDUCT_DEFAULT_PAGE,
  CONDUCT_MAX_PAGE,
  ConductKeysetQueryDto,
  ConductWitnessStatementPageDto,
} from '../dto/conduct-case-list.dto';
import { resolveEvidenceScope } from './conduct-evidence-custody.helper';
import {
  decidePartitions,
  loadPrincipalGrants,
  loadScopedCase,
  requirePurposeGrant,
} from './conduct-purpose-access.helper';

const OPERATION_ID = 'conduct.witness_statements.read';

/**
 * FR-005 / FR-008 / US-60.3: witness statements sit in their own purpose
 * partition. General incident access (a discipline role, an allegation grant
 * or any other purpose) is refused with 403 PURPOSE_NOT_GRANTED; only the
 * exact current `witness` grant in the case's tenant and school leaf discloses
 * them. A case outside the caller's tenant or schools is a 404.
 *
 * Source: until the proposed `conduct_witness_statements` table exists (see
 * open questions) the witness partition is the intake witness note on the
 * incident and the witness statements recorded on each of its hearings.
 */
@Injectable()
export class ConductWitnessStatementService {
  constructor(private readonly prisma: PrismaService) {}

  async listWitnessStatements(
    tenantId: string,
    principalId: string,
    caseId: string,
    query: ConductKeysetQueryDto,
    now: Date = new Date(),
  ): Promise<ConductWitnessStatementPageDto> {
    const limit = Math.min(
      Math.max(query.limit ?? CONDUCT_DEFAULT_PAGE, 1),
      CONDUCT_MAX_PAGE,
    );
    const cursor = decodeCreatedAtCursor(query.cursor);
    const scope = await resolveEvidenceScope(
      this.prisma,
      tenantId,
      principalId,
      DISCIPLINE_READ_ROLES,
    );
    const conductCase = await loadScopedCase(
      this.prisma,
      tenantId,
      scope,
      caseId,
    );
    const grants = await loadPrincipalGrants(
      this.prisma,
      tenantId,
      principalId,
      conductCase.organizationId,
      now,
    );
    const decision = decidePartitions(
      grants,
      principalId,
      tenantId,
      conductCase.organizationId,
      now,
      conductCase.id,
    );
    requirePurposeGrant(decision, 'witness', OPERATION_ID, conductCase.id);

    const rows = await this.prisma.disciplinary_hearings.findMany({
      where: {
        tenant_id: tenantId,
        incident_id: conductCase.id,
        behavior_incidents: {
          tenant_id: tenantId,
          students: {
            tenant_id: tenantId,
            organization_id: conductCase.organizationId,
          },
        },
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...createdAtCursorArgs(cursor),
      select: {
        id: true,
        created_at: true,
        hearing_date: true,
        witness_statements: true,
      },
    });
    const page = toCursorPage(rows, limit, 0);

    await this.prisma.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: principalId,
        action: 'conduct.witness.disclosed',
        resource_type: 'behavior_incident',
        resource_id: conductCase.id,
        school_id: conductCase.organizationId,
        status: 'success',
      },
    });

    return {
      case_id: conductCase.id,
      // The intake note belongs to the case, so it is sent with the first page only.
      incident_witnesses: cursor ? null : conductCase.witnesses,
      items: page.data.map((row) => ({
        hearing_id: row.id,
        hearing_date: row.hearing_date.toISOString().slice(0, 10),
        statements: row.witness_statements ?? null,
      })),
      next_cursor: page.meta.nextCursor,
    };
  }
}
