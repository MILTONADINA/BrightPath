import { Inject, Injectable } from '@nestjs/common';
import { toIdCursorPage } from '../../common/id-cursor-page.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { studentRecordPageArgs } from '../students-record-page.helper';
import {
  LEARNER_RECORD_AUTHORITY,
  type LearnerRecordAuthorityPort,
} from './learner-record-authority.port';
import {
  VERSION_CONTENT_INCLUDE,
  versionContent,
} from './learner-record-content.helper';
import { versionView } from './learner-record.view';
import { LearnerRecordRefusal } from './learner-record.refusal';
import type { LearnerRecordFamily } from './learner-record.types';

/** FR-017: the versions of one school, for those who draft or publish them. */
@Injectable()
export class LearnerRecordListService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LEARNER_RECORD_AUTHORITY)
    private readonly authority: LearnerRecordAuthorityPort,
  ) {}

  async list(
    tenantId: string,
    actorUserId: string,
    family: LearnerRecordFamily,
    query: {
      school_id: string;
      student_id?: string;
      limit?: number;
      cursor?: string;
    },
  ) {
    const school = await this.authority.draftingSchoolId(
      tenantId,
      actorUserId,
      family,
    );
    const admitted =
      school === query.school_id ||
      (await this.authority.isNamedApprover(
        query.school_id,
        family,
        actorUserId,
      ));
    if (!admitted) {
      throw new LearnerRecordRefusal('LEARNER_RECORD.AUTHORITY.NOT_GRANTED');
    }
    const where = {
      tenant_id: tenantId,
      organization_id: query.school_id,
      family,
      student_id: query.student_id,
    };
    const { limit, take, cursorArgs } = studentRecordPageArgs(query);
    const [rows, total] = await Promise.all([
      this.prisma.learner_record_versions.findMany({
        where,
        include: VERSION_CONTENT_INCLUDE,
        orderBy: [{ drafted_at: 'desc' }, { id: 'desc' }],
        take,
        ...cursorArgs,
      }),
      this.prisma.learner_record_versions.count({ where }),
    ]);
    const { data, meta } = toIdCursorPage(rows, limit, total);
    return {
      data: data.map((row) => ({
        ...versionView(row),
        reason: row.reason,
        drafted_by: row.drafted_by,
        drafted_at: row.drafted_at,
        published_at: row.publication?.published_at ?? null,
        content: versionContent(row),
      })),
      meta,
    };
  }
}
