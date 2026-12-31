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
vi.mock("@/lib/web-session/session-mode", () => ({ isBffSessionMode: () => true }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: mocks.get, post: mocks.post } }));

import { isGrantOnlyRoute } from "@/components/navigation/capability-projection/grantRouting";
import { NAV_OPERATION_BINDINGS } from "@/components/navigation/capability-projection/navOperationBindings";
import { addBoundScreenNavItems } from "@/hooks/useRoleNavigation/nav-bound-screens";
import SubscriptionPoliciesPage from "./SubscriptionPoliciesPage";
import { registerStepUpHandler } from "@/lib/web-session/step-up-broker";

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
      <SubscriptionPoliciesPage />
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
    registerStepUpHandler(mocks.stepUp);
    reads();
  });

  it("drafts for the chosen school and adds no right of its own", async () => {
    renderPage();
    await fillDraft();
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
    expect(mocks.post).toHaveBeenCalledWith(
      `${BASE}/drafts`,
      expect.objectContaining({
        tenant_id: SCHOOL.id,
        skew_tolerance_seconds: 60,
        minimum_rights: [],
        reason: "first terms",
      }),
    );
  });

  it("steps up once and repeats the same request", async () => {
    mocks.post.mockRejectedValueOnce(refusal("AUTH.ELEVATION.REQUIRED"));
    renderPage();
    await fillDraft();
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(2));
    expect(mocks.stepUp).toHaveBeenCalledWith("PLATFORM_TENANT_LIFECYCLE", undefined);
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

  it("has a menu entry that only the operator's live grant opens", () => {
    const added: string[] = [];
    addBoundScreenNavItems((item) => added.push(item.href), (path) => path === BASE);
    expect(added).toEqual([BASE]);
    expect(NAV_OPERATION_BINDINGS[BASE]).toBe("platform.subscription_policy.version.list");
    expect(isGrantOnlyRoute(BASE)).toBe(true);
  });
});
