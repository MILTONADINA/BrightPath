/**
 * FR-014 (BP-MESSAGE-RETRACT-001) portal: retract is idempotent per opening,
 * a replay reads as "already retracted", held evidence is stated, and the
 * dialog never claims an SMS/WhatsApp/push send was cancelled.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";

const mockPost = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({
  backendApi: {
    get: vi.fn(),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import { MessageRetractDialog, RETRACT_WARNING } from "./MessageRetractDialog";
import { MSG_ID, envelope, errorEnvelope, renderWithClient } from "./versionsTestHarness";

const retraction = (overrides: Record<string, unknown> = {}) => ({
  message_id: MSG_ID,
  retracted: true,
  version: 2,
  evidence_preserved: true,
  evidence_held: false,
  provider_cancellation: "NOT_ATTEMPTED",
  replayed: false,
  ...overrides,
});

beforeEach(() => mockPost.mockReset());

describe("FR-014 message retract", () => {
  it("states the exact warning copy", () => {
    renderWithClient(<MessageRetractDialog open messageId={MSG_ID} onClose={() => undefined} />);
    expect(RETRACT_WARNING).toBe("Other people may already have read this.");
    expect(screen.getByText(RETRACT_WARNING)).toBeInTheDocument();
    expect(screen.getByText(/are not cancelled/)).toBeInTheDocument();
    expect(screen.queryByText(/were cancelled|has been cancelled/i)).toBeNull();
  });

  it("reuses one intent id when the first attempt fails and is retried", async () => {
    mockPost
      .mockRejectedValueOnce(errorEnvelope("OPERATION.NOT_PERMITTED"))
      .mockResolvedValueOnce(envelope(retraction({ replayed: true, evidence_held: true })));
    renderWithClient(<MessageRetractDialog open messageId={MSG_ID} onClose={() => undefined} />);
    fireEvent.click(screen.getByRole("button", { name: "Retract" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("OPERATION.NOT_PERMITTED");
    fireEvent.click(screen.getByRole("button", { name: "Retract" }));

    await screen.findByText(/already retracted/);
    expect(screen.getByText(/safeguarding or legal hold/)).toBeInTheDocument();
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(mockPost.mock.calls[1][1].intent_id).toBe(mockPost.mock.calls[0][1].intent_id);
    expect(mockPost.mock.calls[0][1]).toEqual({ intent_id: expect.any(String) });
  });
});
