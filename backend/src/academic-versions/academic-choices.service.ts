import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { guarded, school } from './academic-calendar-draft.helper';
import { listStaffChoices, listYearChoices } from './academic-choices.helper';
import type { RecordBoundaryChoiceQueryDto } from './dto/record-boundary-choices.dto';

/** The choice lists of feature 31 FR-005.b, at the caller's granted school. */
@Injectable()
export class AcademicChoicesService {
  constructor(private readonly prisma: PrismaService) {}

  years(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    query: RecordBoundaryChoiceQueryDto,
  ) {
    return guarded(async () =>
      listYearChoices(
        this.prisma,
        tenantId,
        await school(this.prisma, actorId, tenantId, scope),
        query,
      ),
    );
  }

  staff(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    query: RecordBoundaryChoiceQueryDto,
  ) {
    return guarded(async () =>
      listStaffChoices(
        this.prisma,
        tenantId,
        await school(this.prisma, actorId, tenantId, scope),
        query,
      ),
    );
  }
}
