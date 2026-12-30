import { Inject, Injectable } from '@nestjs/common';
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
  createFacultyDraftInTx,
  publishFacultyVersionInTx,
  replayFacultyVersion,
} from './university-faculty-versions-write.helper';
import {
  boundedTertiaryLimit,
  isUniqueViolation,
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
    const scope = await scopedFacultyLeaf(
      this.prisma,
      context,
      facultyId,
      'faculty_version.create',
    );
    await this.require(scope, 'tertiary.structure.faculty_version.create');
    const content = {
      stable_id: facultyId,
      base_version_id: dto.base_version_id ?? null,
      faculty_name: dto.faculty_name.trim(),
      faculty_code: dto.faculty_code.toUpperCase().trim(),
      description: dto.description?.trim() || null,
    };
    const digest = tertiaryIntentDigest(
      'faculty_version.create',
      scope,
      content,
    );
    const replay = await replayFacultyVersion(
      this.prisma,
      scope,
      dto.intent_id,
      digest,
    );
    if (replay) return replay;
    try {
      return await this.prisma.$transaction((tx) =>
        createFacultyDraftInTx(tx, scope, facultyId, content, dto, digest),
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await replayFacultyVersion(
        this.prisma,
        scope,
        dto.intent_id,
        digest,
      );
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
    const scope = await scopedFacultyLeaf(
      this.prisma,
      context,
      facultyId,
      'faculty_version.publish',
    );
    await this.require(scope, 'tertiary.structure.faculty_version.publish');
    return this.prisma.$transaction((tx) =>
      publishFacultyVersionInTx(tx, scope, facultyId, versionId, dto),
    );
  }

  async history(
    context: UniversityAuthorizationContext,
    facultyId: string,
    query: InstitutionModelVersionPageQueryDto,
  ) {
    const scope = await scopedFacultyLeaf(
      this.prisma,
      context,
      facultyId,
      'faculty_version.read',
    );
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

  private require(
    scope: TertiaryLeafScope,
    capability: Parameters<typeof requireTertiaryCapability>[1]['capability'],
  ) {
    return requireTertiaryCapability(this.grants, {
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      actorId: scope.actorId,
      capability,
      secondFactorVerified: scope.secondFactorVerified,
      impersonated: scope.impersonated,
    });
  }
}
