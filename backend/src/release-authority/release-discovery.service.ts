import { BadRequestException, Injectable } from '@nestjs/common';
import {
  isReleaseRestrictedRuntime,
  releaseAuthorityUnavailable,
} from '../common/guards/release-admission.guard';
import type {
  ReleaseDiscoveryOperationDto,
  ReleaseDiscoveryQueryDto,
  ReleaseDiscoveryResponseDto,
} from './dto/release-discovery.dto';
import { type CatalogueEntry, operationCatalogue } from './operation-catalogue';
import type { ReleaseDecision } from './release-envelope.types';
import { ReleaseEnvelopeService } from './release-envelope.service';

const CATALOGUE_ID = /^(?:http|cron)\.[\w.$-]+$/;

export function encodeDiscoveryCursor(operationId: string): string {
  return Buffer.from(operationId, 'utf8').toString('base64url');
}

export function decodeDiscoveryCursor(cursor: string): string {
  const operationId = Buffer.from(cursor, 'base64url').toString('utf8');
  if (
    !CATALOGUE_ID.test(operationId) ||
    encodeDiscoveryCursor(operationId) !== cursor
  ) {
    throw new BadRequestException('Invalid discovery cursor');
  }
  return operationId;
}

/**
 * INV-AUTHZ-033 — release discovery (LB-12, server side). The response is a
 * navigation projection of exactly the manifest the release envelope admitted
 * for this request, rechecked at the same generation before answering. It is
 * never authority: the server gate decides every call.
 */
@Injectable()
export class ReleaseDiscoveryService {
  constructor(private readonly envelope: ReleaseEnvelopeService) {}

  async discover(
    query: ReleaseDiscoveryQueryDto,
    admission: ReleaseDecision | undefined,
  ): Promise<ReleaseDiscoveryResponseDto> {
    const limit = query.limit;
    const after =
      query.cursor === undefined ? null : decodeDiscoveryCursor(query.cursor);
    if (admission === undefined) {
      // Only an unrestricted runtime may legitimately reach here unadmitted.
      if (isReleaseRestrictedRuntime(process.env)) {
        throw releaseAuthorityUnavailable();
      }
      return {
        success: true,
        data: {
          state: 'NO_PROFILE_SELECTED',
          authority: 'UX_HINT_ONLY',
          manifestDigest: null,
          generation: null,
          operations: null,
        },
        meta: { limit, hasMore: false, nextCursor: null },
      };
    }
    const enabled = await this.envelope.admittedOperations(admission);
    if (!enabled) throw releaseAuthorityUnavailable();
    // admittedOperations returns a list only for an admitted decision.
    const admitted = admission as Extract<ReleaseDecision, { admitted: true }>;
    const remaining =
      after === null ? enabled : enabled.filter((id) => id > after);
    const page = remaining.slice(0, limit);
    const hasMore = remaining.length > limit;
    const catalogue = operationCatalogue();
    return {
      success: true,
      data: {
        state: 'PROFILE_SELECTED',
        authority: 'UX_HINT_ONLY',
        manifestDigest: admitted.manifestDigest,
        generation: admitted.generation,
        operations: page.map((id): ReleaseDiscoveryOperationDto => ({
          catalogueOperationId: id,
          kind: (catalogue.entries.get(id) as CatalogueEntry).kind as
            'HTTP_ROUTE' | 'SCHEDULE',
        })),
      },
      meta: {
        limit,
        hasMore,
        nextCursor: hasMore
          ? encodeDiscoveryCursor(page[page.length - 1])
          : null,
      },
    };
  }
}
