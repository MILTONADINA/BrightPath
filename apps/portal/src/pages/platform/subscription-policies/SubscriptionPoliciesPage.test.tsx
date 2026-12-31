/**
 * AC for feature 93 FR-017 (J201): the operator screen drafts for a school
 * chosen from the server's list, steps up once when asked, publishes a draft,
 * and is reached from the platform menu.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), stepUp: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: mocks.get, post: mocks.post } }));

import SubscriptionPoliciesPage from "./SubscriptionPoliciesPage";
import { StepUpContext } from "@/components/web-session/stepUpContext";
import { addPlatformOwnerNavItems } from "@/hooks/useRoleNavigation/nav-platform-owner";

const BASE = "/platform/subscription-policies";
const SCHOOL = { id: "school-1", name: "Test School" };
const DRAFT = {
  id: "draft-1",
  tenant_id: SCHOOL.id,
  effective_at: "2027-02-01T00:00:00.000Z",
  reason: "first terms",
  published_at: null,
};

function reads(drafts: object[] = [DRAFT]) {
  mocks.get.mockImplementation((url: string) => {
    const items = url === `${BASE}/school-options` ? [SCHOOL] : url === `${BASE}/drafts` ? drafts : [];
    return Promise.resolve({ data: { items, next_cursor: null } });
  });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <StepUpContext.Provider value={{ requestStepUp: mocks.stepUp, runWithStepUp: (_p, run) => run() }}>
        <SubscriptionPoliciesPage />
      </StepUpContext.Provider>
    </QueryClientProvider>,
  );
}

const refusal = (code: string) =>
  Object.assign(new Error(code), { response: { status: 403, data: { error: { code } } } });

async function fillDraft() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("combobox", { name: /school/i }));
  await user.click(await screen.findByRole("option", { name: "Test School" }));
  await user.type(screen.getByRole("spinbutton", { name: /clock tolerance/i }), "60");
  await user.click(screen.getByRole("checkbox", { name: /data access and export/i }));
  await user.type(screen.getByLabelText(/effective from/i), "2027-02-01T08:00");
  await user.type(screen.getByRole("textbox", { name: /reason/i }), "first terms");
  await user.click(screen.getByRole("button", { name: /save draft/i }));
  return user;
}

describe("FR-017 subscription policies screen", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.post.mockResolvedValue({ data: {} });
    mocks.stepUp.mockResolvedValue(true);
    reads();
  });

  it("drafts for the chosen school with the chosen rights", async () => {
    renderPage();
    await fillDraft();
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
    expect(mocks.post).toHaveBeenCalledWith(
      `${BASE}/drafts`,
      expect.objectContaining({
        tenant_id: SCHOOL.id,
        skew_tolerance_seconds: 60,
        minimum_rights: ["data_access_export"],
        reason: "first terms",
      }),
    );
  });

  it("steps up once and repeats the same request", async () => {
    mocks.post.mockRejectedValueOnce(refusal("LIFECYCLE.STEP_UP.REQUIRED"));
    renderPage();
    await fillDraft();
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(2));
    expect(mocks.stepUp).toHaveBeenCalledWith("PLATFORM_TENANT_LIFECYCLE");
    expect(mocks.post.mock.calls[1]).toEqual(mocks.post.mock.calls[0]);
  });

  it("publishes a draft and shows the refusal of its drafter", async () => {
    mocks.post.mockRejectedValue(refusal("PROFILE.CAPABILITY.NOT_GRANTED"));
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: /publish/i }));
    expect(mocks.post).toHaveBeenCalledWith(`${BASE}/drafts/draft-1/publication`);
    expect(await screen.findByText(/cannot publish it/i)).toBeInTheDocument();
  });

  it("shows a refused list as a refusal, never as empty", async () => {
    mocks.get.mockRejectedValue(refusal("PROFILE.CAPABILITY.NOT_GRANTED"));
    renderPage();
    expect((await screen.findAllByText(/you do not have access/i)).length).toBeGreaterThan(0);
    expect(screen.queryByText(/no drafts/i)).not.toBeInTheDocument();
  });

  it("has a platform menu entry", () => {
    const added: string[] = [];
    addPlatformOwnerNavItems(
      (item) => added.push(item.href),
      (path) => path === BASE,
    );
    expect(added).toEqual([BASE]);
  });
});
