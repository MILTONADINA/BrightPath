/**
 * FR-014 (BP-TERTIARY-COMPETENCY-UNIT-VERSION-001): an authorized curriculum
 * editor creates or supersedes ONE immutable draft unit version with
 * versioned outcomes, required evidence and the rule's components; the portal
 * sends a client intent as both `intent_id` and `Idempotency-Key`.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";

const post = vi.fn();
vi.mock("@/lib/backend-api", () => ({ backendApi: { get: vi.fn(), post: (...a: unknown[]) => post(...a) } }));

import { NewUnitVersionDialog } from "./NewUnitVersionDialog";
import { buildTvetUnitVersionBody, emptyTvetUnitVersionForm, type TvetRuleOption } from "./unitVersionForm";
import type { TvetCompetencyUnitVersion } from "@/hooks/useTvet/competencyUnitVersions";

const ORG = "00000000-0000-4000-8000-00000000000a";
const RULE = "11111111-1111-4111-8111-111111111111";
const practicalOnly: TvetRuleOption = { ruleVersionId: RULE, components: ["practical"], knownEvidenceForms: { practical: ["observation"] } };

const base: TvetCompetencyUnitVersion = {
  id: "22222222-2222-4222-8222-222222222222",
  organization_id: ORG,
  unit_key: "WELD-01",
  version_no: 2,
  state: "draft",
  learning_outcomes: ["Join two plates safely"],
  required_evidence: [{ component_key: "practical", evidence_forms: ["observation"] }],
  components: ["practical"],
  hours: null,
  provenance: { source: "Board curriculum", reference: "Edition 3" },
  rule_version_id: RULE,
  base_version: 1,
  supersedes: "33333333-3333-4333-8333-333333333333",
  created_at: "2026-11-01T00:00:00.000Z",
};

function wrap(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

function openSupersede() {
  return wrap(
    <NewUnitVersionDialog open organizationId={ORG} base={base} ruleOptions={[practicalOnly]} onClose={vi.fn()} onReload={vi.fn()} />,
  );
}

function fillProvenance() {
  fireEvent.change(screen.getByLabelText(/Provenance source/), { target: { value: "Board curriculum" } });
  fireEvent.change(screen.getByLabelText(/Provenance reference/), { target: { value: "Edition 4" } });
}

describe("FR-014 immutable unit-version authoring", () => {
  beforeEach(() => {
    post.mockReset();
  });

  it("builds a first version with exactly the rule's components, no hours and a null base", () => {
    const form = { ...emptyTvetUnitVersionForm(), unitKey: "WELD-01", ruleVersionId: RULE, provenanceSource: "S", provenanceReference: "R" };
    const built = buildTvetUnitVersionBody(form, { organizationId: ORG, intentId: "i-1", base: null, rule: practicalOnly });
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.body.components).toEqual(["practical"]);
    expect(built.body.base_version).toBeNull();
    expect("hours" in built.body).toBe(false);
    expect(built.body.intent_id).toBe("i-1");
  });

  it("refuses a declared duration whose amount was left empty instead of sending 0", () => {
    const form = {
      ...emptyTvetUnitVersionForm(), unitKey: "U1", ruleVersionId: RULE, provenanceSource: "S", provenanceReference: "R",
      durations: { practical: { declared: true, amount: "", unit: "hours" as const } },
    };
    const built = buildTvetUnitVersionBody(form, { organizationId: ORG, intentId: "i", base: null, rule: practicalOnly });
    expect(built.ok).toBe(false);
  });

  it("refuses a declared duration without an explicit unit", () => {
    const form = {
      ...emptyTvetUnitVersionForm(), unitKey: "U1", ruleVersionId: RULE, provenanceSource: "S", provenanceReference: "R",
      durations: { practical: { declared: true, amount: "25", unit: "" as const } },
    };
    expect(buildTvetUnitVersionBody(form, { organizationId: ORG, intentId: "i", base: null, rule: practicalOnly }).ok).toBe(false);
  });

  it("supersedes the exact base version and sends the intent as the Idempotency-Key", async () => {
    post.mockResolvedValue({ data: { ...base, id: "new", version_no: 3, base_version: 2 } });
    openSupersede();
    expect(screen.getByText("practical")).toBeTruthy();
    fillProvenance();
    fireEvent.click(screen.getByRole("button", { name: "Create version" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0] as [string, Record<string, unknown>, { headers: Record<string, string> }];
    expect(url).toBe("/tvet/competency-units/WELD-01/versions");
    expect(body.base_version).toBe(2);
    expect(body.components).toEqual(["practical"]);
    expect(body.provenance).toEqual({ source: "Board curriculum", reference: "Edition 4" });
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);
  });

  it("reuses the same intent when the same payload is retried after a transport failure", async () => {
    post.mockRejectedValueOnce(new Error("Network Error")).mockResolvedValueOnce({ data: base });
    openSupersede();
    fillProvenance();
    fireEvent.click(screen.getByRole("button", { name: "Create version" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Create version" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    const first = (post.mock.calls[0][1] as { intent_id: string }).intent_id;
    const second = (post.mock.calls[1][1] as { intent_id: string }).intent_id;
    expect(second).toBe(first);
  });

  it("issues a new intent once the editor changes the content", async () => {
    post.mockRejectedValue(new Error("Network Error"));
    openSupersede();
    fillProvenance();
    fireEvent.click(screen.getByRole("button", { name: "Create version" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    fireEvent.change(screen.getByLabelText(/Provenance reference/), { target: { value: "Edition 5" } });
    fireEvent.click(screen.getByRole("button", { name: "Create version" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect((post.mock.calls[1][1] as { intent_id: string }).intent_id).not.toBe(
      (post.mock.calls[0][1] as { intent_id: string }).intent_id,
    );
  });
});
