import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { pageWindow, type PageWindow } from '../../common/dto/page-window.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { unavailable } from '../access-grants/access-governance';
import { headRecord, unexpired } from './lms-governed-in-force.helper';
import { governedView } from './lms-governed-records.view';
import {
  GOVERNED,
  LMS_GOVERNED_AUTHORITY,
  type GovernedActor,
  type GovernedFamily,
  type GovernedRow,
  type LmsGovernedAuthority,
} from './lms-governed-records.contract';

/** Records for the family's named approver: in force, history, exact, draft. */
@Injectable()
export class LmsGovernedRecordsReads {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LMS_GOVERNED_AUTHORITY)
    private readonly authority: LmsGovernedAuthority,
  ) {}

  async current(actor: GovernedActor, family: GovernedFamily, chainId: string) {
    await this.allow(actor, family);
    const head = await headRecord(
      this.prisma,
      actor.tenantId,
      actor.schoolId,
      GOVERNED[family].stored,
      chainId,
    );
    // A release or withdrawal is in the history, not in force.
    if (
      head?.action !== GOVERNED[family].actions[0] ||
      !unexpired(head, new Date())
    )
      unavailable('LMS.GOVERNED.NOT_IN_FORCE');
    return governedView(head);
  }

  async history(
    actor: GovernedActor,
    family: GovernedFamily,
    chainId: string,
    window: PageWindow,
  ) {
    await this.allow(actor, family);
    const bounds = pageWindow(window.page, window.limit);
    const rows: GovernedRow[] = await this.prisma.lms_governed_records.findMany(
      {
        where: {
          tenant_id: actor.tenantId,
          organization_id: actor.schoolId,
          family: GOVERNED[family].stored,
          chain_id: chainId,
          stage: 'published',
        },
        orderBy: { version_no: 'desc' },
        skip: bounds.skip,
        // A page, not a complete read: the ceiling is PAGE_WINDOW_MAX_LIMIT.
        take: bounds.take,
      },
    );
    return rows.map(governedView);
  }

  async exact(
    actor: GovernedActor,
    family: GovernedFamily,
    chainId: string,
    version: number,
  ) {
    await this.allow(actor, family);
    return this.one(actor, family, {
      chain_id: chainId,
      version_no: version,
      stage: 'published',
    });
  }

  async draft(actor: GovernedActor, family: GovernedFamily, id: string) {
    await this.allow(actor, family);
    return this.one(actor, family, { id, stage: 'draft' });
  }

  private async one(
    actor: GovernedActor,
    family: GovernedFamily,
    filter: {
      id?: string;
      chain_id?: string;
      version_no?: number;
      stage: string;
    },
  ) {
    const row: GovernedRow | null =
      await this.prisma.lms_governed_records.findFirst({
        where: {
          ...filter,
          tenant_id: actor.tenantId,
          organization_id: actor.schoolId,
          family: GOVERNED[family].stored,
        },
      });
    if (!row) throw new NotFoundException();
    return governedView(row);
  }

  private allow(actor: GovernedActor, family: GovernedFamily) {
    return this.authority.requireNamedApprover(
      actor.schoolId,
      GOVERNED[family].approver,
      actor.personId,
    );
  }
}
