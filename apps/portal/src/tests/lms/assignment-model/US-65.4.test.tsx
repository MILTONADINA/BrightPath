/**
 * US-65.4 (feature 65): versioned attempts and authoritative receipts. The receipt shows
 * the canonical instant, the school-local value and a separate device-capture line only
 * when present; a replay renders the same receipt; state is text, not colour alone; the
 * audit read pages prior versions with a keyset cursor (limit at most 100).
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

const get = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: (...a: unknown[]) => get(...a), post: vi.fn(), patch: vi.fn() } }));

import { AttemptReceiptView } from "@/components/lms/assignment-model/AttemptReceiptView";
import { attemptStateLabel } from "@/components/lms/assignment-model/AttemptReceiptView.helpers";
import { fetchLmsAttemptVersions } from "@/lib/api/lmsAssignmentModel";

const receipt = {
  id: "r1", attempt_version_id: "v1", received_at: "2026-11-20T11:40:00.000Z", local_value: "2026-11-20T14:40:00",
  tz_name: "Africa/Nairobi", tz_calendar_version: "2026a", client_captured_at: null, policy_version: 1, assignment_version: 2,
};

describe("US-65.4 versioned attempts and authoritative receipts", () => {
  beforeEach(() => get.mockReset());

  it("shows canonical and school-local receipt time and no capture line when absent", () => {
    render(<AttemptReceiptView receipt={receipt} attemptState="submitted" />);
    expect(screen.getByTestId("lms-receipt-local")).toHaveTextContent("2026-11-20 14:40:00 Africa/Nairobi");
    expect(screen.getByTestId("lms-receipt-instant")).toHaveTextContent("2026-11-20T11:40:00.000Z");
    expect(screen.queryByTestId("lms-receipt-captured")).toBeNull();
    expect(screen.getByText("State: Submitted")).toBeInTheDocument();
  });

  it("shows a distinct captured-on-device line when present, and a replay renders identically", () => {
    const withCapture = { ...receipt, client_captured_at: "2026-11-20T11:00:00.000Z" };
    const first = render(<AttemptReceiptView receipt={withCapture} />);
    const html = first.container.innerHTML;
    expect(screen.getByTestId("lms-receipt-captured")).toHaveTextContent("Captured on device at: 2026-11-20T11:00:00.000Z");
    first.unmount();
    const replay = render(<AttemptReceiptView receipt={{ ...withCapture }} />);
    expect(replay.container.innerHTML).toBe(html);
  });

  it("labels every lifecycle state as text", () => {
    expect(["draft", "submitted", "withdrawn", "superseded", "corrected"].map(attemptStateLabel)).toEqual([
      "Draft", "Submitted", "Withdrawn", "Superseded", "Corrected",
    ]);
  });

  it("pages prior versions with a cursor and caps the limit at 100", async () => {
    get.mockResolvedValue({ data: [], meta: { limit: 100, hasMore: false, nextCursor: null } });
    await fetchLmsAttemptVersions("a1", "t1", { cursor: "abc", limit: 500 });
    expect(get).toHaveBeenCalledWith("/lms/assignments/a1/attempts/t1/versions", { params: { limit: 100, cursor: "abc" } });
  });
});
