/**
 * Feature 55 GR-09: KCSE analytics that also reads published exam results. The
 * analytics module binds this class in place of KcseAnalyticsService; without a
 * GOVERNED_KCSE_ROWS binding it reads the legacy rows only.
 */
import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';
import {
  GOVERNED_KCSE_ROWS,
  type GovernedKcseRows,
} from './governed-kcse-rows.helper';
import { scopedKcseRows } from './kcse-analytics-scope.helper';
import { KcseAnalyticsService } from './kcse-analytics.service';

@Injectable()
export class GovernedKcseAnalyticsService extends KcseAnalyticsService {
  constructor(
    prisma: PrismaService,
    @Optional()
    @Inject(GOVERNED_KCSE_ROWS)
    private readonly governed?: GovernedKcseRows,
  ) {
    super(prisma);
  }

  protected override async rows(
    tenantId: string,
    year: number,
    context?: AnalyticsAccessContext,
  ) {
    return scopedKcseRows(this.prisma, tenantId, year, context, this.governed);
  }
}
