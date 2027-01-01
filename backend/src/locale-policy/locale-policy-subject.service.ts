import { Injectable } from '@nestjs/common';
import type { SubjectActor } from './locale-policy-subject-write-check';
import {
  normaliseSubjectCode,
  parseEffectiveDate,
} from '../common/graph-locale-policy-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_PAGE_SIZE } from './dto/locale-policy-common.dto';
import type {
  LocalePolicyArchiveSubjectDto,
  LocalePolicyCreateSubjectDto,
  LocalePolicySubjectDto,
  LocalePolicySubjectInForcePageDto,
  LocalePolicySubjectPageDto,
  LocalePolicySupersedeSubjectDto,
} from './dto/locale-policy-subject.dto';
import {
  localePolicyDigest,
  runWithLocalePolicyIntent,
} from './locale-policy-intent.helper';
import {
  archiveEndDate,
  subjectsInForceToday,
} from './locale-policy-in-force.helper';
import type { LocalePolicyActor } from './locale-policy-level-structure.service';
import {
  assertSchoolInScope,
  localePolicyNotFound,
  throwIfRefused,
} from './locale-policy-request';
import {
  archiveSubjectEffect,
  createSubjectEffect,
  supersedeSubjectEffect,
} from './locale-policy-subject-effects.helper';
import {
  duplicateAsRefusal,
  listSubjects,
  toSubjectDto,
} from './locale-policy-subject.helper';

/**
 * BP-ACADEMIC-SUBJECT-001 (US-24.2, FR-013). Supersede writes N+1 and keeps N; archive changes status only.
 * Every query carries tenant AND school predicates. `get` reads here for the wire inventory (INV-VERIFY-078). */
@Injectable()
export class LocalePolicySubjectService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    actor: LocalePolicyActor,
    dto: LocalePolicyCreateSubjectDto,
  ): Promise<LocalePolicySubjectDto> {
    assertSchoolInScope(actor.scope, dto.organization_id);
    const codeNormalized = throwIfRefused(normaliseSubjectCode(dto.code));
    throwIfRefused(parseEffectiveDate(dto.effective_from));
    const scope = {
      tenantId: actor.tenantId,
      organizationId: dto.organization_id,
      actorId: actor.actorId,
    };
    const digest = localePolicyDigest(
      'LOCALE_SUBJECT_CREATE',
      dto.organization_id,
      { ...dto },
    );
    return duplicateAsRefusal(() =>
      this.prisma.$transaction((tx) =>
        runWithLocalePolicyIntent(
          tx,
          {
            ...scope,
            operation: 'LOCALE_SUBJECT_CREATE',
            intentId: dto.intent_id,
            digest,
          },
          () => createSubjectEffect(tx, scope, dto, codeNormalized),
        ),
      ),
    );
  }

  async supersede(
    actor: SubjectActor,
    id: string,
    organizationId: string,
    dto: LocalePolicySupersedeSubjectDto,
  ): Promise<LocalePolicySubjectDto> {
    assertSchoolInScope(actor.scope, organizationId);
    throwIfRefused(parseEffectiveDate(dto.effective_from));
    const scope = {
      tenantId: actor.tenantId,
      organizationId,
      actorId: actor.actorId,
    };
    const digest = localePolicyDigest('LOCALE_SUBJECT_SUPERSEDE', id, {
      ...dto,
    });
    return duplicateAsRefusal(() =>
      this.prisma.$transaction(async (tx) => {
        await actor.recheck?.(tx); // LC-009, before the intent
        return runWithLocalePolicyIntent(
          tx,
          {
            ...scope,
            operation: 'LOCALE_SUBJECT_SUPERSEDE',
            intentId: dto.intent_id,
            digest,
          },
          () => supersedeSubjectEffect(tx, scope, id, dto),
        );
      }),
    );
  }

  /** Archive ends the version on `effective_to`, default the school date of this request (BP-GLOBAL-AC-006). */
  async archive(
    actor: LocalePolicyActor,
    id: string,
    organizationId: string,
    dto: LocalePolicyArchiveSubjectDto,
  ): Promise<LocalePolicySubjectDto> {
    assertSchoolInScope(actor.scope, organizationId);
    const effectiveTo = await archiveEndDate(
      this.prisma,
      actor.tenantId,
      dto.effective_to,
      new Date(),
    );
    const scope = {
      tenantId: actor.tenantId,
      organizationId,
      actorId: actor.actorId,
    };
    const digest = localePolicyDigest('LOCALE_SUBJECT_ARCHIVE', id, { ...dto });
    return duplicateAsRefusal(() =>
      this.prisma.$transaction((tx) =>
        runWithLocalePolicyIntent(
          tx,
          {
            ...scope,
            operation: 'LOCALE_SUBJECT_ARCHIVE',
            intentId: dto.intent_id,
            digest,
          },
          () =>
            archiveSubjectEffect(
              tx,
              scope,
              id,
              dto.base_version_no,
              effectiveTo,
            ),
        ),
      ),
    );
  }

  async list(
    actor: LocalePolicyActor,
    organizationId: string,
    limit = DEFAULT_PAGE_SIZE,
    after?: string,
    includeHistory = false,
  ): Promise<LocalePolicySubjectPageDto> {
    assertSchoolInScope(actor.scope, organizationId);
    const scope = { tenantId: actor.tenantId, organizationId };
    return listSubjects(this.prisma, scope, limit, after, includeHistory);
  }

  async get(
    actor: LocalePolicyActor,
    id: string,
    organizationId: string,
  ): Promise<LocalePolicySubjectDto> {
    assertSchoolInScope(actor.scope, organizationId);
    const row = await this.prisma.academic_subject_versions.findFirst({
      where: { id, tenant_id: actor.tenantId, organization_id: organizationId },
    });
    if (!row) throw localePolicyNotFound();
    return toSubjectDto(row);
  }

  async inForceToday(
    actor: LocalePolicyActor,
    organizationId: string,
    limit = DEFAULT_PAGE_SIZE,
    after?: string,
    now: Date = new Date(),
  ): Promise<LocalePolicySubjectInForcePageDto> {
    assertSchoolInScope(actor.scope, organizationId);
    return subjectsInForceToday(
      this.prisma,
      actor.tenantId,
      organizationId,
      limit,
      after,
      now,
    );
  }
}
