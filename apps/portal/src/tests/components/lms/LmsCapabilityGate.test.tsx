/**
 * FR-001 / US-66.1 (feature 66, BPB-LMS-CONTENT): LMS capabilities are separate
 * operations. The portal offers a materials surface only when the tenant release
 * profile enables `materials`; otherwise it shows a neutral denied state with no
 * existence leak. Enabling materials never shows an assessment or analytics
 * surface. Discrimination is by error code, never by HTTP status.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get } }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ profile: { id: "u1", tenant_id: "t1" }, user: { id: "u1" } }),
}));

import {
  LMS_CAPABILITY_DENIED_TEXT,
  LMS_CAPABILITY_ERROR_TEXT,
  LmsCapabilityGate,
} from "@/components/lms/LmsCapabilityGate";
import { isLmsOperationDisabled } from "@/lib/api/lms/capabilities";

function renderGate(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

const materials = <div data-testid="materials">Course materials</div>;

describe("LmsCapabilityGate (FR-001 / US-66.1)", () => {
  beforeEach(() => { get.mockReset(); });

  it("FR-001: renders the materials surface when the profile enables materials", async () => {
    get.mockResolvedValue({ data: { capabilities: ["materials"] } });
    renderGate(<LmsCapabilityGate capability="materials">{materials}</LmsCapabilityGate>);
    expect(await screen.findByTestId("materials")).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith("/lms/capabilities");
  });

  it("FR-001: enabling materials never shows an assessment or analytics surface", async () => {
    get.mockResolvedValue({ data: { capabilities: ["materials"] } });
    renderGate(
      <>
        <LmsCapabilityGate capability="assessment"><div data-testid="quiz">Quizzes</div></LmsCapabilityGate>
        <LmsCapabilityGate capability="analytics"><div data-testid="analytics">Analytics</div></LmsCapabilityGate>
      </>,
    );
    expect(await screen.findAllByText(LMS_CAPABILITY_DENIED_TEXT)).toHaveLength(2);
    expect(screen.queryByTestId("quiz")).not.toBeInTheDocument();
    expect(screen.queryByTestId("analytics")).not.toBeInTheDocument();
  });

  it("US-66.1: no enabled capability shows the neutral denied state and leaks no record", async () => {
    get.mockResolvedValue({ data: { capabilities: [] } });
    renderGate(<LmsCapabilityGate capability="materials">{materials}</LmsCapabilityGate>);
    expect(await screen.findByText(LMS_CAPABILITY_DENIED_TEXT)).toBeInTheDocument();
    expect(screen.queryByTestId("materials")).not.toBeInTheDocument();
    expect(screen.queryByText(/material|course|school record/i)).not.toBeInTheDocument();
  });

  it("US-66.1: an unknown capability name from the server enables nothing", async () => {
    get.mockResolvedValue({ data: { capabilities: ["Materials", "quiz"] } });
    renderGate(<LmsCapabilityGate capability="materials">{materials}</LmsCapabilityGate>);
    expect(await screen.findByText(LMS_CAPABILITY_DENIED_TEXT)).toBeInTheDocument();
  });

  it("FR-001: RELEASE.OPERATION.DISABLED is read from the code, whatever the HTTP status", async () => {
    get.mockRejectedValue({
      response: { status: 503, data: { error: { code: "RELEASE.OPERATION.DISABLED" } } },
    });
    renderGate(<LmsCapabilityGate capability="materials">{materials}</LmsCapabilityGate>);
    expect(await screen.findByText(LMS_CAPABILITY_DENIED_TEXT)).toBeInTheDocument();
    expect(screen.queryByText(LMS_CAPABILITY_ERROR_TEXT)).not.toBeInTheDocument();
    expect(isLmsOperationDisabled({ response: { status: 404, data: { error: { code: "NOT_FOUND" } } } })).toBe(false);
    expect(isLmsOperationDisabled({ response: { status: 404, data: { code: "RELEASE.OPERATION.DISABLED" } } })).toBe(true);
  });

  it("US-66.1: any other failure shows an error alert and never the surface", async () => {
    get.mockRejectedValue({ response: { status: 500, data: { error: { code: "INTERNAL" } } } });
    renderGate(<LmsCapabilityGate capability="materials">{materials}</LmsCapabilityGate>);
    expect(await screen.findByText(LMS_CAPABILITY_ERROR_TEXT, undefined, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.queryByTestId("materials")).not.toBeInTheDocument();
  });

  it("US-66.1: shows a loading skeleton while the profile is being read", () => {
    get.mockReturnValue(new Promise(() => {}));
    renderGate(<LmsCapabilityGate capability="materials">{materials}</LmsCapabilityGate>);
    expect(screen.getByLabelText("Checking feature availability")).toBeInTheDocument();
    expect(screen.queryByTestId("materials")).not.toBeInTheDocument();
  });

  it("FR-001: the inline (navigation) variant is simply absent when disabled", async () => {
    get.mockResolvedValue({ data: { capabilities: ["assessment"] } });
    const { container } = renderGate(
      <LmsCapabilityGate capability="materials" variant="inline">
        <button type="button">Materials</button>
      </LmsCapabilityGate>,
    );
    await waitFor(() => expect(get).toHaveBeenCalled());
    await waitFor(() => expect(container).toBeEmptyDOMElement());
    expect(screen.queryByText(LMS_CAPABILITY_DENIED_TEXT)).not.toBeInTheDocument();
  });
});
