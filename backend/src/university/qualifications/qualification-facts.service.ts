import { Inject, Injectable } from '@nestjs/common';
import { NAMED_APPROVER } from '../../approver-grants/named-approver.service';
import { PrismaService } from '../../prisma/prisma.service';
import type { QualificationFactDto } from '../dto/university-qualification.dto';
import {
  canonical,
  conflict,
  refuse,
  type QualificationFamily,
} from './qualification-contract';
import {
  admissionBasis,
  carriedFrom,
  ruleCourse,
} from './qualification-fact-rules.helper';
import {
  qualificationAudit,
  qualificationTransaction,
  requireQualificationApprover,
  scopeOf,
  type QualificationActor,
  type QualificationApprovers,
} from './qualification-scope.helper';

/** Append-only attestations; a correction or revocation is a further version. */
@Injectable()
export class QualificationFactsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(NAMED_APPROVER)
    private readonly approvers: QualificationApprovers,
  ) {}

  record(
    actor: QualificationActor,
    family: QualificationFamily,
    dto: QualificationFactDto,
  ) {
    const scope = scopeOf(actor);
    const request = canonical({ ...dto, family, actor: actor.userId });
    return qualificationTransaction(this.prisma, async (tx) => {
      await requireQualificationApprover(tx, this.approvers, actor, family);
      const replay = await tx.university_qualification_facts.findFirst({
        where: { ...scope, intent_id: dto.intent_id },
      });
      if (replay) return replay.request === request ? replay : conflict();
      const now = new Date();
      const prior = await tx.university_qualification_facts.findFirst({
        where: {
          ...scope,
          family,
          programme_id: dto.programme_id,
          subject_id: dto.subject_id,
          criterion: dto.criterion,
          rule_course_key: await ruleCourse(tx, scope, family, dto),
        },
        orderBy: { version: 'desc' },
      });
      if ((dto.supersedes_id ?? null) !== (prior?.id ?? null)) conflict();
      if (dto.effective_to <= now) refuse('QUALIFICATION_WINDOW_INVALID');
      const basis =
        dto.state === 'revoked' && prior
          ? carriedFrom(prior)
          : await admissionBasis(tx, scope, family, dto, now, actor.userId);
      if (basis.subject_person_id === actor.userId)
        refuse('QUALIFICATION_SELF_APPROVAL_REFUSED');
      const row = await tx.university_qualification_facts.create({
        data: {
          ...scope,
          ...basis,
          family,
          programme_id: dto.programme_id,
          subject_id: dto.subject_id,
          criterion: dto.criterion,
          version: (prior?.version ?? 0) + 1,
          supersedes_id: prior?.id ?? null,
          state: dto.state,
          effective_from: now,
          effective_to: dto.effective_to,
          reason: dto.reason,
          evidence_references: dto.evidence,
          actor_id: actor.userId,
          intent_id: dto.intent_id,
          request,
        },
      });
      await qualificationAudit(tx, actor, row.id, 'fact_recorded');
      return row;
    });
  }

  list(
    actor: QualificationActor,
    family: QualificationFamily,
    programmeId: string,
    subjectId: string | undefined,
    limit: number,
    cursor?: string,
  ) {
    return qualificationTransaction(this.prisma, async (tx) => {
      await requireQualificationApprover(tx, this.approvers, actor, family);
      const rows = await tx.university_qualification_facts.findMany({
        where: {
          ...scopeOf(actor),
          family,
          programme_id: programmeId,
          ...(subjectId ? { subject_id: subjectId } : {}),
        },
        orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
        take: limit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      const page = rows.slice(0, limit);
      return {
        rows: page,
        next_cursor: rows.length > limit ? page[page.length - 1].id : null,
      };
    });
  }
}
