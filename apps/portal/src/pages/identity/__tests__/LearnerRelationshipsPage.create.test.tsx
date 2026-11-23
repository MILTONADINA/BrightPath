/**
 * P3 step 6: the learner relationships page offers the create form beside
 * the list, wired to the create hook for this learner and school time zone.
 * Staff who cannot read the learner's relationships are not offered it.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { IDENTITY_COPY } from "@/components/identity/identity-copy";

const hooks = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  submit: vi.fn(),
}));
vi.mock("@/hooks/useOnlineStatus", () => ({ useOnlineStatus: () => true }));
vi.mock("@/hooks/useTenantConfig", () => ({
  useTenantConfig: () => ({ locale: { code: "en", timezone: "Africa/Lagos" } }),
}));
vi.mock("../useLearnerRelationships", () => ({ useLearnerRelationships: hooks.list }));
vi.mock("../useCreateLearnerRelationship", () => ({ useCreateLearnerRelationship: hooks.create }));

import LearnerRelationshipsPage from "../LearnerRelationshipsPage";

const LEARNER = "44444444-4444-4444-8444-444444444444";

function listState(kind: "empty" | "denied") {
  return {
    state: { kind },
    result: null,
    busy: false,
    hasMore: false,
    loadingMore: false,
    loadMore: vi.fn(),
    reload: vi.fn(),
    run: vi.fn(),
  };
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={[`/learners/${LEARNER}/relationships`]}>
      <Routes>
        <Route path="/learners/:learnerId/relationships" element={<LearnerRelationshipsPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  hooks.list.mockReset();
  hooks.create.mockReset();
  hooks.create.mockReturnValue({ result: null, submitting: false, submit: hooks.submit });
});

describe("LearnerRelationshipsPage create", () => {
  it("offers the create form wired to this learner and the school time zone", () => {
    hooks.list.mockReturnValue(listState("empty"));
    renderPage();
    expect(
      screen.getByRole("heading", { name: IDENTITY_COPY.createRelationship.title }),
    ).toBeInTheDocument();
    expect(hooks.create).toHaveBeenCalledWith(LEARNER, "Africa/Lagos");
  });

  it("does not offer the create form when the learner's relationships are denied", () => {
    hooks.list.mockReturnValue(listState("denied"));
    renderPage();
    expect(
      screen.queryByRole("heading", { name: IDENTITY_COPY.createRelationship.title }),
    ).not.toBeInTheDocument();
  });
});
