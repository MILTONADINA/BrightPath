import { randomUUID } from 'crypto';
import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { sanitizeStoredRichContent } from '../common/rich-content-allowlist.helper';
import type { CreateLocaleTemplateDto } from './dto/communication-locale.dto';
import { commIntentDigest, runCommIntent } from './comm-mutation-intent.helper';

/**
 * features/feature-09 FR-005 reviewed template create, under FR-026 durable intent
 * replay. The template id is chosen before the effect so the claim can be written
 * first; a repeat replays that template inside the tenant.
 */
export function recordLocaleTemplateWithIntent(
  prisma: PrismaService,
  tenantId: string,
  reviewerId: string,
  dto: CreateLocaleTemplateDto,
) {
  const operationId = 'communication.locale_template.create' as const;
  const id = randomUUID();
  return runCommIntent(
    prisma,
    {
      tenantId,
      intentId: dto.intent_id,
      operationId,
      actorId: reviewerId,
      scopeRef: `locale_template:${dto.language_code}:${dto.template_key}`,
      requestDigest: commIntentDigest(operationId, {
        language_code: dto.language_code,
        template_key: dto.template_key,
        body_text: dto.body_text,
      }),
    },
    id,
    {
      replay: async (tx, resultRef) => {
        const row = await tx.communication_locale_templates.findFirst({
          where: { id: resultRef, tenant_id: tenantId },
        });
        if (!row) throw new NotFoundException('LOCALE_TEMPLATE_NOT_FOUND');
        return row;
      },
      mutate: (tx) =>
        tx.communication_locale_templates.create({
          data: {
            id,
            tenant_id: tenantId,
            language_code: dto.language_code,
            template_key: dto.template_key,
            body_text: sanitizeStoredRichContent(dto.body_text),
            author_id: reviewerId,
            reviewed_by: reviewerId,
          },
        }),
    },
  );
}
