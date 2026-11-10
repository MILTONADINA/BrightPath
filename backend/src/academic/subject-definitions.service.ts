import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  normalizeSubjectCode,
  planSubjectArchive,
  planSubjectSupersession,
} from './academic-subject-version.helper';
import {
  academicRequestDigest,
  decideIntentReplay,
  mapUniqueViolation,
} from './academic-version-intent.helper';
import {
  ArchiveSubjectDefinitionDto,
  CreateSubjectDefinitionDto,
  SupersedeSubjectDefinitionDto,
} from './dto/subject-definition.dto';
import {
  assertSubjectCodeFree,
  assertSubjectSchoolVisible,
  findScopedSubject,
  findSubjectByIntent,
  SubjectActor,
} from './subject-definition-scope.helper';
import {
  SUBJECT_CODE_TAKEN,
  SUBJECT_SELECT,
  subjectView,
  toSubjectRef,
} from './subject-definition.helper';

/**
 * School-scoped subject definitions (BP-ACADEMIC-SUBJECT-001, US-24.2, FR-013):
 * create, supersede and archive. Every write names one school the actor's scope
 * covers. Supersede and archive change status and never delete, so grades and
 * other references keep resolving. Quarantine queue: SubjectQuarantineService.
 */
@Injectable()
export class SubjectDefinitionsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(actor: SubjectActor, dto: CreateSubjectDefinitionDto) {
    await assertSubjectSchoolVisible(this.prisma, actor, dto.organization_id);
    const code = dto.code.normalize('NFC').trim();
    const digest = academicRequestDigest({
      kind: 'academic.subject',
      actor_user_id: actor.actorUserId,
      operation: 'create',
      organization_id: dto.organization_id,
      code_normalized: normalizeSubjectCode(code),
      name: dto.name.trim(),
      description: dto.description ?? null,
      category: dto.category ?? null,
      curriculum_version: dto.curriculum_version ?? null,
    });
    const replay = decideIntentReplay(
      await findSubjectByIntent(this.prisma, actor, dto.intent_id),
      digest,
    );
    if (replay) return subjectView(replay);

    await assertSubjectCodeFree(
      this.prisma,
      actor.tenantId,
      dto.organization_id,
      code,
    );
    const created = await mapUniqueViolation(
      this.prisma.$transaction(async (tx) => {
        const row = await tx.subjects.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: dto.organization_id,
            needs_school_assignment: false,
            name: dto.name.trim(),
            code,
            code_normalized: normalizeSubjectCode(code),
            description: dto.description ?? null,
            category: dto.category ?? null,
            curriculum_version: dto.curriculum_version ?? null,
            status: 'active',
            version: 1,
            is_active: true,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
          select: SUBJECT_SELECT,
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: actor.tenantId,
            user_id: actor.actorUserId,
            action: 'academic.subject.created',
            resource_type: 'subject',
            resource_id: row.id,
            status: 'success',
            changes: { organization_id: dto.organization_id, version: 1 },
          },
        });
        return row;
      }),
      SUBJECT_CODE_TAKEN,
    );
    return subjectView(created);
  }

  async supersede(
    actor: SubjectActor,
    id: string,
    dto: SupersedeSubjectDefinitionDto,
  ) {
    const current = await findScopedSubject(this.prisma, actor, id);
    const name = dto.name.trim();
    const curriculumVersion = dto.curriculum_version.trim();
    const digest = academicRequestDigest({
      kind: 'academic.subject',
      actor_user_id: actor.actorUserId,
      operation: 'supersede',
      subject_id: id,
      name,
      curriculum_version: curriculumVersion,
      description: dto.description ?? null,
      category: dto.category ?? null,
    });
    const replay = decideIntentReplay(
      await findSubjectByIntent(this.prisma, actor, dto.intent_id),
      digest,
    );
    if (replay) return subjectView(replay);

    const plan = planSubjectSupersession(toSubjectRef(current), {
      name,
      curriculum_version: curriculumVersion,
    });
    const created = await mapUniqueViolation(
      this.prisma.$transaction(async (tx) => {
        // The prior row leaves the active set before the successor is inserted,
        // so the per-school active-code index never sees two active rows.
        const flipped = await tx.subjects.updateMany({
          where: { id, tenant_id: actor.tenantId, status: 'active' },
          data: { status: plan.prior_status, is_active: false },
        });
        if (flipped.count !== 1) {
          throw new ConflictException(
            'Only an active subject can be superseded',
          );
        }
        const row = await tx.subjects.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: current.organization_id,
            needs_school_assignment: false,
            name,
            code: current.code,
            code_normalized: current.code_normalized,
            description: dto.description ?? current.description,
            category: dto.category ?? current.category,
            curriculum_version: curriculumVersion,
            status: 'active',
            version: plan.next_version,
            prior_version_id: plan.prior_version_id,
            is_active: true,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
          select: SUBJECT_SELECT,
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: actor.tenantId,
            user_id: actor.actorUserId,
            action: 'academic.subject.superseded',
            resource_type: 'subject',
            resource_id: row.id,
            status: 'success',
            changes: {
              prior_version_id: plan.prior_version_id,
              version: plan.next_version,
            },
          },
        });
        return row;
      }),
      SUBJECT_CODE_TAKEN,
    );
    return subjectView(created);
  }

  async archive(
    actor: SubjectActor,
    id: string,
    _dto: ArchiveSubjectDefinitionDto,
  ) {
    const current = await findScopedSubject(this.prisma, actor, id);
    planSubjectArchive(toSubjectRef(current));
    await this.prisma.$transaction(async (tx) => {
      const flipped = await tx.subjects.updateMany({
        where: { id, tenant_id: actor.tenantId, status: { not: 'archived' } },
        data: { status: 'archived', is_active: false },
      });
      if (flipped.count !== 1)
        throw new ConflictException('Subject is already archived');
      await tx.audit_logs.create({
        data: {
          tenant_id: actor.tenantId,
          user_id: actor.actorUserId,
          action: 'academic.subject.archived',
          resource_type: 'subject',
          resource_id: id,
          status: 'success',
          changes: {
            organization_id: current.organization_id,
            version: current.version,
          },
        },
      });
    });
    return subjectView({ ...current, status: 'archived', is_active: false });
  }
}
