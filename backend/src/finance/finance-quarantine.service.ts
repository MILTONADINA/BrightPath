import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { FinanceQuarantinePageQueryDto } from './dto/finance-quarantine-page.dto';
import { loadFinanceQuarantinePage } from './finance-quarantine-page.helper';
import { financeForbidden } from './finance-refusal';

/** Privileged operations view for captured cash that normal relation reads reject. */
@Injectable()
export class FinanceQuarantineService {
  constructor(private readonly prisma: PrismaService) {}

  async page(
    tenantId: string | undefined,
    actorScope: ActorOrganizationScope | undefined,
    query: FinanceQuarantinePageQueryDto,
  ) {
    // The SQL materialization intentionally includes relation-poisoned rows and
    // therefore cannot derive a trustworthy organization at read time. Only a
    // tenant-wide administrator may inspect it; organization-scoped finance or
    // admin roles must never receive another school's captured-cash record.
    if (!tenantId || actorScope?.tenantWide !== true) {
      throw financeForbidden(
        'Finance quarantine inspection requires tenant-wide administration',
      );
    }
    return loadFinanceQuarantinePage(this.prisma, tenantId, query);
  }
}
