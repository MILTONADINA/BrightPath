import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { commPage } from './audiences/comm-keyset.helper';
import type {
  RecipientLinkListPageDto,
  RecipientLinkListQueryDto,
} from './dto/comm-recipient-link-list.dto';

interface Row {
  id: string;
  learner_name: string;
  guardian_name: string;
  purpose: string;
  state: string;
  effective_from: Date;
  effective_to: Date | null;
  version: number;
}

/**
 * features/feature-09 FR-015 (J009): one school's recipient links, newest first.
 * Names and state only: no contact data leaves here. The school is one the
 * caller's grant covers, and it narrows the rows, the total and the cursor.
 */
@Injectable()
export class RecipientLinkListService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: RecipientLinkListQueryDto,
  ): Promise<RecipientLinkListPageDto> {
    const schoolId = query.organization_id;
    if (!scopeCoversOrganization(scope, schoolId)) {
      throw new ForbiddenException('Recipient relationship school refused');
    }
    const limit = query.limit ?? 25;
    const rows_ = Prisma.sql`
        FROM public.comm_recipient_relationships r
        JOIN public.students s
          ON s.id = r.learner_ref AND s.tenant_id = r.tenant_id
        JOIN public.guardians g
          ON g.id = r.person_ref AND g.tenant_id = r.tenant_id
       WHERE r.tenant_id = ${tenantId}::uuid
         AND s.organization_id = ${schoolId}::uuid
         AND s.deleted_at IS NULL`;
    const after = query.cursor
      ? Prisma.sql`AND (r.created_at, r.id) < (
          SELECT c.created_at, c.id
            FROM public.comm_recipient_relationships c
           WHERE c.id = ${query.cursor}::uuid
             AND c.tenant_id = ${tenantId}::uuid)`
      : Prisma.empty;
    const [rows, [counted]] = await Promise.all([
      this.prisma.$queryRaw<Row[]>(Prisma.sql`
      SELECT r.id, r.purpose, r.state, r.effective_from, r.effective_to,
             r.version,
             concat_ws(' ', s.first_name, s.last_name) AS learner_name,
             concat_ws(' ', g.first_name, g.last_name) AS guardian_name
      ${rows_}
         ${after}
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT ${limit + 1}`),
      this.prisma.$queryRaw<{ total: bigint }[]>(
        Prisma.sql`SELECT count(*) AS total ${rows_}`,
      ),
    ]);
    return commPage(rows, Number(counted?.total ?? 0), limit, (row) => row.id);
  }
}
