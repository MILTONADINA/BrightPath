import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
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
 * BP-ACADEMIC-SUBJECT-001 (US-24.2, FR-013). School-scoped, versioned subjects. Supersede writes version N+1
 * and keeps N; archive is a status change, so references to any version keep resolving. Every query carries
 * tenant AND school predicates. `get` reads in this class so the wire inventory (INV-VERIFY-078) can follow it.
 */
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
    actor: LocalePolicyActor,
    id: string,
    organizationId: string,
    dto: LocalePolicySupersedeSubjectDto,
    /** LC-009: the route's check, run first in the writing transaction. */
    recheck?: (tx: Prisma.TransactionClient) => Promise<void>,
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
        await recheck?.(tx);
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
