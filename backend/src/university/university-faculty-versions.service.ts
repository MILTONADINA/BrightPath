import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type {
  InstitutionModelFacultyVersionCreateDto,
  InstitutionModelVersionPageQueryDto,
  InstitutionModelVersionPublishDto,
} from './dto/university-structure-versions.dto';
import {
  TERTIARY_CAPABILITY_GRANTS,
  requireTertiaryCapability,
  type TertiaryCapabilityGrantSource,
} from './university-tertiary-ports';
import {
  facultyVersionView,
  scopedFacultyLeaf,
  versionCursor,
} from './university-structure-scope.helper';
import {
  auditTertiary,
  boundedTertiaryLimit,
  isUniqueViolation,
  lockVersionChain,
  tertiaryIntentConflict,
  tertiaryIntentDigest,
  versionConflict,
  versionPage,
} from './university-structure-versions.helper';
import type { TertiaryLeafScope } from './university-tertiary-scope.helper';

/**
 * features/feature-62 FR-016 / US-62.7: faculty (school-unit) versions.
 * A draft is immutable with a stable identity (faculties.id) and an ordered
 * version_no inside one school leaf; a superseding draft names its exact base.
 * Publication is a separate transition. Nothing here rewrites the legacy
 * faculties row, a programme reference, or grants the dean any access.
 */
@Injectable()
export class UniversityFacultyVersionsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(TERTIARY_CAPABILITY_GRANTS)
    private readonly grants: TertiaryCapabilityGrantSource,
  ) {}

  async createDraft(
    context: UniversityAuthorizationContext,
    facultyId: string,
    dto: InstitutionModelFacultyVersionCreateDto,
  ) {
    const scope = await scopedFacultyLeaf(this.prisma, context, facultyId, 'faculty_version.create');
    await this.require(scope, 'tertiary.structure.faculty_version.create');
    const content = {
      stable_id: facultyId,
      base_version_id: dto.base_version_id ?? null,
      faculty_name: dto.faculty_name.trim(),
      faculty_code: dto.faculty_code.toUpperCase().trim(),
      description: dto.description?.trim() || null,
    };
    const digest = tertiaryIntentDigest('faculty_version.create', scope, content);
    const replay = await this.replay(scope, dto.intent_id, digest);
    if (replay) return replay;
    try {
      return await this.prisma.$transaction(async (tx) => {
        await lockVersionChain(tx, 'faculty_versions', scope.organizationId, facultyId);
        const head = await tx.faculty_versions.findFirst({
          where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, stable_id: facultyId },
          orderBy: { version_no: 'desc' },
          select: { id: true, version_no: true },
        });
        if ((head?.id ?? null) !== content.base_version_id)
          throw versionConflict('The base version is stale; reload the latest version', {
            current_version_no: head?.version_no ?? null,
          });
        const created = await tx.faculty_versions.create({
          data: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            stable_id: facultyId,
            version_no: (head?.version_no ?? 0) + 1,
            supersedes_id: head?.id ?? null,
            faculty_name: content.faculty_name,
            faculty_code: content.faculty_code,
            description: content.description,
            intent_id: dto.intent_id,
            intent_digest: digest,
            created_by: scope.actorId,
          },
        });
        await auditTertiary(tx, scope, 'faculty.version.created', 'faculty_version', created.id, {
          stable_id: facultyId,
          version_no: created.version_no,
          supersedes_id: created.supersedes_id,
        });
        return facultyVersionView(created);
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.replay(scope, dto.intent_id, digest);
      if (raced) return raced;
      throw versionConflict('A concurrent change superseded this base version');
    }
  }

  async publish(
    context: UniversityAuthorizationContext,
    facultyId: string,
    versionId: string,
    dto: InstitutionModelVersionPublishDto,
  ) {
    const scope = await scopedFacultyLeaf(this.prisma, context, facultyId, 'faculty_version.publish');
    await this.require(scope, 'tertiary.structure.faculty_version.publish');
    return this.prisma.$transaction(async (tx) => {
      await lockVersionChain(tx, 'faculty_versions', scope.organizationId, facultyId);
      const where = { id: versionId, tenant_id: scope.tenantId, organization_id: scope.organizationId, stable_id: facultyId };
      const version = await tx.faculty_versions.findFirst({ where });
      if (!version) throw new NotFoundException('Faculty version not found');
      if (version.publication_state === 'published') return facultyVersionView(version);
      const head = await tx.faculty_versions.findFirst({
        where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, stable_id: facultyId },
        orderBy: { version_no: 'desc' },
        select: { id: true },
      });
      if (head?.id !== version.id)
        throw versionConflict('A newer version supersedes this draft');
      const changed = await tx.faculty_versions.updateMany({
        where: { ...where, publication_state: 'draft' },
        data: { publication_state: 'published', published_at: new Date(), published_by: scope.actorId },
      });
      if (changed.count !== 1) throw versionConflict('The draft changed concurrently');
      const published = await tx.faculty_versions.findFirstOrThrow({ where });
      await auditTertiary(tx, scope, 'faculty.version.published', 'faculty_version', versionId, {
        stable_id: facultyId,
        version_no: published.version_no,
        intent_id: dto.intent_id,
      });
      return facultyVersionView(published);
    });
  }

  async history(
    context: UniversityAuthorizationContext,
    facultyId: string,
    query: InstitutionModelVersionPageQueryDto,
  ) {
    const scope = await scopedFacultyLeaf(this.prisma, context, facultyId, 'faculty_version.read');
    await this.require(scope, 'tertiary.structure.faculty_version.read');
    const limit = boundedTertiaryLimit(query.limit);
    const before = versionCursor(query.cursor);
    const rows = await this.prisma.faculty_versions.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        stable_id: facultyId,
        ...(before ? { version_no: { lt: before } } : {}),
      },
      orderBy: { version_no: 'desc' },
      take: limit + 1,
    });
    return versionPage(rows.map(facultyVersionView), limit);
  }

  private require(scope: TertiaryLeafScope, capability: Parameters<typeof requireTertiaryCapability>[1]['capability']) {
    return requireTertiaryCapability(this.grants, {
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      actorId: scope.actorId,
      capability,
    });
  }

  /** Retry after response loss returns the same draft; a changed body is 409. */
  private async replay(scope: TertiaryLeafScope, intentId: string, digest: string) {
    const prior = await this.prisma.faculty_versions.findFirst({
      where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, intent_id: intentId },
    });
    if (!prior) return null;
    if (prior.intent_digest !== digest) throw tertiaryIntentConflict();
    return facultyVersionView(prior);
  }
}
