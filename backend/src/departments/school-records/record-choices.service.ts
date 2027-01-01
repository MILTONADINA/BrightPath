import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { ActingSchoolCapabilities } from '../../auth/role-grants/acting-school-capability.helper';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import type { LearnerRecordFamily } from '../../students/learner-records/learner-record.types';
import { RECORD_CHOICE_READS } from './record-choice-reads.helper';
import type {
  RecordChoiceKind,
  RecordChoiceQueryDto,
} from './record-choices.dto';
import { SchoolNamedApprovers } from './school-named-approvers';
import type {
  SchoolRecordActor,
  SchoolRecordFamily,
} from './school-record.types';

interface Admits {
  capabilities: readonly string[];
  families: readonly (SchoolRecordFamily | LearnerRecordFamily)[];
}

const LEARNERS: Admits = {
  capabilities: [
    'activity.result.record',
    'activity.participation.record',
    'learner.certificate_record.version.draft',
  ],
  families: [
    'student-achievement',
    'student-certificate',
    'sports-team-membership',
  ],
};

/** Who uses each list: the drafters and named approvers of its families. */
const ADMITS: Readonly<Record<RecordChoiceKind, Admits>> = {
  staff: {
    capabilities: [
      'department.manage',
      'staffing.subject_assignment.version.draft',
      'activities.sports_team.manage',
    ],
    families: ['staff_department', 'staff_subject_assignment'],
  },
  department: {
    capabilities: ['department.manage'],
    families: ['staff_department'],
  },
  subject: {
    capabilities: ['staffing.subject_assignment.version.draft'],
    families: ['staff_subject_assignment'],
  },
  learner: LEARNERS,
  team: {
    capabilities: [
      'activity.participation.record',
      'activities.sports_team.manage',
    ],
    families: ['sports-team-membership'],
  },
};

/** SR-011, FR-020: the pickers of the record screens, at the acting school. */
@Injectable()
export class RecordChoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly acting: ActingSchoolCapabilities,
    private readonly approvers: SchoolNamedApprovers,
  ) {}

  async list(actor: SchoolRecordActor, query: RecordChoiceQueryDto) {
    const schoolId = await this.acting.actingSchoolId(
      actor.tenantId,
      actor.userId,
    );
    if (!schoolId || !(await this.admits(actor, schoolId, query.kind))) {
      // Closed words only: no person, tenant or school.
      new Logger('RecordChoices').warn(
        `record_choices_denied_total{kind=${query.kind}}`,
      );
      throw new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    }
    const limit = Math.min(query.limit ?? 100, 100);
    const rows = await RECORD_CHOICE_READS[query.kind](this.prisma, {
      tenantId: actor.tenantId,
      schoolId,
      cursor: query.cursor,
      q: query.q,
      ids: query.ids,
      take: limit + 1,
    });
    const data = rows.slice(0, limit);
    return {
      data,
      pagination: 'LIVE_KEYSET' as const,
      meta: {
        nextCursor: rows.length > limit ? data[data.length - 1].id : null,
      },
    };
  }

  private async admits(
    actor: SchoolRecordActor,
    schoolId: string,
    kind: RecordChoiceKind,
  ): Promise<boolean> {
    const { capabilities, families } = ADMITS[kind];
    for (const capability of capabilities) {
      if (await this.acting.heldAt(actor.tenantId, actor.userId, capability))
        return true;
    }
    for (const family of families) {
      if (await this.approvers.isNamedApprover(schoolId, family, actor.userId))
        return true;
    }
    return false;
  }
}
