/**
 * FR-013 (BP-MESSAGE-EDIT-001) portal: an edit names its base version, sends
 * no recipient or attachment field, a policy denial shows its code, and a
 * retracted message offers no edit.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import { MessageHistoryDialog } from "./MessageHistoryDialog";
import {
  MSG_ID,
  envelope,
  errorEnvelope,
  messageVersion,
  renderWithClient,
} from "./versionsTestHarness";

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
});

function open() {
  renderWithClient(<MessageHistoryDialog open messageId={MSG_ID} onClose={() => undefined} />);
}

describe("FR-013 message edit", () => {
  it("appends a version on the current base with only body, base_version and intent_id", async () => {
    mockGet.mockResolvedValue(envelope({ data: [messageVersion()], next_before_version: null }));
    mockPost.mockResolvedValueOnce(envelope(messageVersion({ version: 2, kind: "EDIT" })));
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText(/^Edited message/), { target: { value: "Moved to 10." } });
    fireEvent.click(screen.getByRole("button", { name: "Save edit" }));

    await screen.findByText(/This is now version 2/);
    const [, body, config] = mockPost.mock.calls[0];
    expect(Object.keys(body).sort()).toEqual(["base_version", "body", "intent_id"]);
    expect(body.base_version).toBe(1);
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);
  });

  it("shows MESSAGE.EDIT.POLICY_DENIED by code and saves nothing", async () => {
    mockGet.mockResolvedValue(envelope({ data: [messageVersion()], next_before_version: null }));
    mockPost.mockRejectedValueOnce(errorEnvelope("MESSAGE.EDIT.POLICY_DENIED"));
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText(/^Edited message/), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Save edit" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Error code: MESSAGE.EDIT.POLICY_DENIED");
  });

  it("offers no edit for a retracted message and says it was retracted", async () => {
    mockGet.mockResolvedValue(
      envelope({
        data: [messageVersion({ version: 2, kind: "RETRACTION", content: null }), messageVersion()],
        next_before_version: null,
      }),
    );
    open();
    expect(await screen.findByText("This message was retracted.")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Edit" })).toBeNull());
  });
});
