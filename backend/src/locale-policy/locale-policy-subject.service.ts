import { Injectable } from '@nestjs/common';
import { normaliseSubjectCode } from '../common/graph-locale-policy-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_PAGE_SIZE } from './dto/locale-policy-common.dto';
import type {
  LocalePolicyArchiveSubjectDto,
  LocalePolicyCreateSubjectDto,
  LocalePolicySubjectDto,
  LocalePolicySubjectPageDto,
  LocalePolicySupersedeSubjectDto,
} from './dto/locale-policy-subject.dto';
import {
  localePolicyDigest,
  runWithLocalePolicyIntent,
} from './locale-policy-intent.helper';
import type { LocalePolicyActor } from './locale-policy-level-structure.service';
import { assertSchoolInScope, throwIfRefused } from './locale-policy-request';
import {
  archiveSubjectEffect,
  createSubjectEffect,
  supersedeSubjectEffect,
} from './locale-policy-subject-effects.helper';
import {
  duplicateAsRefusal,
  findSubjectVersion,
  listSubjects,
  toSubjectDto,
} from './locale-policy-subject.helper';

/**
 * BP-ACADEMIC-SUBJECT-001 (US-24.2, FR-013). Subjects are school-scoped,
 * versioned definitions. Supersede writes version N+1 and keeps N; archive is a
 * status change, so grades and assignments that reference any version keep
 * resolving. Every query carries tenant AND school predicates.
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
  ): Promise<LocalePolicySubjectDto> {
    assertSchoolInScope(actor.scope, organizationId);
    const scope = {
      tenantId: actor.tenantId,
      organizationId,
      actorId: actor.actorId,
    };
    const digest = localePolicyDigest('LOCALE_SUBJECT_SUPERSEDE', id, {
      ...dto,
    });
    return duplicateAsRefusal(() =>
      this.prisma.$transaction((tx) =>
        runWithLocalePolicyIntent(
          tx,
          {
            ...scope,
            operation: 'LOCALE_SUBJECT_SUPERSEDE',
            intentId: dto.intent_id,
            digest,
          },
          () => supersedeSubjectEffect(tx, scope, id, dto),
        ),
      ),
    );
  }

  async archive(
    actor: LocalePolicyActor,
    id: string,
    organizationId: string,
    dto: LocalePolicyArchiveSubjectDto,
  ): Promise<LocalePolicySubjectDto> {
    assertSchoolInScope(actor.scope, organizationId);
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
          () => archiveSubjectEffect(tx, scope, id, dto.base_version_no),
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
    const scope = { tenantId: actor.tenantId, organizationId };
    return toSubjectDto(await findSubjectVersion(this.prisma, scope, id));
  }
}
