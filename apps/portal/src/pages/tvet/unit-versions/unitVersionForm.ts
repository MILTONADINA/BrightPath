/**
 * Feature 91 (FR-014/FR-016): pure form logic for authoring one immutable
 * competency-unit version. Nothing here inserts a default component, hour
 * value, unit or result vocabulary: every value comes from the editor, the
 * selected rule, or (when superseding) the exact base version.
 */

import type {
  TvetCompetencyUnitVersion,
  TvetCreateUnitVersionBody,
  TvetUnitDurationUnit,
  TvetUnitVersionErrorKind,
} from "@/hooks/useTvet/competencyUnitVersions";
import { TVET_UNIT_DURATION_UNITS } from "@/hooks/useTvet/competencyUnitVersions";

/** Same pattern the backend's parseTvetUnitKey accepts. */
export const TVET_UNIT_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

/** A rule version already seen in this school's catalogue. */
export interface TvetRuleOption {
  ruleVersionId: string;
  components: string[];
  /** Evidence forms already accepted under this rule, per component. */
  knownEvidenceForms: Record<string, string[]>;
}

export interface TvetDurationDraft {
  declared: boolean;
  /** Raw text so an untouched field stays empty, never 0. */
  amount: string;
  unit: TvetUnitDurationUnit | "";
}

export interface TvetUnitVersionFormState {
  unitKey: string;
  ruleVersionId: string;
  /** Free-entry component keys, used only when the rule is not yet known. */
  componentsText: string;
  learningOutcomesText: string;
  /** Comma-separated evidence forms per component key. */
  evidenceText: Record<string, string>;
  durations: Record<string, TvetDurationDraft>;
  provenanceSource: string;
  provenanceReference: string;
}

export function emptyTvetUnitVersionForm(): TvetUnitVersionFormState {
  return {
    unitKey: "",
    ruleVersionId: "",
    componentsText: "",
    learningOutcomesText: "",
    evidenceText: {},
    durations: {},
    provenanceSource: "",
    provenanceReference: "",
  };
}

/** Superseding starts from the exact base version, never from a template. */
export function tvetUnitVersionFormFromBase(
  base: TvetCompetencyUnitVersion,
): TvetUnitVersionFormState {
  const evidenceText: Record<string, string> = {};
  for (const ev of base.required_evidence ?? []) {
    evidenceText[ev.component_key] = ev.evidence_forms.join(", ");
  }
  const durations: Record<string, TvetDurationDraft> = {};
  for (const h of base.hours ?? []) {
    durations[h.component_key] = { declared: true, amount: String(h.required), unit: h.unit };
  }
  return {
    unitKey: base.unit_key,
    ruleVersionId: base.rule_version_id,
    componentsText: (base.components ?? []).join(", "),
    learningOutcomesText: (base.learning_outcomes ?? []).join("\n"),
    evidenceText,
    durations,
    provenanceSource: "",
    provenanceReference: "",
  };
}

export function splitList(text: string, separator: RegExp): string[] {
  return text
    .split(separator)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/** Components: exactly the known rule's set, otherwise the editor's entry. */
export function tvetFormComponents(
  form: TvetUnitVersionFormState,
  rule: TvetRuleOption | undefined,
): string[] {
  if (rule) return rule.components;
  return [...new Set(splitList(form.componentsText, /[,\n]/))];
}

/** Rule options derived from versions the backend already accepted. */
export function deriveTvetRuleOptions(rows: TvetCompetencyUnitVersion[]): TvetRuleOption[] {
  const byRule = new Map<string, TvetRuleOption>();
  for (const row of rows) {
    const existing = byRule.get(row.rule_version_id);
    const option = existing ?? {
      ruleVersionId: row.rule_version_id,
      components: [...(row.components ?? [])],
      knownEvidenceForms: {},
    };
    for (const ev of row.required_evidence ?? []) {
      const known = new Set(option.knownEvidenceForms[ev.component_key] ?? []);
      ev.evidence_forms.forEach((f) => known.add(f));
      option.knownEvidenceForms[ev.component_key] = [...known];
    }
    byRule.set(row.rule_version_id, option);
  }
  return [...byRule.values()];
}

/** Latest version per unit key (the base for the next supersession). */
export function latestTvetUnitVersions(
  rows: TvetCompetencyUnitVersion[],
): TvetCompetencyUnitVersion[] {
  const latest = new Map<string, TvetCompetencyUnitVersion>();
  for (const row of rows) {
    const current = latest.get(row.unit_key);
    if (!current || row.version_no > current.version_no) latest.set(row.unit_key, row);
  }
  return [...latest.values()].sort((a, b) => a.unit_key.localeCompare(b.unit_key));
}

/** Mirrors TvetCompetencyCreateUnitVersionDto limits so a refusal is explained. */
function tvetUnitVersionLimitError(
  components: string[],
  outcomes: string[],
  evidenceText: Record<string, string>,
  source: string,
  reference: string,
): string | null {
  if (components.length > 20) return "A unit version can hold at most 20 components.";
  if (components.some((c) => c.length > 100)) return "Each component key can be at most 100 characters.";
  if (outcomes.length > 100) return "A unit version can hold at most 100 learning outcomes.";
  if (outcomes.some((o) => o.length > 1000)) return "Each learning outcome can be at most 1000 characters.";
  for (const key of components) {
    const forms = splitList(evidenceText[key] ?? "", /,/);
    if (forms.length > 20) return `At most 20 evidence forms can be required for ${key}.`;
    if (forms.some((f) => f.length > 100)) return `Each evidence form for ${key} can be at most 100 characters.`;
  }
  if (source.length > 200 || reference.length > 200) {
    return "Provenance source and reference can be at most 200 characters each.";
  }
  return null;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type TvetBuildResult =
  | { ok: true; unitKey: string; body: TvetCreateUnitVersionBody }
  | { ok: false; message: string };

/** Builds the exact request body, refusing locally what the backend refuses. */
export function buildTvetUnitVersionBody(
  form: TvetUnitVersionFormState,
  ctx: {
    organizationId: string;
    intentId: string;
    base: TvetCompetencyUnitVersion | null;
    rule: TvetRuleOption | undefined;
  },
): TvetBuildResult {
  const unitKey = ctx.base ? ctx.base.unit_key : form.unitKey.trim();
  if (!TVET_UNIT_KEY_PATTERN.test(unitKey)) {
    return { ok: false, message: "Enter a unit key using letters, numbers, dots, dashes or underscores." };
  }
  const ruleVersionId = form.ruleVersionId.trim();
  if (!UUID_PATTERN.test(ruleVersionId)) {
    return { ok: false, message: "Choose the curriculum or accreditor rule version this unit is authored under." };
  }
  const components = tvetFormComponents(form, ctx.rule);
  if (components.length === 0) {
    return { ok: false, message: "Add the components the selected rule composes." };
  }
  const source = form.provenanceSource.trim();
  const reference = form.provenanceReference.trim();
  if (!source || !reference) {
    return { ok: false, message: "Provenance is required: add its source and reference." };
  }
  const outcomes = splitList(form.learningOutcomesText, /\n/);
  const limitError = tvetUnitVersionLimitError(components, outcomes, form.evidenceText, source, reference);
  if (limitError) return { ok: false, message: limitError };
  const required_evidence = components
    .map((key) => ({ component_key: key, evidence_forms: splitList(form.evidenceText[key] ?? "", /,/) }))
    .filter((ev) => ev.evidence_forms.length > 0);
  const hours: NonNullable<TvetCreateUnitVersionBody["hours"]> = [];
  for (const key of components) {
    const d = form.durations[key];
    if (!d?.declared) continue;
    const amount = d.amount.trim();
    const value = amount === "" ? Number.NaN : Number(amount); // justified: duration in hours, not money
    if (!Number.isFinite(value) || value < 0) {
      return { ok: false, message: `Enter the required duration for ${key}, or remove it.` };
    }
    if (!(TVET_UNIT_DURATION_UNITS as readonly string[]).includes(d.unit)) {
      return { ok: false, message: `Choose the duration unit for ${key}.` };
    }
    hours.push({
      component_key: key,
      required: value,
      unit: d.unit as TvetUnitDurationUnit,
      source_rule_version_id: ruleVersionId,
    });
  }
  const body: TvetCreateUnitVersionBody = {
    organization_id: ctx.organizationId,
    rule_version_id: ruleVersionId,
    intent_id: ctx.intentId,
    learning_outcomes: outcomes,
    components,
    required_evidence,
    provenance: { source, reference },
    base_version: ctx.base ? ctx.base.version_no : null,
  };
  if (hours.length > 0) body.hours = hours;
  return { ok: true, unitKey, body };
}

/** Plain-language copy per registered error code family. */
export function tvetUnitVersionErrorMessage(kind: TvetUnitVersionErrorKind): string {
  switch (kind) {
    case "reload":
      return "This unit changed since you opened it. Reload to see the latest version, then author your change again.";
    case "provenance":
      return "Provenance is required: add where this definition comes from (source and reference).";
    case "wrong_school":
      return "That reference belongs to another school. Choose a rule version or unit version of this school.";
    case "incompatible":
      return "The components or required evidence do not match the selected rule. Use exactly the components the rule composes and evidence forms it permits.";
    case "invalid_duration":
      return "A duration requirement is not valid for this rule. Check each component, amount and unit.";
    case "denied":
      return "You do not have permission to author competency units in this school.";
    case "intent_reused":
      return "This request was already used for different content. Submit again to send it as a new request.";
    case "unavailable":
      return "Competency unit authoring is not available right now.";
    case "not_found":
      return "The rule version was not found, or is not approved, for this school. Check the rule version id.";
    case "invalid_fields":
      return "Some fields are not accepted. Check the lengths and counts of outcomes, components, evidence forms and provenance.";
    default:
      return "The unit version could not be saved. Try again; a retry will not create a duplicate.";
  }
}
