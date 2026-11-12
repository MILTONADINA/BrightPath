import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { assertOrganizationAccessibleToActor } from '../common/organization-tenant-guard';
import { COMM_SENDER_ROLES } from './comm-admin.access';
import {
  EMAIL_PREVIEW_CHARS,
  findSensitivePreviewCategories,
  SENSITIVE_PREVIEW_CATEGORIES,
} from './communication-preview-minimisation.helper';
import {
  CreatePreviewCheckDto,
  PreviewCheckResultDto,
} from './dto/communication-preview-check.dto';
import {
  measureSmsSegments,
  type SmsSegmentation,
} from './sms/sms-segmentation.helper';

/**
 * Preview-minimisation gate for outbound email and SMS (features/feature-09
 * FR-002, FR-017; BP-COMMS-EMAIL-DISCLOSURE-001, BP-COMMS-SMS-DISCLOSURE-001).
 *
 * The decision is recorded in the same transaction as its audit row, keyed by
 * intent_id so a retried request returns the committed decision. Only category
 * names and character counts are stored; the submitted text is never persisted
 * and never echoed. Authority is the caller's school-scoped sender role, so a
 * role row for one school does not admit a preview for another.
 */
@Injectable()
export class CommunicationPreviewCheckService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async recordCheck(
    tenantId: string,
    userId: string,
    dto: CreatePreviewCheckDto,
  ): Promise<PreviewCheckResultDto> {
    await assertOrganizationAccessibleToActor(
      this.prisma,
      tenantId,
      userId,
      dto.organization_id,
      COMM_SENDER_ROLES,
    );
    const preview = previewFor(dto);
    const categories = findSensitivePreviewCategories(preview.text);
    const decision: 'allowed' | 'refused' =
      categories.length > 0 ? 'refused' : 'allowed';
    const segmentation =
      dto.channel === 'sms' ? measureSmsSegments(dto.body) : null;
    const digest = idempotencyFingerprint('communication-preview-check', {
      channel: dto.channel,
      organization_id: dto.organization_id,
      subject: dto.subject ?? null,
      body: dto.body,
    });

    return this.prisma.$transaction(async (tx) => {
      const committed = await tx.communication_preview_checks.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
      if (committed) {
        if (committed.request_digest !== digest) {
          throw new ConflictException(
            'intent_id was already used for a different preview check',
          );
        }
        return toResult(committed, true, segmentation);
      }
      const row = await tx.communication_preview_checks.create({
        data: {
          tenant_id: tenantId,
          organization_id: dto.organization_id,
          intent_id: dto.intent_id,
          request_digest: digest,
          channel: dto.channel,
          decision,
          categories,
          preview_chars: preview.length,
          actor_id: userId,
        },
      });
      await this.audit.logAwait(
        {
          tenantId,
          userId,
          action: 'CREATE',
          resourceType: 'CommunicationPreviewCheck',
          resourceId: row.id,
          schoolId: dto.organization_id,
          changes: { channel: dto.channel, decision, categories },
        },
        { tx },
      );
      return toResult(row, false, segmentation);
    });
  }
}

/**
 * The text a recipient's preview surface shows for this channel. `length` is
 * the count of characters actually visible, which is what is recorded.
 */
function previewFor(dto: CreatePreviewCheckDto): {
  text: string;
  length: number;
} {
  if (dto.channel === 'email') {
    if (dto.subject === undefined || dto.subject.length === 0) {
      throw new BadRequestException(
        'subject is required for the email channel',
      );
    }
    const visibleBody = dto.body.slice(0, EMAIL_PREVIEW_CHARS);
    const text = `${dto.subject}\n${visibleBody}`;
    return { text, length: text.length };
  }
  // An SMS body is its own lock-screen preview, so the whole body is shown.
  return { text: dto.body, length: dto.body.length };
}

function toResult(
  row: {
    id: string;
    intent_id: string;
    channel: string;
    decision: string;
    categories: string[];
    preview_chars: number;
  },
  replayed: boolean,
  segmentation: SmsSegmentation | null,
): PreviewCheckResultDto {
  return {
    id: row.id,
    intent_id: row.intent_id,
    channel: row.channel as PreviewCheckResultDto['channel'],
    decision: row.decision as PreviewCheckResultDto['decision'],
    categories: row.categories,
    checked_categories: [...SENSITIVE_PREVIEW_CATEGORIES],
    preview_chars: row.preview_chars,
    sms_encoding: segmentation?.encoding ?? null,
    sms_segments: segmentation?.segments ?? null,
    sms_utf8_bytes: segmentation?.utf8_bytes ?? null,
    replayed,
  };
}
