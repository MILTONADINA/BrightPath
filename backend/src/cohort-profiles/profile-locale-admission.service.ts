import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { replayOrConflict } from './cohort-profiles-intent.helper';
import {
  COHORT_PROFILES_FEATURE,
  COHORT_PROFILES_MIGRATION,
  isUniqueViolation,
  requestDigest,
} from './cohort-profiles-schema';
import { writeControlAudit } from './control-plane-audit.helper';
import { decideLocaleAdmission } from './profile-locale-admission.helper';
import type { CohortProfilesLocaleAdmissionDto } from './dto/cohort-profiles-evidence.dto';

const LOCALE_SELECT = {
  id: true,
  locale: true,
  surface: true,
  outcome: true,
  translation_key_version: true,
  request_digest: true,
  created_at: true,
} as const;

/**
 * Locale admission (FR-003): an admitted locale is control-plane evidence only
 * (it enables no language); refusals are audited and name the failing keys or
 * checks. Idempotent by intent_id, audited in the same transaction.
 */
@Injectable()
export class ProfileLocaleAdmissionService {
  constructor(private readonly prisma: PrismaService) {}

  admitLocale(
    actorId: string,
    locale: string,
    dto: CohortProfilesLocaleAdmissionDto,
  ) {
    return requireAppliedSchema(
      COHORT_PROFILES_FEATURE,
      COHORT_PROFILES_MIGRATION,
      async () => {
        const digest = requestDigest('profile.locale.admit', {
          ...dto,
          locale,
        });
        const replay = replayOrConflict(
          await this.prisma.locale_admissions.findUnique({
            where: { intent_id: dto.intent_id },
            select: LOCALE_SELECT,
          }),
          digest,
        );
        if (replay) return replay;
        const verdict = decideLocaleAdmission(dto);
        if (!verdict.admitted) {
          await writeControlAudit(this.prisma, {
            action: 'profile.locale.refused',
            resource_type: 'locale_admission',
            resource_id: null,
            outcome_code:
              verdict.reason === 'UNTRANSLATED'
                ? ErrorCode.PROFILE_LOCALE_UNTRANSLATED_CRITICAL_TEXT
                : ErrorCode.PROFILE_LOCALE_A11Y_EVIDENCE_MISSING,
            actor_id: actorId,
            details: { locale },
          });
          if (verdict.reason === 'UNTRANSLATED') {
            throw new DomainException(
              ErrorCode.PROFILE_LOCALE_UNTRANSLATED_CRITICAL_TEXT,
              'Critical text is untranslated; the locale cannot be admitted.',
              { keys: verdict.keys },
            );
          }
          throw new DomainException(
            ErrorCode.PROFILE_LOCALE_A11Y_EVIDENCE_MISSING,
            'Journey, accessibility or review evidence is incomplete.',
            { missing: verdict.missing },
          );
        }
        try {
          return await this.prisma.$transaction(async (tx) => {
            const row = await tx.locale_admissions.create({
              data: {
                locale,
                script: dto.script,
                direction: dto.direction,
                surface: dto.surface,
                journey_coverage: dto.journeys.map((j) => ({
                  journey: j.journey,
                  evidence_ref: j.evidence_ref ?? null,
                })) as Prisma.InputJsonArray,
                translation_key_version: dto.translation_key_version,
                review_kind: dto.review_kind!,
                review_ref: dto.review_ref!,
                a11y_ref: dto.a11y_ref!,
                wcag_level: dto.wcag_level ?? null,
                outcome: 'ADMITTED',
                intent_id: dto.intent_id,
                request_digest: digest,
                recorded_by: actorId,
              },
              select: LOCALE_SELECT,
            });
            await writeControlAudit(tx, {
              action: 'profile.locale.admitted',
              resource_type: 'locale_admission',
              resource_id: row.id,
              outcome_code: 'ADMITTED',
              actor_id: actorId,
              details: { locale },
            });
            return row;
          });
        } catch (error) {
          if (!isUniqueViolation(error)) throw error;
          const replayed = replayOrConflict(
            await this.prisma.locale_admissions.findUnique({
              where: { intent_id: dto.intent_id },
              select: LOCALE_SELECT,
            }),
            digest,
          );
          if (replayed) return replayed;
          throw error;
        }
      },
    );
  }
}
