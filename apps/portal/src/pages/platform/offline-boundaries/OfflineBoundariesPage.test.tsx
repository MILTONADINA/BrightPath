/**
 * AC-J166-7 (feature 27): the operator screen publishes from a list, withdraws,
 * and is reached from the platform menu.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: mocks.get, post: mocks.post } }));

import OfflineBoundariesPage from "./OfflineBoundariesPage";
import { addPlatformOwnerNavItems } from "@/hooks/useRoleNavigation/nav-platform-owner";

const BASE = "/platform/offline-boundaries";
const OPTION = {
  catalogue_operation_id: "attendance.capture.commit",
  label: "Attendance capture",
  surface: "native",
  retention_rule: "PROVISIONAL, FOR COUNSEL: seven days",
  purge_rule: "Purge after acknowledgement",
};
const VERSION = {
  id: "v1",
  catalogue_operation_id: "attendance.capture.commit",
  surface: "native",
  effective_from: "2026-12-30T08:00:00.000Z",
  effective_to: null,
  state: "PUBLISHED",
};

function reads(items: object[]) {
  mocks.get.mockImplementation((url: string) =>
    Promise.resolve({
      data: url === `${BASE}/options` ? { operations: [OPTION] } : { items, next_cursor: null },
    }),
  );
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <OfflineBoundariesPage />
    </QueryClientProvider>,
  );
}

const httpError = (status: number, code: string) =>
  Object.assign(new Error(code), { response: { status, data: { error: { code } } } });

describe("AC-J166-7 offline versions screen", () => {
  beforeEach(() => {
    mocks.get.mockReset();
    mocks.post.mockReset();
    mocks.post.mockResolvedValue({ data: VERSION });
  });

  it("publishes the operation chosen from the list", async () => {
    reads([]);
    renderPage();
    await userEvent.click(await screen.findByRole("combobox", { name: /operation/i }));
    await userEvent.click(await screen.findByRole("option", { name: "Attendance capture" }));
    expect(screen.getByText(/FOR COUNSEL/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Publish" }));
    expect(mocks.post).toHaveBeenCalledWith(BASE, {
      catalogue_operation_id: "attendance.capture.commit",
    });
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("withdraws a published version after confirmation", async () => {
    reads([VERSION]);
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Withdraw" }));
    await userEvent.click(await screen.findByRole("button", { name: "Withdraw now" }));
    expect(mocks.post).toHaveBeenCalledWith(`${BASE}/v1/withdrawal`);
  });

  it("never shows a failed read as empty, and retries", async () => {
    mocks.get.mockRejectedValue(httpError(500, "INTERNAL"));
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load. Try again.");
    expect(screen.queryByText("No versions published.")).not.toBeInTheDocument();
    reads([]);
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("No versions published.")).toBeInTheDocument();
  });

  it("says when the release does not offer it", async () => {
    mocks.get.mockRejectedValue(httpError(404, "RELEASE.OPERATION.DISABLED"));
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This is not available in your school's release.",
    );
  });

  it("says when a change was not saved", async () => {
    reads([VERSION]);
    mocks.post.mockRejectedValue(httpError(409, "OFFLINE.BOUNDARY.CONFLICT"));
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Withdraw" }));
    await userEvent.click(await screen.findByRole("button", { name: "Withdraw now" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The change was not saved.");
  });

  it("has a menu entry only for those who may open the route", () => {
    const hrefs = (allowed: boolean) => {
      const items: string[] = [];
      addPlatformOwnerNavItems(
        (item) => items.push(item.href),
        (route) => allowed && route === BASE,
      );
      return items;
    };
    expect(hrefs(true)).toEqual([BASE]);
    expect(hrefs(false)).toEqual([]);
  });
});
