import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  COMM_CAPABILITY_GRANTS,
  type CommCapabilityGrantSource,
} from '../outbox/comm-capability-grants';
import type {
  CommModerationCaseListQueryDto,
  CommModerationCaseListResponseDto,
} from './comm-moderation-case-list.dto';
import { listModerationCases } from './comm-moderation-case-list.helper';

/**
 * features/feature-09 FR-011 / US-09.2. The moderation case list (triage queue); see
 * listModerationCases for the capability, conflict exclusion and minimum projection.
 */
@Injectable()
export class CommModerationCaseListService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
  ) {}

  list(
    tenantId: string,
    actorId: string,
    query: CommModerationCaseListQueryDto,
  ): Promise<CommModerationCaseListResponseDto> {
    return listModerationCases(
      this.prisma,
      this.grants,
      tenantId,
      actorId,
      query,
    );
  }
}
