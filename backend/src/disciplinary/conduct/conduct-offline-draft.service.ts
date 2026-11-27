import { Injectable } from '@nestjs/common';
import {
  ConductOfflineDraftIntentDto,
  ConductOfflineDraftIssue,
  ConductOfflineDraftItemResultDto,
  ConductOfflineDraftValidateDto,
  ConductOfflineDraftValidationDto,
} from '../dto/conduct-offline-draft.dto';

/**
 * Device clocks drift; a reported instant up to this far ahead of the server
 * is accepted as skew, not as a future report.
 */
export const CONDUCT_DRAFT_CLOCK_SKEW_MS = 5 * 60 * 1000;

/**
 * FR-018 (server half) / US-60.8: validates the typed intents of offline
 * conduct report drafts and answers one result per item. It reads no record,
 * writes no record and reveals nothing about learners or cases: learner and
 * school checks happen only when the draft is actually submitted through the
 * intake route. Field-level shape (whitelist, types, sizes) is enforced by the
 * DTO before this runs; this adds the cross-field rules.
 */
@Injectable()
export class ConductOfflineDraftService {
  validate(
    dto: ConductOfflineDraftValidateDto,
    now: Date = new Date(),
  ): ConductOfflineDraftValidationDto {
    const seen = new Map<string, number>();
    for (const item of dto.items) {
      const key = item.intent_id.toLowerCase();
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
    return {
      results: dto.items.map((item) =>
        this.validateItem(item, now, seen.get(item.intent_id.toLowerCase())),
      ),
      submitted: false,
    };
  }

  private validateItem(
    item: ConductOfflineDraftIntentDto,
    now: Date,
    occurrences = 1,
  ): ConductOfflineDraftItemResultDto {
    const issues: ConductOfflineDraftIssue[] = [];
    if (item.narrative.trim() === '') issues.push('NARRATIVE_BLANK');
    const occurred = Date.parse(item.occurredAt);
    const reported = Date.parse(item.reportedAt);
    if (occurred > reported) issues.push('OCCURRED_AFTER_REPORTED');
    if (reported > now.getTime() + CONDUCT_DRAFT_CLOCK_SKEW_MS) {
      issues.push('REPORTED_IN_FUTURE');
    }
    if (occurrences > 1) issues.push('DUPLICATE_INTENT_IN_BATCH');
    return { intent_id: item.intent_id, valid: issues.length === 0, issues };
  }
}
