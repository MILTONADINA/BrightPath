import { Injectable } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import { SHA256_HEX } from './record-release-evidence.dto';
import {
  RELEASE_EVIDENCE_READ_DUTY,
  RELEASE_EVIDENCE_RECORD_DUTY,
  ReleaseEvidenceDuty,
} from './release-evidence-duty';
import {
  EVIDENCE_PAGE_DEFAULT,
  type PublishedReleasePageDto,
  type ReleaseEvidencePageQueryDto,
  type ReleaseEvidenceRecordPageDto,
  type ReleaseEvidenceRecordsQueryDto,
} from './release-evidence-list.dto';
import { RECORD_SELECT, recordView } from './release-evidence-record.helper';

/**
 * FR-023.b: the pages the recording screen shows and picks from.
 * PLATFORM_CONTROL_PLANE data (no tenant column): the duty is the scope.
 */
@Injectable()
export class ReleaseEvidenceListService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly duty: ReleaseEvidenceDuty,
  ) {}

  async records(
    req: AuthenticatedRequest,
    query: ReleaseEvidenceRecordsQueryDto,
  ): Promise<ReleaseEvidenceRecordPageDto> {
    await this.require(req, RELEASE_EVIDENCE_READ_DUTY);
    const limit = query.limit ?? EVIDENCE_PAGE_DEFAULT;
    const rows = await this.prisma.release_evidence.findMany({
      where: query.surface ? { surface: query.surface } : {},
      orderBy: [{ captured_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...after(query),
      select: { ...RECORD_SELECT, superseded_by: { select: { id: true } } },
    });
    const page = rows.slice(0, limit);
    return {
      pagination: 'LIVE_KEYSET',
      items: page.map((row) => ({
        ...recordView(row),
        superseded_by_id: row.superseded_by?.id ?? null,
      })),
      next_cursor: rows.length > limit ? page[page.length - 1].id : null,
    };
  }

  /** The manifests release control admitted; none is published from here. */
  async releases(
    req: AuthenticatedRequest,
    query: ReleaseEvidencePageQueryDto,
  ): Promise<PublishedReleasePageDto> {
    await this.require(req, RELEASE_EVIDENCE_RECORD_DUTY);
    const limit = query.limit ?? EVIDENCE_PAGE_DEFAULT;
    const rows = await this.prisma.release_profile_manifests.findMany({
      orderBy: [{ generation: 'desc' }, { id: 'desc' }],
      distinct: ['manifest_digest'],
      take: limit + 1,
      ...after(query),
      select: {
        id: true,
        manifest_id: true,
        manifest_digest: true,
        generation: true,
        artifact_manifest_id: true,
        catalogue_digest: true,
      },
    });
    const page = rows.slice(0, limit);
    return {
      pagination: 'LIVE_KEYSET',
      // Only a release a record can bind to (releaseBinding) is offered.
      items: page
        .filter(
          (r) =>
            SHA256_HEX.test(r.artifact_manifest_id) &&
            SHA256_HEX.test(r.catalogue_digest),
        )
        .map((r) => ({
          release_manifest_digest: r.manifest_digest,
          manifest_id: r.manifest_id,
          generation: r.generation,
          artifact_digest: r.artifact_manifest_id,
          catalogue_digest: r.catalogue_digest,
        })),
      next_cursor: rows.length > limit ? page[page.length - 1].id : null,
    };
  }

  private async require(
    req: AuthenticatedRequest,
    duty: string,
  ): Promise<void> {
    if (await this.duty.holder(req, duty)) return;
    throw new DomainException(
      ErrorCode.SECURITY_CAPABILITY_DENIED,
      'Not permitted',
    );
  }
}

function after(query: ReleaseEvidencePageQueryDto): {
  cursor?: { id: string };
  skip?: number;
} {
  return query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {};
}
