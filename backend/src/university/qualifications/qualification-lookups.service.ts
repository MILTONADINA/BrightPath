import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { NAMED_APPROVER } from '../../approver-grants/named-approver.service';
import { assertLeafSchool } from '../../auth/role-grants/role-grant-rules.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  QUALIFICATION_APPROVERS,
  QUALIFICATION_FAMILIES,
  type QualificationFamily,
} from './qualification-contract';
import {
  liveProgrammes,
  requireProgramme,
  qualificationTransaction,
  requireQualificationApprover,
  scopeOf,
  type QualificationActor,
  type QualificationApprovers,
} from './qualification-scope.helper';

import { subjectPerson } from './qualification-fact-rules.helper';
import { evidenceChoices } from './qualification-evidence.helper';
import { ruleChoices } from './qualification-rule.helper';

export interface Choice {
  id: string;
  label: string;
  course_key?: string;
  prerequisites?: string[];
}

const paged = <T extends { id: string }>(rows: T[], limit: number) => {
  const page = rows.slice(0, limit);
  return {
    page,
    next_cursor: rows.length > limit ? page[page.length - 1].id : null,
  };
};

/** What the screens pick from, so nobody types an id. */
@Injectable()
export class QualificationLookupsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(NAMED_APPROVER)
    private readonly approvers: QualificationApprovers,
  ) {}

  programmes(actor: QualificationActor, limit: number, cursor?: string) {
    return qualificationTransaction(this.prisma, async (tx) => {
      await this.anyApprover(tx, actor);
      const rows = await tx.academic_programs.findMany({
        where: liveProgrammes(scopeOf(actor)),
        select: { id: true, name: true, code: true },
        orderBy: { id: 'asc' },
        take: limit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      const { page, next_cursor } = paged(rows, limit);
      return {
        pagination: 'LIVE_KEYSET' as const,
        data: page.map((p) => ({ id: p.id, label: `${p.name} (${p.code})` })),
        next_cursor,
      };
    });
  }

  subjects(
    actor: QualificationActor,
    family: QualificationFamily,
    limit: number,
    cursor?: string,
    programme?: string,
    student?: string,
  ) {
    return qualificationTransaction(this.prisma, async (tx) => {
      await requireQualificationApprover(tx, this.approvers, actor, family);
      if (family === 'prerequisite_waiver' && programme && !student) {
        const { page, next_cursor } = paged(
          await ruleChoices(tx, scopeOf(actor), programme, cursor),
          limit,
        );
        return { pagination: 'LIVE_KEYSET' as const, data: page, next_cursor };
      }
      if (student || programme) {
        if (
          !student ||
          !programme ||
          !['achievement', 'prerequisite_waiver'].includes(family)
        )
          throw new ForbiddenException({
            code: 'QUALIFICATION_SUBJECT_NOT_AVAILABLE',
          });
        const scope = scopeOf(actor);
        await requireProgramme(tx, scope, programme);
        await subjectPerson(tx, scope, family, student);
        const choices = await evidenceChoices(
          tx,
          scope,
          family,
          programme,
          student,
          cursor,
        );
        const { page, next_cursor } = paged(choices, limit);
        return { pagination: 'LIVE_KEYSET' as const, data: page, next_cursor };
      }
      const { page, next_cursor } = paged(
        await this.subjectRows(tx, actor, family, limit + 1, cursor),
        limit,
      );
      return { pagination: 'LIVE_KEYSET' as const, data: page, next_cursor };
    });
  }

  private async subjectRows(
    tx: Prisma.TransactionClient,
    actor: QualificationActor,
    family: QualificationFamily,
    take: number,
    cursor?: string,
  ): Promise<Choice[]> {
    const scope = scopeOf(actor);
    const seek: { cursor?: { id: string }; skip?: number } = cursor
      ? { cursor: { id: cursor }, skip: 1 }
      : {};
    if (family === 'achievement' || family === 'prerequisite_waiver') {
      const rows = await tx.students.findMany({
        where: { ...scope, deleted_at: null, current_status: 'active' },
        select: {
          id: true,
          first_name: true,
          last_name: true,
          admission_number: true,
        },
        orderBy: { id: 'asc' },
        take,
        ...seek,
      });
      return rows.map((s) => ({
        id: s.id,
        label: `${s.first_name} ${s.last_name} (${s.admission_number})`,
      }));
    }
    if (family === 'delivery_provider') {
      const rows = await tx.profiles.findMany({
        where: { ...scope, archived_at: null, status: 'active' },
        select: { id: true, full_name: true },
        orderBy: { id: 'asc' },
        take,
        ...seek,
      });
      return rows.map((p) => ({ id: p.id, label: p.full_name ?? 'Unnamed' }));
    }
    const rows = await tx.staff.findMany({
      where: { ...scope, deleted_at: null, employment_status: 'active' },
      select: { id: true, staff_number: true, user_id: true },
      orderBy: { id: 'asc' },
      take,
      ...seek,
    });
    const names = await tx.profiles.findMany({
      where: {
        ...scope,
        archived_at: null,
        status: 'active',
        id: { in: rows.map((s) => s.user_id) },
      },
      select: { id: true, full_name: true },
      take,
    });
    return rows.map((s) => ({
      id: s.id,
      label: `${names.find((n) => n.id === s.user_id)?.full_name ?? 'Unnamed'} (${s.staff_number})`,
    }));
  }

  /** The programme list is shared: a nomination in any of the families reads it. */
  private async anyApprover(
    tx: Prisma.TransactionClient,
    actor: QualificationActor,
  ): Promise<void> {
    await assertLeafSchool(tx, actor.tenantId, actor.organizationId);
    for (const family of QUALIFICATION_FAMILIES) {
      if (
        await this.approvers.isNamedApprover(
          actor.organizationId,
          QUALIFICATION_APPROVERS[family],
          actor.userId,
          tx,
        )
      )
        return;
    }
    throw new ForbiddenException({ code: 'APPROVER_NOT_NAMED' });
  }
}
