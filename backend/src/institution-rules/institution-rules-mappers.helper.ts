import type {
  InstitutionRulesCertificationVersionResponseDto,
  InstitutionRulesCurriculumVersionResponseDto,
  InstitutionRulesRegulatorVersionResponseDto,
  InstitutionRulesVocabularyVersionResponseDto,
} from './dto/institution-rules-responses.dto';
import type {
  CompositionRule,
  CurriculumRule,
} from './institution-rules-shapes.helper';
import {
  storedCompetencies,
  storedResultTerms,
} from './institution-rules-shapes.helper';

/** Wire projections of stored version rows. No intent digest or actor id leaves. */

interface BaseRow {
  id: string;
  organization_id: string;
  version_no: number;
  supersedes_id: string | null;
  source_document_ref: string;
  created_at: Date;
}

const iso = (value: Date): string => value.toISOString();

function base(row: BaseRow, replayed: boolean) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    version_no: row.version_no,
    supersedes_id: row.supersedes_id ?? null,
    source_document_ref: row.source_document_ref,
    created_at: iso(row.created_at),
    replayed,
  };
}

/** J160-AUTHORITY-DATA: present only where the version stores one. */
/** Versions written before J160-AUTHORITY-DATA hold no document date. */
const documentDate = (value: Date | null | undefined): string | null =>
  value ? iso(value).slice(0, 10) : null;

export function toVocabularyResponse(
  row: BaseRow & {
    accreditor_id: string;
    accreditor_name: string;
    competencies: unknown;
    result_terms: unknown;
    source_document_date?: Date | null;
  },
  replayed = false,
): InstitutionRulesVocabularyVersionResponseDto {
  return {
    ...base(row, replayed),
    accreditor_id: row.accreditor_id,
    accreditor_name: row.accreditor_name,
    competencies: storedCompetencies(row.competencies),
    result_terms: storedResultTerms(row.result_terms),
    source_document_date: documentDate(row.source_document_date),
  };
}

export function toRegulatorResponse(
  row: BaseRow & {
    regulator_id: string;
    regulator_name: string;
    jurisdiction_country: string;
    effective_from: Date;
    source_document_date?: Date | null;
  },
  replayed = false,
): InstitutionRulesRegulatorVersionResponseDto {
  return {
    ...base(row, replayed),
    regulator_id: row.regulator_id,
    regulator_name: row.regulator_name,
    jurisdiction_country: row.jurisdiction_country,
    effective_from: iso(row.effective_from).slice(0, 10),
    source_document_date: documentDate(row.source_document_date),
  };
}

export function toCertificationResponse(
  row: BaseRow & {
    source_document_date?: Date | null;
    programme_id: string;
    regulator_authority_version_id: string;
    accreditor_vocabulary_version_id: string;
    composition_rule: unknown;
  },
  replayed = false,
): InstitutionRulesCertificationVersionResponseDto {
  return {
    ...base(row, replayed),
    programme_id: row.programme_id,
    regulator_authority_version_id: row.regulator_authority_version_id,
    accreditor_vocabulary_version_id: row.accreditor_vocabulary_version_id,
    composition_rule: row.composition_rule as CompositionRule,
    source_document_date: documentDate(row.source_document_date),
  };
}

export function toCurriculumResponse(
  row: BaseRow & {
    programme_id: string;
    duration: unknown;
    credit: unknown;
    grading: unknown;
    practical: unknown;
    attachment: unknown;
  },
  replayed = false,
): InstitutionRulesCurriculumVersionResponseDto {
  return {
    ...base(row, replayed),
    programme_id: row.programme_id,
    duration: row.duration as CurriculumRule['duration'],
    credit: row.credit as CurriculumRule['credit'],
    grading: row.grading as CurriculumRule['grading'],
    practical:
      row.practical as InstitutionRulesCurriculumVersionResponseDto['practical'],
    attachment:
      row.attachment as InstitutionRulesCurriculumVersionResponseDto['attachment'],
  };
}
