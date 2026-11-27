import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const ownerApi = vi.hoisted(() => ({ fetchSchoolById: vi.fn() }));

vi.mock("@/lib/api/owner", () => ownerApi);

import OwnerSchoolDetail from "@/pages/owner/OwnerSchoolDetail";

const school = {
  id: "school-17",
  name: "Lakeview Academy",
  school_type: "Secondary",
  status: "active",
  address: "12 Market Road",
  email: "office@lakeview.test",
  phone: "+254700000017",
};

function renderPage(path = "/owner/schools/school-17") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retryDelay: 0 } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/owner/schools/:schoolId" element={<OwnerSchoolDetail />} />
          <Route path="/owner/schools" element={<div>Schools directory</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("OwnerSchoolDetail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ownerApi.fetchSchoolById.mockResolvedValue(school);
  });

  it("loads the selected school ID and renders its real details", async () => {
    renderPage();

    expect(await screen.findByRole("heading", { name: "Lakeview Academy", level: 1 })).toBeTruthy();
    expect(ownerApi.fetchSchoolById).toHaveBeenCalledWith("school-17");
    expect(screen.getByText("12 Market Road")).toBeTruthy();
    expect(screen.getByText("office@lakeview.test")).toBeTruthy();
    expect(screen.getByText("+254700000017")).toBeTruthy();
  });

  it("returns to the existing schools directory", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Back to schools" }));

    expect(await screen.findByText("Schools directory")).toBeTruthy();
  });

  it("fails closed and remains recoverable when the school read fails", async () => {
    ownerApi.fetchSchoolById.mockRejectedValue(new Error("network unavailable"));
    renderPage();

    expect(await screen.findByText("School details unavailable")).toBeTruthy();
    expect(screen.queryByText("Lakeview Academy")).toBeNull();
    expect(ownerApi.fetchSchoolById).toHaveBeenCalledTimes(2);

    ownerApi.fetchSchoolById.mockResolvedValueOnce(school);
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    await waitFor(() => expect(screen.getByText("12 Market Road")).toBeTruthy());
  });
});
