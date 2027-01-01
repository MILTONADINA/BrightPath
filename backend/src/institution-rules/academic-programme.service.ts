import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import type {
  AcademicProgrammeSchoolDto,
  DraftAcademicProgrammeDto,
} from './dto/academic-programme.dto';
import {
  ACADEMIC_PROGRAMME_APPROVERS,
  ACADEMIC_PROGRAMME_APPROVER_FAMILY,
  type AcademicProgrammeApprovers,
} from './academic-programme.ports';
import {
  appendProgrammeOnce,
  assertCodeFree,
  assertDepartmentInSchool,
  programmeInSchool,
  programmeRefusals,
  type ProgrammeScope,
} from './academic-programme.helper';
import { publishProgrammeInTransaction } from './academic-programme-publish.helper';
import type { LiveProgrammeAuthority } from './academic-programme-authority.helper';
import { rulesIntentDigest } from './institution-rules-scope.helper';

export interface ProgrammeActor {
  userId: string;
  tenantId: string;
}

/** STRUCT-PROG-001/002: drafting and publishing an academic_programs record. */
@Injectable()
export class AcademicProgrammeService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ACADEMIC_PROGRAMME_APPROVERS)
    private readonly approvers: AcademicProgrammeApprovers,
  ) {}

  async draft(
    { userId, tenantId }: ProgrammeActor,
    dto: DraftAcademicProgrammeDto,
    key: string,
    live: LiveProgrammeAuthority,
  ) {
    const { organization_id, programme_id, effective_from, ...content } = dto;
    const scope = { tenantId, organizationId: organization_id };
    const digest = rulesIntentDigest('academic_programme.draft', { ...dto });
    const prior = await this.prisma.academic_programme_drafts.findFirst({
      where: { tenant_id: tenantId, organization_id, intent_id: key },
    });
    if (prior) {
      if (prior.intent_digest !== digest || prior.drafted_by !== userId) {
        throw programmeRefusals.keyReused();
      }
      await live(this.prisma);
      return prior;
    }
    await this.assertDraftable(scope, dto);
    return appendProgrammeOnce(() =>
      this.prisma.$transaction(async (tx) => {
        await live(tx);
        const row = await tx.academic_programme_drafts.create({
          data: {
            ...content,
            tenant_id: tenantId,
            organization_id,
            programme_id: programme_id ?? randomUUID(),
            effective_from: new Date(effective_from),
            drafted_by: userId,
            intent_id: key,
            intent_digest: digest,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'academic_programme.drafted',
            resource_type: 'academic_programme_draft',
            resource_id: row.id,
            school_id: organization_id,
            changes: {
              academic_program_id: row.programme_id,
              base_version: row.base_version,
            },
            status: 'success',
          },
        });
        return row;
      }),
    );
  }

  private async assertDraftable(
    scope: ProgrammeScope,
    dto: DraftAcademicProgrammeDto,
  ): Promise<void> {
    await assertDepartmentInSchool(this.prisma, scope, dto.department_id);
    if (!dto.programme_id) {
      await assertCodeFree(this.prisma, scope.tenantId, dto.code);
      return;
    }
    const record = await programmeInSchool(
      this.prisma,
      scope,
      dto.programme_id,
    );
    if (!record) throw programmeRefusals.notFound();
    if (
      record.code !== dto.code ||
      record.department_id !== dto.department_id
    ) {
      throw programmeRefusals.identityChange();
    }
  }

  async publish(
    { userId, tenantId }: ProgrammeActor,
    draftId: string,
    { organization_id }: AcademicProgrammeSchoolDto,
    key: string,
    live: LiveProgrammeAuthority,
  ) {
    const draft = await this.prisma.academic_programme_drafts.findFirst({
      where: { id: draftId, tenant_id: tenantId, organization_id },
    });
    if (!draft) throw programmeRefusals.draftNotFound();
    if (draft.drafted_by === userId) throw programmeRefusals.selfPublish();
    const scope = { tenantId, organizationId: organization_id };
    return appendProgrammeOnce(() =>
      this.prisma.$transaction(async (tx) => {
        const named = await this.approvers.isNamedApprover(
          organization_id,
          ACADEMIC_PROGRAMME_APPROVER_FAMILY,
          userId,
          tx,
        );
        if (!named) throw programmeRefusals.approverRequired();
        // After the approver check took its locks.
        await live(tx);
        return publishProgrammeInTransaction(tx, scope, draft, userId, key);
      }),
    );
  }
}
