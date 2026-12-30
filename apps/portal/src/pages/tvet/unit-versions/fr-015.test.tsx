/**
 * FR-015 (BP-TERTIARY-COMPETENCY-UNIT-VERSION-001): a unit MAY be authored
 * before programme assembly (an empty catalogue is valid); programme versions
 * own their exact references to unit versions; editing in place is gone.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement, ReactNode } from "react";

const get = vi.fn();
const post = vi.fn();
vi.mock("@/lib/backend-api", () => ({
  backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) },
}));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => "00000000-0000-4000-8000-00000000000a" }),
}));
vi.mock("@/hooks/useAcademicData", () => ({
  usePrograms: () => ({ data: [{ id: "44444444-4444-4444-8444-444444444444", name: "Welding Certificate" }] }),
}));
vi.mock("@/components/shared/PageHeader", () => ({
  PageHeader: ({ title, actions }: { title: string; actions?: ReactNode }) => (
    <div><h1>{title}</h1>{actions}</div>
  ),
}));

import { MemoryRouter } from "react-router-dom";
import CompetencyUnits from "../CompetencyUnits";
import { ProgrammeUnitReferenceDialog } from "./ProgrammeUnitReferenceDialog";
import type { TvetCompetencyUnitVersion } from "@/hooks/useTvet/competencyUnitVersions";

const ORG = "00000000-0000-4000-8000-00000000000a";
const PROGRAM = "44444444-4444-4444-8444-444444444444";
const version: TvetCompetencyUnitVersion = {
  id: "55555555-5555-4555-8555-555555555555",
  organization_id: ORG,
  unit_key: "PLUMB-02",
  version_no: 1,
  state: "draft",
  learning_outcomes: ["Fit a compression joint"],
  required_evidence: [],
  components: ["workplace"],
  hours: null,
  provenance: { source: "S", reference: "R" },
  rule_version_id: "66666666-6666-4666-8666-666666666666",
  base_version: null,
  supersedes: null,
  created_at: "2026-11-01T00:00:00.000Z",
};

function wrap(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("FR-015 units before programmes, exact programme references", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it("treats an empty catalogue as valid and offers to author a unit without a programme", async () => {
    get.mockResolvedValue({ data: { data: [], page: 1, limit: 50, total: 0 } });
    wrap(<CompetencyUnits />);
    expect(await screen.findByText("No competency units defined yet")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Author the first unit/ }));
    expect(screen.getByLabelText(/Unit key/)).toBeTruthy();
    expect(screen.queryByLabelText(/Programme/)).toBeNull();
    expect(String(get.mock.calls[0][0])).toContain(`/tvet/competency-unit-versions?organization_id=${ORG}`);
  });

  it("offers New version and History for each unit, and no edit-in-place or delete", async () => {
    get.mockResolvedValue({ data: { data: [version], page: 1, limit: 50, total: 1 } });
    wrap(<CompetencyUnits />);
    expect(await screen.findByRole("button", { name: "New version of PLUMB-02" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Version history of PLUMB-02" })).toBeTruthy();
    expect(screen.getByLabelText("Version 1, draft")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Edit/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Delete/ })).toBeNull();
  });

  it("references the exact unit version from the chosen programme with an idempotency key", async () => {
    post.mockResolvedValue({ data: { id: "r1", program_id: PROGRAM, unit_version_id: version.id, unit_key: "PLUMB-02", created_at: "" } });
    wrap(
      <ProgrammeUnitReferenceDialog
        open
        organizationId={ORG}
        version={version}
        programmes={[{ id: PROGRAM, name: "Welding Certificate" }]}
        onClose={vi.fn()}
      />,
    );
    fireEvent.mouseDown(screen.getByRole("combobox"));
    fireEvent.click(await screen.findByRole("option", { name: "Welding Certificate" }));
    fireEvent.click(screen.getByRole("button", { name: "Add reference" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0] as [string, Record<string, string>, { headers: Record<string, string> }];
    expect(url).toBe(`/tvet/programs/${PROGRAM}/unit-references`);
    expect(body).toEqual({ organization_id: ORG, unit_version_id: version.id, intent_id: body.intent_id });
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);
    expect(await screen.findByText("The programme now references this exact version.")).toBeTruthy();
  });

  it("reports a wrong-school reference by its registered code", async () => {
    post.mockRejectedValue({ response: { status: 422, data: { error: { code: "COMPETENCY.UNIT_WRONG_SCHOOL_REFERENCE" } } } });
    wrap(
      <ProgrammeUnitReferenceDialog open organizationId={ORG} version={version} programmes={[{ id: PROGRAM, name: "Welding Certificate" }]} onClose={vi.fn()} />,
    );
    fireEvent.mouseDown(screen.getByRole("combobox"));
    fireEvent.click(await screen.findByRole("option", { name: "Welding Certificate" }));
    fireEvent.click(screen.getByRole("button", { name: "Add reference" }));
    expect(await screen.findByText(/belong to different schools/)).toBeTruthy();
  });
});
