import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import {
  CRITICAL_RECOVERY_TEMPLATE_KEYS,
  directionForLanguage,
  isolateMixedDirection,
  TEMPLATE_UNAVAILABLE_FALLBACK,
} from './communication-locale.helper';
import {
  ActivateLanguageDto,
  CreateLocaleTemplateDto,
  LanguageActivationResultDto,
  LocaleTemplateResultDto,
  RenderedTemplateDto,
} from './dto/communication-locale.dto';
import { recordLocaleTemplateWithIntent } from './communication-locale-template.helper';

/**
 * Language enablement and reviewed template text (features/feature-09 FR-005,
 * BP-COMMS-LOCALIZATION-AC-001). Activation is refused, with the missing keys
 * named, until the language carries reviewed text for every critical and
 * recovery template. Missing text at render time returns the approved fallback.
 */
@Injectable()
export class CommunicationLocaleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async recordReviewedTemplate(
    tenantId: string,
    reviewerId: string,
    dto: CreateLocaleTemplateDto,
  ): Promise<LocaleTemplateResultDto> {
    try {
      // FR-026: one intent per template; a repeat replays the first result.
      const row = await recordLocaleTemplateWithIntent(
        this.prisma,
        tenantId,
        reviewerId,
        dto,
      );
      return {
        id: row.id,
        language_code: row.language_code,
        template_key: row.template_key,
        direction: directionForLanguage(row.language_code),
      };
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException(
          'A reviewed template already exists for this language and key',
        );
      }
      throw err;
    }
  }

  async activateLanguage(
    tenantId: string,
    userId: string,
    dto: ActivateLanguageDto,
  ): Promise<LanguageActivationResultDto> {
    const direction = directionForLanguage(dto.language_code);
    const digest = idempotencyFingerprint('communication-language-activation', {
      language_code: dto.language_code,
    });

    return this.prisma.$transaction(async (tx) => {
      const committed = await tx.communication_language_activations.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
      if (committed) {
        if (committed.request_digest !== digest) {
          throw new ConflictException(
            'intent_id was already used for a different language activation',
          );
        }
        return {
          id: committed.id,
          language_code: committed.language_code,
          direction: committed.direction as 'ltr' | 'rtl',
          replayed: true,
        };
      }

      // Coverage is a database aggregate: one group per present critical key.
      const present = await tx.communication_locale_templates.groupBy({
        by: ['template_key'],
        where: {
          tenant_id: tenantId,
          language_code: dto.language_code,
          template_key: { in: [...CRITICAL_RECOVERY_TEMPLATE_KEYS] },
        },
        orderBy: { template_key: 'asc' },
      });
      const presentKeys = new Set(present.map((row) => row.template_key));
      const missing = CRITICAL_RECOVERY_TEMPLATE_KEYS.filter(
        (key) => !presentKeys.has(key),
      );
      if (missing.length > 0) {
        throw new BadRequestException({
          code: 'LOCALE_RECOVERY_CONTENT_INCOMPLETE',
          message:
            'The language cannot be enabled until every critical and recovery template has reviewed text.',
          missing_template_keys: missing,
        });
      }

      const row = await tx.communication_language_activations.create({
        data: {
          tenant_id: tenantId,
          language_code: dto.language_code,
          direction,
          intent_id: dto.intent_id,
          request_digest: digest,
          actor_id: userId,
        },
      });
      await this.audit.logAwait(
        {
          tenantId,
          userId,
          action: 'CREATE',
          resourceType: 'CommunicationLanguageActivation',
          resourceId: row.id,
          changes: { language_code: dto.language_code, direction },
        },
        { tx },
      );
      return {
        id: row.id,
        language_code: row.language_code,
        direction,
        replayed: false,
      };
    });
  }

  async renderTemplate(
    tenantId: string,
    languageCode: string,
    templateKey: string,
  ): Promise<RenderedTemplateDto> {
    const direction = directionForLanguage(languageCode);
    const row = await this.prisma.communication_locale_templates.findFirst({
      where: {
        tenant_id: tenantId,
        language_code: languageCode,
        template_key: templateKey,
      },
      select: { body_text: true },
    });
    if (!row) {
      return {
        status: 'fallback',
        language_code: languageCode,
        direction,
        body: null,
        fallback: { ...TEMPLATE_UNAVAILABLE_FALLBACK },
      };
    }
    return {
      status: 'reviewed',
      language_code: languageCode,
      direction,
      body: isolateMixedDirection(row.body_text, direction),
      fallback: null,
    };
  }
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: unknown }).code === 'P2002'
  );
}
