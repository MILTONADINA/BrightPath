import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  query: {
    data: undefined as unknown[] | undefined,
    isLoading: false,
    error: null as Error | null,
    refetch: vi.fn(),
  },
  mutation: { mutateAsync: vi.fn(), isPending: false },
}));

vi.mock("@/hooks/useAcademicData", () => ({
  useAcademicYears: () => mocks.query,
  useCreateAcademicYear: () => mocks.mutation,
  useUpdateAcademicYear: () => mocks.mutation,
  useDeleteAcademicYear: () => mocks.mutation,
}));

vi.mock("@/components/shared/ErrorState", () => ({
  ErrorState: ({ title, retry }: { title: string; retry?: () => void }) => (
    <section aria-label="query error">
      <h2>{title}</h2>
      {retry && <button onClick={retry}>Retry W002</button>}
    </section>
  ),
}));

import { AcademicYearsTab } from "@/components/academic/AcademicYearsTab";

describe("W002 AcademicYearsTab query states", () => {
  beforeEach(() => {
    mocks.query.data = undefined;
    mocks.query.isLoading = false;
    mocks.query.error = null;
    mocks.query.refetch.mockReset();
  });

  it("renders a rejected academic-year read as retryable error", () => {
    mocks.query.error = new Error("W002-ACADEMIC-YEAR-OUTAGE");

    render(<AcademicYearsTab />);

    expect(screen.getByText("Academic years unavailable")).toBeInTheDocument();
    expect(screen.queryByText("No Academic Years")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry W002" }));
    expect(mocks.query.refetch).toHaveBeenCalledTimes(1);
  });

  it("preserves the genuine-empty state after a successful empty response", () => {
    mocks.query.data = [];

    render(<AcademicYearsTab />);

    expect(screen.getByText("No Academic Years")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "query error" })).not.toBeInTheDocument();
  });
});
