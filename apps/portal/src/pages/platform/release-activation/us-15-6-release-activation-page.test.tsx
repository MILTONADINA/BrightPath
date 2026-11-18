/**
 * US-15.6 release status screen: state chip, allowed next transitions only,
 * receipt reference, no enable shortcut, and every move goes through the
 * backend with a stable intent id as the Idempotency-Key.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import ReleaseActivationPage from "./ReleaseActivationPage";

const DIGEST = `sha256:${"c".repeat(64)}`;

function envelope<T>(data: T) {
  return { data: { success: true, data } };
}

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/platform/release-activation/:profileId?" element={<ReleaseActivationPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const stagedProfile = {
  profile_id: "FIRST_SCHOOL_PORTAL_V1",
  state: "STAGED",
  manifest_digest: DIGEST,
  receipt_id: "receipt-1",
  operations: [],
  allowed_next_states: ["DISABLED", "REVOKED", "EXPIRED", "SUPERSEDED", "ENABLED"],
  activations: [
    {
      manifest_digest: DIGEST,
      state: "STAGED",
      manifest_sequence: "7",
      receipt_id: "receipt-1",
      allowed_next_states: ["DISABLED", "REVOKED", "EXPIRED", "SUPERSEDED", "ENABLED"],
      updated_at: "2026-11-12T08:00:00.000Z",
    },
  ],
};

describe("US-15.6 release activation page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("asks for a profile id before reading anything", () => {
    renderAt("/platform/release-activation");
    expect(screen.getByText(/Enter a release profile id/)).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
  });

  it("shows the state chip, receipt and only the backend-allowed transitions", async () => {
    mockGet.mockResolvedValue(envelope(stagedProfile));
    renderAt("/platform/release-activation/FIRST_SCHOOL_PORTAL_V1");
    expect(await screen.findAllByText("Staged")).not.toHaveLength(0);
    expect(screen.getByText(/Receipt: receipt-1/)).toBeInTheDocument();
    for (const verb of ["Disable", "Revoke", "Mark expired", "Mark superseded", "Enable"]) {
      expect(screen.getByRole("button", { name: verb })).toBeInTheDocument();
    }
    expect(screen.queryByRole("button", { name: "Suspend" })).not.toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith("/platform/release/profiles/FIRST_SCHOOL_PORTAL_V1");
  });

  it("a terminal state offers no transition", async () => {
    mockGet.mockResolvedValue(
      envelope({ ...stagedProfile, state: "REVOKED", allowed_next_states: [], activations: [] }),
    );
    renderAt("/platform/release-activation/FIRST_SCHOOL_PORTAL_V1");
    expect(await screen.findByText(/No transition is available/)).toBeInTheDocument();
  });

  it("Enable is not a shortcut: it needs the signed receipt and posts one intent", async () => {
    mockGet.mockResolvedValue(envelope(stagedProfile));
    mockPost.mockRejectedValue({
      response: { data: { success: false, error: { code: "RELEASE.ACTIVATION.AUTHORITY_INVALID" } } },
    });
    renderAt("/platform/release-activation/FIRST_SCHOOL_PORTAL_V1");
    fireEvent.click(await screen.findByRole("button", { name: "Enable" }));
    const enableButtons = screen.getAllByRole("button", { name: "Enable" });
    const submit = enableButtons[enableButtons.length - 1];
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Signed receipt reference/), {
      target: { value: "envelope-42" },
    });
    expect(submit).not.toBeDisabled();
    fireEvent.click(submit);
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, config] = mockPost.mock.calls[0] as [
      string,
      { intent_id: string; to_state: string; manifest_digest: string },
      { headers: Record<string, string> },
    ];
    expect(url).toBe("/platform/release/profiles/FIRST_SCHOOL_PORTAL_V1/transitions");
    expect(body).toMatchObject({ to_state: "ENABLED", manifest_digest: DIGEST, receipt_ref: "envelope-42" });
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not be verified/);
  });
});
