#!/usr/bin/env node
/**
 * Cross-check audited DTO validation bounds against their Prisma destinations.
 *
 * INV-CONTRACT-007: a value accepted by @Max, @MaxLength, or a numeric
 * @Matches must fit the column it ultimately writes. The three defects that
 * prompted this gate were not validator defects in isolation; they were
 * mismatches across a DTO -> service -> column path. This file therefore keeps
 * an explicit BINDINGS ratchet for paths whose write target has been traced,
 * and resolves both ends on every run. A renamed class/field/model/column or a
 * removed decorator is a failure, never an silently skipped check.
 *
 * Honest boundary: this is not a TypeScript data-flow engine. It cannot infer
 * arbitrary spreads, aliases, JSON writes, custom decorators, transforms, or
 * conditional destinations. Unregistered DTO write paths are not covered;
 * BINDINGS must grow as those paths are audited. It checks Prisma's declared
 * Int/BigInt/@db.Decimal/@db.VarChar capacities; the baseline migration plus
 * applied-ddl remain the production-type authority and were manually checked
 * for every binding added here. INV-VERIFY-013 requires that a newly resolved
 * sibling be added here instead of fixing one DTO in isolation.
 *
 * INV-VERIFY-002/011: the live scan floors DTO files, bounded decorator blocks,
 * Prisma models, and resolved bindings. Formatting around class declarations,
 * decorator arguments, numeric separators, and property !/? markers is
 * intentionally optional. A missing tree or parser regression cannot read as
 * "no mismatches".
 *
 * Usage:
 *   node scripts/check-dto-column-bounds.mjs
 *   node scripts/check-dto-column-bounds.mjs --selftest
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DTO_ROOT = 'backend/src';
const SCHEMA_PATH = 'backend/prisma/schema.prisma';
const MIN_DTO_FILES = 350;
const MIN_BOUND_DECORATORS = 1400;
const MIN_PRISMA_MODELS = 280;
// INV-VERIFY-001/013 ratchet: R121 resolved the previously invisible aliases,
// conditional destinations, controller-local DTO and int4/BigInt writers.
// The live floor moved from 89 to 86 only when the three client-authored
// broadcast-counter fields and their write route were removed together; stale
// bindings to deleted contracts are failures, not useful coverage.
// R124: 86 -> 85 retires CreateApiKeyDto.rate_limit only. INV-CONTRACT-027
// removed tenant key issuance (no supported authentication path); the current
// SecurityApiKeysController exposes GET inventory and DELETE revocation only,
// and SecurityApiKeysService has no key-creation write. Its runtime route
// inventory is pinned by security-onprem.controller.spec.ts. Do not restore
// an unsupported API to satisfy this checker (INV-CONTRACT-007).
// R124 (2026-11-23): 85 -> 94. Six bindings named status/decision fields that
// feature 60 FR-003 deleted (b156ae8329); fifteen traced conduct-intake and
// admissions writers were added, so the floor rises to the new live count.
const MIN_BINDINGS = 94;

const tracedBinding = (
  dto,
  className,
  field,
  decorator,
  model,
  column,
) => ({ dto, className, field, decorator, model, column });

// Each entry is a reviewed write path, not a same-named-field guess.
const BINDINGS = [
  {
    dto: 'backend/src/grades/dto/create-rubric.dto.ts',
    className: 'CreateRubricLevelDto',
    field: 'points',
    decorator: 'Max',
    model: 'rubric_levels',
    column: 'points',
  },
  {
    dto: 'backend/src/grades/dto/create-rubric.dto.ts',
    className: 'CreateRubricCriterionDto',
    field: 'points',
    decorator: 'Max',
    model: 'rubric_criteria',
    column: 'max_points',
  },
  {
    dto: 'backend/src/grades/dto/create-rubric.dto.ts',
    className: 'CreateRubricDto',
    field: 'max_points',
    decorator: 'Max',
    model: 'grading_rubrics',
    column: 'max_points',
  },
  {
    dto: 'backend/src/grades/dto/update-rubric.dto.ts',
    className: 'UpdateRubricDto',
    field: 'max_points',
    decorator: 'Max',
    model: 'grading_rubrics',
    column: 'max_points',
  },
  {
    dto: 'backend/src/grades/dto/grade-scale-band.dto.ts',
    className: 'GradeScaleBandDto',
    field: 'grade',
    decorator: 'MaxLength',
    model: 'grades',
    column: 'letter_grade',
  },
  {
    dto: 'backend/src/grades/dto/save-scale-settings.dto.ts',
    className: 'GradeScaleItemDto',
    field: 'grade',
    decorator: 'MaxLength',
    model: 'grades',
    column: 'letter_grade',
  },
  {
    dto: 'backend/src/grades/dto/create-grade.dto.ts',
    className: 'CreateGradeDto',
    field: 'marks_obtained',
    decorator: 'Max',
    model: 'grades',
    column: 'marks_obtained',
  },
  {
    dto: 'backend/src/grades/dto/create-grade.dto.ts',
    className: 'CreateGradeDto',
    field: 'max_marks',
    decorator: 'Max',
    model: 'grades',
    column: 'max_marks',
  },
  {
    dto: 'backend/src/grades/dto/create-grade.dto.ts',
    className: 'CreateGradeDto',
    field: 'letter_grade',
    decorator: 'MaxLength',
    model: 'grades',
    column: 'letter_grade',
  },
  {
    dto: 'backend/src/grades/dto/create-grade.dto.ts',
    className: 'CreateGradeDto',
    field: 'points',
    decorator: 'Max',
    model: 'grades',
    column: 'points',
  },
  {
    dto: 'backend/src/sync/dto/sync-push-grade.dto.ts',
    className: 'SyncPushGradeDto',
    field: 'marks_obtained',
    decorator: 'Max',
    model: 'grades',
    column: 'marks_obtained',
  },
  {
    dto: 'backend/src/sync/dto/sync-push-grade.dto.ts',
    className: 'SyncPushGradeDto',
    field: 'max_marks',
    decorator: 'Max',
    model: 'grades',
    column: 'max_marks',
  },
  {
    dto: 'backend/src/sync/dto/sync-push-grade.dto.ts',
    className: 'SyncPushGradeDto',
    field: 'letter_grade',
    decorator: 'MaxLength',
    model: 'grades',
    column: 'letter_grade',
  },
  {
    dto: 'backend/src/sync/dto/sync-push-grade.dto.ts',
    className: 'SyncPushGradeDto',
    field: 'points',
    decorator: 'Max',
    model: 'grades',
    column: 'points',
  },
  {
    dto: 'backend/src/billing/dto/currency-rate.dto.ts',
    className: 'UpsertCurrencyRateDto',
    field: 'rate',
    decorator: 'Matches',
    model: 'currency_rates',
    column: 'rate',
  },
  {
    dto: 'backend/src/institution/dto/create-primary-homework.dto.ts',
    className: 'CreatePrimaryHomeworkDto',
    field: 'max_points',
    decorator: 'Max',
    model: 'lms_assignments',
    column: 'max_score',
  },
  {
    dto: 'backend/src/lms/dto/create-lms-assignment.dto.ts',
    className: 'CreateLmsAssignmentDto',
    field: 'max_score',
    decorator: 'Max',
    model: 'lms_assignments',
    column: 'max_score',
  },

  // R121-26 — both controllers ultimately create invoice_items rows.
  tracedBinding(
    'backend/src/finance/dto/create-invoice.dto.ts',
    'InvoiceItemDto',
    'description',
    'MaxLength',
    'invoice_items',
    'description',
  ),
  tracedBinding(
    'backend/src/financial/financial-invoice.dto.ts',
    'CreateInvoiceDto',
    'description',
    'MaxLength',
    'invoice_items',
    'description',
  ),

  // R121-27 — completed int4 sweep, including aliases and conditional maps.
  tracedBinding('backend/src/academic/dto/academic.dto.ts', 'CreateTermDto', 'number', 'Max', 'terms', 'number'),
  tracedBinding('backend/src/academic/dto/academic.dto.ts', 'UpdateTermDto', 'number', 'Max', 'terms', 'number'),
  tracedBinding('backend/src/boarding/dto/boarding.dto.ts', 'CreateDormitoryDto', 'current_occupancy', 'Max', 'dormitories', 'current_occupancy'),
  tracedBinding('backend/src/boarding/dto/boarding.dto.ts', 'CreateDormitoryDto', 'floor_count', 'Max', 'dormitories', 'floor_count'),
  tracedBinding('backend/src/boarding/dto/boarding.dto.ts', 'UpdateDormitoryDto', 'current_occupancy', 'Max', 'dormitories', 'current_occupancy'),
  tracedBinding('backend/src/boarding/dto/boarding.dto.ts', 'UpdateDormitoryDto', 'floor_count', 'Max', 'dormitories', 'floor_count'),
  tracedBinding('backend/src/boarding/dto/boarding.dto.ts', 'CreateRoomDto', 'current_occupancy', 'Max', 'dormitory_rooms', 'current_occupancy'),
  tracedBinding('backend/src/boarding/dto/boarding.dto.ts', 'UpdateRoomDto', 'current_occupancy', 'Max', 'dormitory_rooms', 'current_occupancy'),
  tracedBinding('backend/src/boarding/dto/boarding.dto.ts', 'CreateMessBillDto', 'meals_consumed', 'Max', 'mess_bills', 'meals_consumed'),
  tracedBinding('backend/src/boarding/dto/boarding.dto.ts', 'UpdateMessBillDto', 'meals_consumed', 'Max', 'mess_bills', 'meals_consumed'),
  tracedBinding('backend/src/classes/dto/update-class.dto.ts', 'UpdateClassDto', 'capacity', 'Max', 'classes', 'capacity'),
  tracedBinding('backend/src/classes/dto/update-class.dto.ts', 'CreateGradeLevelDto', 'level', 'Max', 'grade_levels', 'level'),
  tracedBinding('backend/src/classes/dto/update-class.dto.ts', 'UpdateGradeLevelDto', 'level', 'Max', 'grade_levels', 'level'),
  tracedBinding('backend/src/finance/dto/fee-reminder-rule.dto.ts', 'CreateFeeReminderRuleDto', 'days_offset', 'Max', 'fee_reminder_rules', 'days_before_due'),
  tracedBinding('backend/src/finance/dto/fee-reminder-rule.dto.ts', 'CreateFeeReminderRuleDto', 'days_offset', 'Max', 'fee_reminder_rules', 'days_after_due'),
  tracedBinding('backend/src/finance/dto/fee-reminder-rule.dto.ts', 'UpdateFeeReminderRuleDto', 'days_offset', 'Max', 'fee_reminder_rules', 'days_before_due'),
  tracedBinding('backend/src/finance/dto/fee-reminder-rule.dto.ts', 'UpdateFeeReminderRuleDto', 'days_offset', 'Max', 'fee_reminder_rules', 'days_after_due'),
  tracedBinding('backend/src/grades/dto/create-rubric.dto.ts', 'CreateRubricLevelDto', 'sort_order', 'Max', 'rubric_levels', 'order_index'),
  tracedBinding('backend/src/grades/dto/create-rubric.dto.ts', 'CreateRubricCriterionDto', 'sort_order', 'Max', 'rubric_criteria', 'order_index'),
  tracedBinding('backend/src/institution/dto/institution.dto.ts', 'CreateCareerActivityDto', 'max_participants', 'Max', 'career_exploration_activities', 'max_participants'),
  tracedBinding('backend/src/lms/dto/create-course-material.dto.ts', 'CreateCourseMaterialDto', 'duration_seconds', 'Max', 'course_materials', 'duration_seconds'),
  tracedBinding('backend/src/lms/dto/create-course-material.dto.ts', 'CreateCourseMaterialDto', 'display_order', 'Max', 'course_materials', 'display_order'),
  tracedBinding('backend/src/lms/dto/material-progress.dto.ts', 'TrackMaterialProgressDto', 'time_spent_seconds', 'Max', 'material_progress', 'time_spent_seconds'),
  tracedBinding('backend/src/misc/dto/misc-misc.dto.ts', 'CourseUnitImportRowDto', 'credits', 'Max', 'course_units', 'credits'),
  tracedBinding('backend/src/misc/dto/misc-misc.dto.ts', 'CourseUnitImportRowDto', 'order_number', 'Max', 'course_units', 'order_number'),
  tracedBinding('backend/src/timetable/dto/timetable.dto.ts', 'CreateTimetableEntryDto', 'period_number', 'Max', 'timetable_entries', 'period_number'),
  tracedBinding('backend/src/transport/dto/transport.dto.ts', 'UpdateVehicleDto', 'capacity', 'Max', 'transport_vehicles', 'capacity'),
  tracedBinding('backend/src/transport/dto/transport.dto.ts', 'CreateRouteDto', 'capacity', 'Max', 'transport_routes', 'capacity'),
  tracedBinding('backend/src/transport/dto/transport.dto.ts', 'UpdateRouteDto', 'capacity', 'Max', 'transport_routes', 'capacity'),
  tracedBinding('backend/src/transport/dto/transport.dto.ts', 'UpdateRouteStopDto', 'stop_order', 'Max', 'route_stops', 'stop_order'),
  tracedBinding('backend/src/transport/dto/transport.dto.ts', 'StopOrderItemDto', 'order', 'Max', 'route_stops', 'stop_order'),
  tracedBinding('backend/src/tvet/dto/tvet.dto.ts', 'CreateCompetencyUnitDto', 'theory_hours', 'Max', 'competency_units', 'theory_hours'),
  tracedBinding('backend/src/tvet/dto/tvet.dto.ts', 'CreateCompetencyUnitDto', 'practical_hours', 'Max', 'competency_units', 'practical_hours'),
  tracedBinding('backend/src/tvet/dto/tvet.dto.ts', 'CreateCompetencyUnitDto', 'total_hours', 'Max', 'competency_units', 'total_hours'),
  tracedBinding('backend/src/tvet/dto/tvet.dto.ts', 'UpdateCompetencyUnitDto', 'theory_hours', 'Max', 'competency_units', 'theory_hours'),
  tracedBinding('backend/src/tvet/dto/tvet.dto.ts', 'UpdateCompetencyUnitDto', 'practical_hours', 'Max', 'competency_units', 'practical_hours'),
  tracedBinding('backend/src/tvet/dto/tvet.dto.ts', 'UpdateCompetencyUnitDto', 'total_hours', 'Max', 'competency_units', 'total_hours'),
  tracedBinding('backend/src/tvet/dto/tvet.dto.ts', 'CreateCompetencyAssessmentDto', 'attempt_number', 'Max', 'competency_assessments', 'attempt_number'),
  tracedBinding('backend/src/tvet/dto/tvet.dto.ts', 'CreateLogbookEntryDto', 'week_number', 'Max', 'attachment_logbooks', 'week_number'),
  tracedBinding('backend/src/tvet/dto/tvet.dto.ts', 'UpdateLogbookEntryDto', 'week_number', 'Max', 'attachment_logbooks', 'week_number'),

  // Finite BIGINT destinations still need JS-safe DTO bounds.
  tracedBinding('backend/src/academic/dto/course-material.dto.ts', 'AcademicCreateCourseMaterialDto', 'file_size', 'Max', 'course_materials', 'file_size_bytes'),
  tracedBinding('backend/src/lms/dto/create-course-material.dto.ts', 'CreateCourseMaterialDto', 'file_size_bytes', 'Max', 'course_materials', 'file_size_bytes'),

  // R124 (2026-11-23): feature 60 allegation intake and feature-22 admissions
  // writers, each traced from its service create() to an exact-fit VarChar column.
  tracedBinding('backend/src/admissions/dto/appeal.dto.ts', 'FileAppealDto', 'reason', 'MaxLength', 'admission_appeals', 'filed_reason'),
  tracedBinding('backend/src/admissions/dto/appeal.dto.ts', 'FileAppealDto', 'intent_id', 'MaxLength', 'admission_appeals', 'intent_id'),
  tracedBinding('backend/src/admissions/dto/reserve-capacity.dto.ts', 'ReserveCapacityDto', 'intent_id', 'MaxLength', 'admission_capacity_reservations', 'intent_id'),
  tracedBinding('backend/src/admissions/dto/correct-application.dto.ts', 'CorrectApplicationDto', 'reason', 'MaxLength', 'admission_corrections', 'reason'),
  tracedBinding('backend/src/admissions/dto/correct-application.dto.ts', 'CorrectApplicationDto', 'intent_id', 'MaxLength', 'admission_corrections', 'intent_id'),
  tracedBinding('backend/src/admissions/dto/request-evidence.dto.ts', 'RequestEvidenceDto', 'purpose', 'MaxLength', 'admission_evidence_requests', 'purpose'),
  tracedBinding('backend/src/admissions/dto/request-evidence.dto.ts', 'RequestEvidenceDto', 'intent_id', 'MaxLength', 'admission_evidence_requests', 'intent_id'),
  tracedBinding('backend/src/admissions/dto/admissions-lead-staff.dto.ts', 'AdmissionsLeadConvertDto', 'intent_id', 'MaxLength', 'admission_lead_conversions', 'intent_id'),
  tracedBinding('backend/src/admissions/dto/admissions-lead-staff.dto.ts', 'AdmissionsLeadFollowUpDto', 'purpose', 'MaxLength', 'admission_lead_followups', 'purpose'),
  tracedBinding('backend/src/admissions/dto/admissions-lead-staff.dto.ts', 'AdmissionsLeadFollowUpDto', 'intent_id', 'MaxLength', 'admission_lead_followups', 'intent_id'),
  tracedBinding('backend/src/admissions/dto/admissions-lead-submit.dto.ts', 'AdmissionsLeadSubmitDto', 'purpose', 'MaxLength', 'admission_leads', 'purpose'),
  tracedBinding('backend/src/admissions/dto/issue-offer.dto.ts', 'IssueOfferDto', 'intent_id', 'MaxLength', 'admission_offers', 'intent_id'),
  tracedBinding('backend/src/admissions/dto/record-review.dto.ts', 'RecordReviewDto', 'intent_id', 'MaxLength', 'admission_reviews', 'intent_id'),
  tracedBinding('backend/src/disciplinary/dto/conduct-allegation.dto.ts', 'CreateConductAllegationDto', 'incident_type', 'MaxLength', 'behavior_incidents', 'incident_type'),
  tracedBinding('backend/src/disciplinary/dto/conduct-allegation.dto.ts', 'CreateConductAllegationDto', 'severity', 'MaxLength', 'behavior_incidents', 'severity'),
  // R121-28 — every disciplinary writer, not one representative per column.
  // Feature 60 FR-003 (b156ae8329) removed status/decision from the incident,
  // hearing and sanction create/update DTOs (pinned by FR-003.no-mutable-status.spec.ts);
  // case meaning moves only through the versioned decision operations, so those
  // six bindings named deleted contracts. RecordHearingOutcomeDto.decision remains.
  tracedBinding('backend/src/disciplinary/dto/disciplinary.dto.ts', 'DisciplinaryCreateIncidentDto', 'incident_type', 'MaxLength', 'behavior_incidents', 'incident_type'),
  tracedBinding('backend/src/disciplinary/dto/disciplinary.dto.ts', 'DisciplinaryCreateIncidentDto', 'severity', 'MaxLength', 'behavior_incidents', 'severity'),
  tracedBinding('backend/src/disciplinary/dto/disciplinary.dto.ts', 'UpdateIncidentDto', 'incident_type', 'MaxLength', 'behavior_incidents', 'incident_type'),
  tracedBinding('backend/src/disciplinary/dto/disciplinary.dto.ts', 'UpdateIncidentDto', 'severity', 'MaxLength', 'behavior_incidents', 'severity'),
  tracedBinding('backend/src/disciplinary/dto/disciplinary.dto.ts', 'CreateActionDto', 'action_type', 'MaxLength', 'discipline_actions', 'action_type'),
  tracedBinding('backend/src/disciplinary/dto/disciplinary.dto.ts', 'UpdateActionDto', 'action_type', 'MaxLength', 'discipline_actions', 'action_type'),
  tracedBinding('backend/src/disciplinary/dto/disciplinary.dto.ts', 'RecordHearingOutcomeDto', 'decision', 'MaxLength', 'disciplinary_hearings', 'decision'),
  tracedBinding('backend/src/disciplinary/dto/disciplinary.dto.ts', 'CreateSanctionDto', 'sanction_type', 'MaxLength', 'disciplinary_sanctions', 'sanction_type'),
  tracedBinding('backend/src/disciplinary/dto/disciplinary.dto.ts', 'UpdateSanctionDto', 'sanction_type', 'MaxLength', 'disciplinary_sanctions', 'sanction_type'),
  tracedBinding('backend/src/disciplinary/dto/disciplinary.dto.ts', 'CreateCounselingSessionDto', 'session_type', 'MaxLength', 'counseling_sessions', 'session_type'),
  tracedBinding('backend/src/disciplinary/dto/disciplinary.dto.ts', 'CreateCounselingSessionDto', 'status', 'MaxLength', 'counseling_sessions', 'status'),
  tracedBinding('backend/src/disciplinary/dto/disciplinary.dto.ts', 'UpdateCounselingSessionDto', 'session_type', 'MaxLength', 'counseling_sessions', 'session_type'),
  tracedBinding('backend/src/disciplinary/dto/disciplinary.dto.ts', 'UpdateCounselingSessionDto', 'status', 'MaxLength', 'counseling_sessions', 'status'),

  // R121-39 / R121-40 — the last over-wide writers of these columns.
  tracedBinding('backend/src/misc/dto/misc-staff-import.dto.ts', 'StaffImportStaffRecordDto', 'department', 'MaxLength', 'staff', 'department'),
  tracedBinding('backend/src/finance/dto/billing-contact.dto.ts', 'BillingContactDto', 'phone', 'MaxLength', 'organizations', 'phone'),

  // R124 U006 — derived section names/codes append fixed suffixes before the
  // second write. The DTO capacity therefore includes that exact overhead.
  {
    ...tracedBinding('backend/src/classes/dto/create-class.dto.ts', 'CreateClassDto', 'name', 'MaxLength', 'class_sections', 'name'),
    derivedSuffixLength: 11,
  },
  {
    ...tracedBinding('backend/src/classes/dto/create-class.dto.ts', 'CreateClassDto', 'code', 'MaxLength', 'class_sections', 'code'),
    derivedSuffixLength: 2,
  },
  tracedBinding('backend/src/messages/dto/create-message.dto.ts', 'CreateMessageDto', 'clientMessageId', 'MaxLength', 'conversation_messages', 'client_message_id'),
];

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchingBrace(source, openIndex) {
  let depth = 0;
  for (let index = openIndex; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    if (source[index] === '}') depth -= 1;
    if (depth === 0) return index;
  }
  return -1;
}

function classBody(source, className) {
  const declaration = new RegExp(
    `(?:export\\s+)?class\\s+${escapeRegExp(className)}\\b`,
  ).exec(source);
  if (!declaration) return null;
  const open = source.indexOf('{', declaration.index + declaration[0].length);
  if (open === -1) return null;
  const close = matchingBrace(source, open);
  return close === -1 ? null : source.slice(open + 1, close);
}

function matchingParen(source, openIndex) {
  let depth = 0;
  for (let index = openIndex; index < source.length; index += 1) {
    if (source[index] === '(') depth += 1;
    if (source[index] === ')') depth -= 1;
    if (depth === 0) return index;
  }
  return -1;
}

function decoratorCalls(source) {
  const calls = [];
  // Bounds named in explanatory comments are evidence, not decorators. The
  // max_points regression comment contains the OLD `@Max(1000000)` spelling;
  // parsing comments made the gate accuse the fixed field and proved the
  // parser was not resolving the syntax it claimed to guard (INV-VERIFY-011).
  const code = source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  const start = /@(MaxLength|Max|Matches)\s*\(/g;
  for (let match = start.exec(code); match; match = start.exec(code)) {
    const open = code.indexOf('(', match.index);
    const close = matchingParen(code, open);
    if (close === -1) continue;
    calls.push({ name: match[1], text: code.slice(match.index, close + 1) });
    start.lastIndex = close + 1;
  }
  return calls;
}

function propertiesForClass(source, className) {
  const body = classBody(source, className);
  if (body === null) return null;
  const declarations = [];
  const field = /^[ \t]*(\w+)[!?]?[ \t]*:[^;\n]+;/gm;
  for (let match = field.exec(body); match; match = field.exec(body)) {
    declarations.push({ name: match[1], start: match.index, end: field.lastIndex });
  }
  const out = new Map();
  for (let index = 0; index < declarations.length; index += 1) {
    const declaration = declarations[index];
    const previousEnd = index === 0 ? 0 : declarations[index - 1].end;
    const prefix = body.slice(previousEnd, declaration.start);
    out.set(declaration.name, decoratorCalls(prefix));
  }
  return out;
}

export function parsePrismaSchema(source) {
  const models = new Map();
  const declaration = /\bmodel\s+(\w+)\s*\{/g;
  for (let match = declaration.exec(source); match; match = declaration.exec(source)) {
    const open = source.indexOf('{', match.index);
    const close = matchingBrace(source, open);
    if (close === -1) continue;
    const body = source.slice(open + 1, close);
    const fields = new Map();
    // INV-VERIFY-001/011: horizontal whitespace only. `\s*` consumed the next
    // schema line, so the parser silently registered alternating fields and
    // could not see exactly the optional int4/BigInt/VarChar columns audited in
    // R121. A parser for a line-oriented contract must never cross the newline.
    const field =
      /^[ \t]*(\w+)\s+(String|Decimal|Int|BigInt)(?:\?|\[\])?[ \t]*([^\n]*)$/gm;
    for (let fieldMatch = field.exec(body); fieldMatch; fieldMatch = field.exec(body)) {
      const [, name, prismaType, tail] = fieldMatch;
      const decimal = tail.match(/@db\.Decimal\s*\(\s*(\d+)\s*,\s*(\d+)\s*\)/);
      const varchar = tail.match(/@db\.VarChar\s*\(\s*(\d+)\s*\)/);
      fields.set(name, {
        prismaType,
        precision: decimal ? Number(decimal[1]) : null,
        scale: decimal ? Number(decimal[2]) : null,
        length: varchar ? Number(varchar[1]) : null,
      });
    }
    models.set(match[1], fields);
    declaration.lastIndex = close + 1;
  }
  return models;
}

function numericArgument(call, decorator) {
  const match = call.text.match(
    new RegExp(`@${decorator}\\s*\\(\\s*([0-9][0-9_]*(?:\\.[0-9_]+)?)`),
  );
  return match?.[1]?.replaceAll('_', '') ?? null;
}

function compareDecimalLiteralToColumn(literal, precision, scale) {
  const match = literal.match(/^(\d+)(?:\.(\d+))?$/);
  if (!match) return null;
  const integer = match[1].replace(/^0+(?=\d)/, '');
  const fraction = match[2] ?? '';
  const commonScale = Math.max(scale, fraction.length);
  const value = BigInt(`${integer}${fraction.padEnd(commonScale, '0')}`);
  const columnMaxDigits = '9'.repeat(precision);
  const columnMax = BigInt(columnMaxDigits) * 10n ** BigInt(commonScale - scale);
  return value <= columnMax;
}

function decimalRegexCapacity(call) {
  const literal = call.text.match(/@Matches\s*\(\s*\/(\^[\s\S]*?\$)\/[a-z]*/)?.[1];
  if (!literal) return null;
  const decimalAt = literal.indexOf('\\.');
  const integerPart = decimalAt === -1 ? literal : literal.slice(0, decimalAt);
  const fractionPart = decimalAt === -1 ? '' : literal.slice(decimalAt + 2);
  if (/\\d[+*]|\[0-9\][+*]/.test(integerPart)) {
    return { integerDigits: Infinity, fractionDigits: null };
  }
  const integer = integerPart.match(/(?:\\d|\[0-9\])\{(\d+)(?:,(\d+))?\}/);
  if (!integer) return null;
  let fractionDigits = 0;
  if (fractionPart) {
    if (/\\d[+*]|\[0-9\][+*]/.test(fractionPart)) {
      fractionDigits = Infinity;
    } else {
      const fraction = fractionPart.match(
        /(?:\\d|\[0-9\])\{(\d+)(?:,(\d+))?\}/,
      );
      if (!fraction) return null;
      fractionDigits = Number(fraction[2] ?? fraction[1]);
    }
  }
  return {
    integerDigits: Number(integer[2] ?? integer[1]),
    fractionDigits,
  };
}

function columnCapacity(column) {
  if (column.prismaType === 'Decimal' && column.precision !== null) {
    return { kind: 'decimal', precision: column.precision, scale: column.scale };
  }
  if (column.prismaType === 'String' && column.length !== null) {
    return { kind: 'string', length: column.length };
  }
  if (column.prismaType === 'Int') {
    return { kind: 'integer', max: '2147483647' };
  }
  if (column.prismaType === 'BigInt') {
    return { kind: 'integer', max: '9223372036854775807' };
  }
  return null;
}

export function auditBindings({ dtoSources, schemaSource, bindings }) {
  const models = parsePrismaSchema(schemaSource);
  const errors = [];
  const seenBindings = new Set();
  for (const binding of bindings) {
    const label = `${binding.dto}:${binding.className}.${binding.field} -> ${binding.model}.${binding.column}`;
    // INV-VERIFY-002/013: raw array length is not a coverage floor when one
    // audited path can be replaced by a duplicate. Pin the full relationship,
    // so "17 bindings" still means 17 distinct DTO-to-column checks.
    const identity = [
      binding.dto,
      binding.className,
      binding.field,
      binding.decorator,
      binding.model,
      binding.column,
      binding.derivedSuffixLength ?? 0,
    ].join('\0');
    if (seenBindings.has(identity)) {
      errors.push(`${label}: duplicate binding does not increase coverage`);
      continue;
    }
    seenBindings.add(identity);
    const dto = dtoSources.get(binding.dto);
    if (dto === undefined) {
      errors.push(`${label}: DTO file did not resolve`);
      continue;
    }
    const properties = propertiesForClass(dto, binding.className);
    if (properties === null) {
      errors.push(`${label}: DTO class did not resolve`);
      continue;
    }
    const decorators = properties.get(binding.field);
    if (!decorators) {
      errors.push(`${label}: DTO field did not resolve`);
      continue;
    }
    const call = decorators.find((item) => item.name === binding.decorator);
    if (!call) {
      errors.push(`${label}: @${binding.decorator} did not resolve on the field`);
      continue;
    }
    const model = models.get(binding.model);
    const column = model?.get(binding.column);
    if (!model || !column) {
      errors.push(`${label}: Prisma model/column did not resolve`);
      continue;
    }
    const capacity = columnCapacity(column);
    if (!capacity) {
      errors.push(`${label}: Prisma column has no supported finite capacity`);
      continue;
    }

    if (binding.decorator === 'MaxLength') {
      const bound = numericArgument(call, 'MaxLength');
      if (!bound || capacity.kind !== 'string') {
        errors.push(`${label}: @MaxLength/string capacity could not be compared`);
      } else if (
        BigInt(bound) + BigInt(binding.derivedSuffixLength ?? 0) >
        BigInt(capacity.length)
      ) {
        const suffix = binding.derivedSuffixLength
          ? ` plus ${binding.derivedSuffixLength} derived suffix characters`
          : '';
        errors.push(
          `${label}: @MaxLength(${bound})${suffix} exceeds VarChar(${capacity.length})`,
        );
      }
      continue;
    }

    if (binding.decorator === 'Max') {
      const bound = numericArgument(call, 'Max');
      if (!bound) {
        errors.push(`${label}: @Max numeric argument could not be parsed`);
      } else if (capacity.kind === 'decimal') {
        const fits = compareDecimalLiteralToColumn(
          bound,
          capacity.precision,
          capacity.scale,
        );
        if (fits !== true) {
          errors.push(
            `${label}: @Max(${bound}) exceeds Decimal(${capacity.precision},${capacity.scale})`,
          );
        }
      } else if (capacity.kind === 'integer') {
        if (!/^\d+$/.test(bound) || BigInt(bound) > BigInt(capacity.max)) {
          errors.push(`${label}: @Max(${bound}) exceeds ${column.prismaType}`);
        }
      } else {
        errors.push(`${label}: @Max cannot be compared with ${column.prismaType}`);
      }
      continue;
    }

    if (binding.decorator === 'Matches') {
      const regex = decimalRegexCapacity(call);
      if (!regex || capacity.kind !== 'decimal') {
        errors.push(`${label}: numeric @Matches/Decimal capacity could not be compared`);
      } else if (
        regex.integerDigits > capacity.precision - capacity.scale ||
        regex.fractionDigits > capacity.scale
      ) {
        errors.push(
          `${label}: @Matches admits ${regex.integerDigits} integer / ` +
            `${regex.fractionDigits} fractional digits into ` +
            `Decimal(${capacity.precision},${capacity.scale})`,
        );
      }
    }
  }
  return { errors, modelCount: models.size };
}

function walkDtoFiles(root, out = []) {
  let entries;
  try {
    entries = readdirSync(root, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) walkDtoFiles(path, out);
    else if (entry.isFile() && path.endsWith('.dto.ts')) out.push(path);
  }
  return out;
}

function runLive() {
  const dtoFiles = walkDtoFiles(DTO_ROOT);
  if (dtoFiles.length < MIN_DTO_FILES) {
    console.error(
      `FAIL: scanned only ${dtoFiles.length} DTO files under ${DTO_ROOT} ` +
        `(floor ${MIN_DTO_FILES}) — a missing tree is not compliance.`,
    );
    return 1;
  }
  const dtoSources = new Map(
    dtoFiles.map((path) => [path, readFileSync(path, 'utf8')]),
  );
  const boundedDecorators = [...dtoSources.values()].reduce(
    (count, source) => count + (source.match(/@(Max|MaxLength|Matches)\s*\(/g)?.length ?? 0),
    0,
  );
  if (boundedDecorators < MIN_BOUND_DECORATORS) {
    console.error(
      `FAIL: parsed only ${boundedDecorators} bounded decorator blocks ` +
        `(floor ${MIN_BOUND_DECORATORS}) — the parser went blind.`,
    );
    return 1;
  }
  if (BINDINGS.length < MIN_BINDINGS) {
    console.error(
      `FAIL: only ${BINDINGS.length} DTO->column bindings remain ` +
        `(floor ${MIN_BINDINGS}) — the ratchet may not shrink.`,
    );
    return 1;
  }
  const schemaSource = readFileSync(SCHEMA_PATH, 'utf8');
  const result = auditBindings({ dtoSources, schemaSource, bindings: BINDINGS });
  if (result.modelCount < MIN_PRISMA_MODELS) {
    console.error(
      `FAIL: parsed only ${result.modelCount} Prisma models from ${SCHEMA_PATH} ` +
        `(floor ${MIN_PRISMA_MODELS}) — an empty schema is not compliance.`,
    );
    return 1;
  }
  if (result.errors.length > 0) {
    console.error('FAIL: INV-CONTRACT-007 DTO bounds exceed or do not resolve to their columns:');
    for (const error of result.errors) console.error(`  ${error}`);
    return 1;
  }
  console.log(
    `PASS: ${BINDINGS.length} DTO->column bounds across ${dtoFiles.length} DTO files, ` +
      `${boundedDecorators} bounded decorators, and ${result.modelCount} Prisma models`,
  );
  return 0;
}

function runSelftest() {
  const schema = `
    model Ledger
    {
      amount Decimal @db.Decimal(6, 2)
      code String? @db.VarChar(5)
      count Int
    }
    model Rates { rate Decimal @db.Decimal(10,6) }
  `;
  const goodDto = `
    class Input {
      @Max(9_999.99)
      amount!: number;
      @MaxLength(5)
      code?: string;
      @Max(2_147_483_647)
      count!: number;
      @Matches(/^\\d{1,4}(\\.\\d{1,6})?$/)
      rate!: string;
    }
  `;
  const bindings = [
    { dto: 'input.dto.ts', className: 'Input', field: 'amount', decorator: 'Max', model: 'Ledger', column: 'amount' },
    { dto: 'input.dto.ts', className: 'Input', field: 'code', decorator: 'MaxLength', model: 'Ledger', column: 'code' },
    { dto: 'input.dto.ts', className: 'Input', field: 'count', decorator: 'Max', model: 'Ledger', column: 'count' },
    { dto: 'input.dto.ts', className: 'Input', field: 'rate', decorator: 'Matches', model: 'Rates', column: 'rate' },
  ];
  const cases = [
    ['all finite bounds fit despite whitespace, separators and !/? markers', goodDto, bindings, 0],
    ['Decimal integer overflow is rejected', goodDto.replace('9_999.99', '10_000'), bindings, 1],
    ['VarChar overflow is rejected', goodDto.replace('@MaxLength(5)', '@MaxLength(6)'), bindings, 1],
    ['int4 overflow is rejected', goodDto.replace('2_147_483_647', '2_147_483_648'), bindings, 1],
    ['unbounded regex integer part is rejected', goodDto.replace('\\d{1,4}', '\\d+'), bindings, 1],
    ['regex integer precision overflow is rejected', goodDto.replace('\\d{1,4}', '\\d{1,5}'), bindings, 1],
    ['regex scale overflow is rejected', goodDto.replace('\\d{1,6}', '\\d{1,7}'), bindings, 1],
    ['missing DTO field fails closed', goodDto, [{ ...bindings[0], field: 'missing' }], 1],
    ['missing Prisma column fails closed', goodDto, [{ ...bindings[0], column: 'missing' }], 1],
    ['missing bound decorator fails closed', goodDto.replace('@MaxLength(5)', '@IsString()'), [bindings[1]], 1],
    ['a duplicate cannot satisfy the binding floor', goodDto, [bindings[0], bindings[0]], 1],
    ['derived string suffix overflow is rejected', goodDto, [{ ...bindings[1], derivedSuffixLength: 1 }], 1],
  ];
  let failed = 0;
  for (const [name, dto, selectedBindings, expectedErrors] of cases) {
    const result = auditBindings({
      dtoSources: new Map([['input.dto.ts', dto]]),
      schemaSource: schema,
      bindings: selectedBindings,
    });
    if (result.errors.length !== expectedErrors) {
      console.error(
        `FAIL selftest: ${name} — expected ${expectedErrors} error(s), got ` +
          `${result.errors.length}: ${result.errors.join('; ')}`,
      );
      failed += 1;
    }
  }
  if (failed > 0) return 1;
  console.log(`PASS: DTO/column bound selftest — ${cases.length}/${cases.length} cases`);
  return 0;
}

const mode = process.argv[2];
if (mode === '--selftest') process.exitCode = runSelftest();
else if (mode === undefined) process.exitCode = runLive();
else {
  console.error(`FAIL: unknown argument ${mode}`);
  process.exitCode = 1;
}
