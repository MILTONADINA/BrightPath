import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type { StudentRecordPageQueryDto } from '../dto/student-record-page-query.dto';
import { learnerAchievementsPage } from './learner-achievement-page.helper';
import { learnerCertificatesPage } from './learner-certificate-page.helper';
import { membershipsInForce } from './learner-record-memberships.helper';

/** The reads that replace the legacy lists once this module is registered. */
@Injectable()
export class LearnerRecordReader {
  constructor(private readonly prisma: PrismaService) {}

  achievements(
    studentId: string,
    tenantId: string,
    page?: StudentRecordPageQueryDto,
  ) {
    return learnerAchievementsPage(this.prisma, studentId, tenantId, page);
  }

  certificates(
    studentId: string,
    tenantId: string,
    page?: StudentRecordPageQueryDto,
  ) {
    return learnerCertificatesPage(this.prisma, studentId, tenantId, page);
  }

  memberships(tenantId: string, scope: ActorOrganizationScope) {
    return membershipsInForce(this.prisma, tenantId, scope);
  }
}
