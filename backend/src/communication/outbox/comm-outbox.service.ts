import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { sanitizeRichContent } from '../../common/rich-content-allowlist.helper';
import {
  SMS_PREVIEW_SENSITIVE_DETAIL,
  findSensitivePreviewCategories,
} from '../communication-preview-minimisation.helper';
import {
  COMM_CAPABILITY_GRANTS,
  requireCommCapability,
  type CommCapabilityGrantSource,
} from './comm-capability-grants';
import { enqueueOutboxTx } from './comm-outbox-enqueue.helper';
import {
  OUTBOX_LEARNER_UNAVAILABLE,
  toOutboxItem,
} from './comm-outbox-rules.helper';
import type {
  CommOutboxEnqueueDto,
  CommOutboxEnqueueResponseDto,
  CommOutboxListQueryDto,
  CommOutboxListResponseDto,
} from '../dto/comm-outbox.dto';

/**
 * features/feature-09 FR-023 (BP-COMMS-PROVIDER-CHANNEL-001). Accepts a message into
 * the durable outbox and lists the school's outbox rows. Authority is a capability
 * grant for the named school, never a role label. Every query carries the tenant and
 * school predicates because the backend bypasses RLS.
 */
@Injectable()
export class CommOutboxService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
  ) {}

  async enqueue(
    tenantId: string,
    actorId: string,
    dto: CommOutboxEnqueueDto,
  ): Promise<CommOutboxEnqueueResponseDto> {
    await requireCommCapability(this.grants, {
      tenantId,
      organizationId: dto.organization_id,
      actorId,
      capability: 'communication.outbox.enqueue',
    });
    const body = sanitizeRichContent(dto.body, 'sms');
    if (!body.trim()) throw new BadRequestException('COMM_OUTBOX_BODY_EMPTY');
    const categories = findSensitivePreviewCategories(body);
    if (categories.length > 0) {
      throw new BadRequestException({
        code: SMS_PREVIEW_SENSITIVE_DETAIL,
        message: 'The SMS contains sensitive school detail.',
        categories,
      });
    }
    const learners = await this.prisma.students.findMany({
      where: {
        id: { in: dto.learner_refs },
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        deleted_at: null,
      },
      select: { id: true },
      take: dto.learner_refs.length,
    });
    if (learners.length !== new Set(dto.learner_refs).size) {
      throw new ForbiddenException(OUTBOX_LEARNER_UNAVAILABLE);
    }
    return enqueueOutboxTx(this.prisma, {
      tenantId,
      actorId,
      dto,
      body,
      now: new Date(),
    });
  }

  async list(
    tenantId: string,
    actorId: string,
    query: CommOutboxListQueryDto,
  ): Promise<CommOutboxListResponseDto> {
    await requireCommCapability(this.grants, {
      tenantId,
      organizationId: query.organization_id,
      actorId,
      capability: 'communication.outbox.read',
    });
    const limit = Math.min(query.limit ?? 50, 100);
    const offset = query.offset ?? 0;
    const rows = await this.prisma.comm_outbox.findMany({
      where: { tenant_id: tenantId, organization_id: query.organization_id },
      select: {
        id: true,
        state: true,
        purpose: true,
        recipient_relationship_id: true,
        reserved_segments: true,
        suppression_reason: true,
        created_at: true,
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      skip: offset,
      take: limit + 1,
    });
    return {
      items: rows.slice(0, limit).map(toOutboxItem),
      limit,
      offset,
      has_more: rows.length > limit,
    };
  }
}
