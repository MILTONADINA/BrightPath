/**
 * US-91.8 (BP-TERTIARY-COMPETENCY-UNIT-VERSION-AC-001): author immutable
 * competency-unit versions before programme assembly.
 *  - two accreditor fixtures (one practical-only) each keep their own
 *    components, evidence and optional hours; no universal theory+practical,
 *    hours or pass vocabulary is inserted;
 *  - stale base / concurrent supersession is a reload conflict, missing
 *    provenance and wrong-school references are refused, all discriminated by
 *    the registered code and never by HTTP status.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";

const post = vi.fn();
vi.mock("@/lib/backend-api", () => ({ backendApi: { get: vi.fn(), post: (...a: unknown[]) => post(...a) } }));

import { NewUnitVersionDialog } from "./NewUnitVersionDialog";
import {
  buildTvetUnitVersionBody,
  deriveTvetRuleOptions,
  emptyTvetUnitVersionForm,
  type TvetRuleOption,
} from "./unitVersionForm";
import {
  classifyTvetUnitVersionError,
  type TvetCompetencyUnitVersion,
} from "@/hooks/useTvet/competencyUnitVersions";

const ORG = "00000000-0000-4000-8000-00000000000a";
const RULE_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const RULE_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const practicalOnly: TvetRuleOption = { ruleVersionId: RULE_A, components: ["practical"], knownEvidenceForms: {} };
const knowledgeWorkplace: TvetRuleOption = { ruleVersionId: RULE_B, components: ["knowledge", "workplace"], knownEvidenceForms: {} };

const err = (status: number, code: string) => ({ response: { status, data: { error: { code } } } });

function wrap(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe("US-91.8 immutable competency-unit versions", () => {
  beforeEach(() => {
    post.mockReset();
  });

  it("authors under two accreditor rules (one practical-only) without inserting universal vocabulary", () => {
    const provenance = { provenanceSource: "Accreditor", provenanceReference: "Schedule 2" };
    const a = buildTvetUnitVersionBody(
      { ...emptyTvetUnitVersionForm(), unitKey: "A-1", ruleVersionId: RULE_A, ...provenance, evidenceText: { practical: "observation" } },
      { organizationId: ORG, intentId: "ia", base: null, rule: practicalOnly },
    );
    const b = buildTvetUnitVersionBody(
      {
        ...emptyTvetUnitVersionForm(), unitKey: "B-1", ruleVersionId: RULE_B, ...provenance,
        durations: { workplace: { declared: true, amount: "60", unit: "days" } },
      },
      { organizationId: ORG, intentId: "ib", base: null, rule: knowledgeWorkplace },
    );
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect(a.body.components).toEqual(["practical"]);
    expect(a.body.required_evidence).toEqual([{ component_key: "practical", evidence_forms: ["observation"] }]);
    expect(a.body.hours).toBeUndefined();
    expect(b.body.components).toEqual(["knowledge", "workplace"]);
    expect(b.body.hours).toEqual([{ component_key: "workplace", required: 60, unit: "days", source_rule_version_id: RULE_B }]);
    for (const body of [a.body, b.body]) {
      const text = JSON.stringify(body).toLowerCase();
      expect(text).not.toContain("theory");
      expect(text).not.toMatch(/\b(40|80)\b/);
      expect(text).not.toContain("pass");
      expect(text).not.toContain("competent");
    }
  });

  it("derives each rule's own components from accepted versions", () => {
    const rows = [
      { rule_version_id: RULE_A, components: ["practical"], required_evidence: [] },
      { rule_version_id: RULE_B, components: ["knowledge", "workplace"], required_evidence: [{ component_key: "workplace", evidence_forms: ["logbook"] }] },
    ] as unknown as TvetCompetencyUnitVersion[];
    const options = deriveTvetRuleOptions(rows);
    expect(options.find((o) => o.ruleVersionId === RULE_A)?.components).toEqual(["practical"]);
    expect(options.find((o) => o.ruleVersionId === RULE_B)?.knownEvidenceForms.workplace).toEqual(["logbook"]);
  });

  it("shows no default hours, units or result vocabulary in a new unit form", () => {
    wrap(<NewUnitVersionDialog open organizationId={ORG} base={null} ruleOptions={[practicalOnly]} onClose={vi.fn()} onReload={vi.fn()} />);
    const text = (document.body.textContent ?? "").toLowerCase();
    expect(text).not.toContain("theory");
    expect(text).not.toMatch(/\b(40|80)\b/);
    expect(text).not.toContain("pass");
    expect(screen.queryByLabelText(/Required duration/)).toBeNull();
  });

  it("discriminates conflicts and refusals by registered code, never by status", () => {
    expect(classifyTvetUnitVersionError(err(409, "COMPETENCY.UNIT_VERSION_STALE_BASE"))).toBe("reload");
    expect(classifyTvetUnitVersionError(err(409, "COMPETENCY.UNIT_VERSION_CONFLICT"))).toBe("reload");
    expect(classifyTvetUnitVersionError(err(400, "COMPETENCY.UNIT_PROVENANCE_MISSING"))).toBe("provenance");
    expect(classifyTvetUnitVersionError(err(422, "COMPETENCY.UNIT_WRONG_SCHOOL_REFERENCE"))).toBe("wrong_school");
    expect(classifyTvetUnitVersionError(err(409, "IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST"))).toBe("intent_reused");
    expect(classifyTvetUnitVersionError(err(409, "SOMETHING.ELSE"))).toBe("unknown");
    expect(classifyTvetUnitVersionError(err(400, "VALIDATION.FAILED"))).toBe("invalid_fields");
    expect(classifyTvetUnitVersionError(err(404, "NOT_FOUND"))).toBe("not_found");
    expect(classifyTvetUnitVersionError(err(400, "BAD_REQUEST"))).toBe("unknown");
    expect(classifyTvetUnitVersionError({ code: "ERR_BAD_REQUEST", response: { status: 409 } })).toBe("unknown");
  });

  it("turns a stale base into a reload conflict state", async () => {
    post.mockRejectedValue(err(409, "COMPETENCY.UNIT_VERSION_STALE_BASE"));
    const onReload = vi.fn();
    wrap(<NewUnitVersionDialog open organizationId={ORG} base={null} ruleOptions={[practicalOnly]} onClose={vi.fn()} onReload={onReload} />);
    fireEvent.change(screen.getByLabelText(/Unit key/), { target: { value: "A-1" } });
    fireEvent.mouseDown(screen.getByRole("combobox"));
    fireEvent.click(await screen.findByRole("option", { name: new RegExp(RULE_A) }));
    fireEvent.change(screen.getByLabelText(/Provenance source/), { target: { value: "Accreditor" } });
    fireEvent.change(screen.getByLabelText(/Provenance reference/), { target: { value: "Schedule 2" } });
    fireEvent.click(screen.getByRole("button", { name: "Create version" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/changed since you opened it/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Create version" })).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Reload" })[0]);
    expect(onReload).toHaveBeenCalled();
  });

  it("refuses missing provenance before sending, and maps the backend refusal by code", async () => {
    wrap(<NewUnitVersionDialog open organizationId={ORG} base={null} ruleOptions={[practicalOnly]} onClose={vi.fn()} onReload={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Unit key/), { target: { value: "A-1" } });
    fireEvent.mouseDown(screen.getByRole("combobox"));
    fireEvent.click(await screen.findByRole("option", { name: new RegExp(RULE_A) }));
    fireEvent.click(screen.getByRole("button", { name: "Create version" }));
    expect(await screen.findByText(/Provenance is required/)).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });
});
