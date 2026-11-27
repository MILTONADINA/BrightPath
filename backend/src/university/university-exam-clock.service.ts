import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import {
  examClockFor,
  type ExamClockProvenance,
} from './university-exam-clock.helper';

/**
 * FR-005 clock service. Returns the exact provenance (instant, school-local
 * time, timezone, calendar, clock source) that a tertiary exam write stamps
 * onto its record. The tenant is resolved from the JWT, never the request.
 */
@Injectable()
export class UniversityExamClockService {
  constructor(private readonly prisma: PrismaService) {}

  async currentClock(
    context: UniversityAuthorizationContext,
  ): Promise<ExamClockProvenance> {
    assertTenantWideOrganizationScope(context.organizationScope);
    return examClockFor(this.prisma, context.tenantId);
  }
}
