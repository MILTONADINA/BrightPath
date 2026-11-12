/**
 * US-15.5 (FR-001, FR-013, FR-014) portal screens: deny by default, idempotent
 * publish with one intent id, estimate vs committed recipients, a stale base
 * surfaced by its error code, withdraw by base version, edit history, and a
 * retract confirmation that says "Other people may already have read this."
 * with focus returned to the trigger after the dialog closes.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import AnnouncementVersionsPage, { AnnouncementVersionsScreen } from "./AnnouncementVersionsPage";
import {
  ANN_ID,
  MSG_ID,
  UUID_RE,
  announcementVersion,
  envelope,
  errorEnvelope,
  messageVersion,
  renderWithClient,
} from "./versionsTestHarness";

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
});

function fillCompose() {
  fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: "Sports day" } });
  fireEvent.change(screen.getByLabelText(/^Announcement\s*\*?$/), { target: { value: "On Friday." } });
  fireEvent.change(screen.getByLabelText(/^Effective from/), { target: { value: "2026-11-20T08:00" } });
}

describe("US-15.5 announcement and message versions", () => {
  it("is disabled by default: the routed page renders no action", () => {
    renderWithClient(<AnnouncementVersionsPage />);
    expect(screen.getByRole("status")).toHaveTextContent(/not enabled/i);
    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Retract" })).toBeNull();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("publishes with one intent id as Idempotency-Key and shows estimate vs committed", async () => {
    mockPost.mockResolvedValueOnce(envelope(announcementVersion()));
    renderWithClient(<AnnouncementVersionsScreen enabled />);
    fillCompose();
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe("/announcements");
    expect(body.intent_id).toMatch(UUID_RE);
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);
    expect(body).not.toHaveProperty("recipients");
    expect(body).not.toHaveProperty("priority");

    const audience = await screen.findByLabelText("Audience", { selector: "dl" });
    expect(within(audience).getByText("120 (estimate)")).toBeInTheDocument();
    expect(within(audience).getByText("80")).toBeInTheDocument();
    expect(within(audience).getByText("5")).toBeInTheDocument();
    expect(screen.getByText(/Published as version 1/)).toBeInTheDocument();
  });

  it("retries a failed publish with the same intent and reports a replay, not a duplicate", async () => {
    mockPost
      .mockRejectedValueOnce({ request: {} })
      .mockResolvedValueOnce(envelope(announcementVersion({ replayed: true })));
    renderWithClient(<AnnouncementVersionsScreen enabled />);
    fillCompose();
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));

    await screen.findByText(/No duplicate was created/);
    expect(mockPost.mock.calls[1][1].intent_id).toBe(mockPost.mock.calls[0][1].intent_id);
  });

  it("surfaces a stale-base correction by its error code and the latest version", async () => {
    mockGet.mockResolvedValue(envelope({ data: [announcementVersion()], next_before_version: null }));
    mockPost.mockRejectedValueOnce(
      errorEnvelope("ANNOUNCEMENT.VERSION.STALE_BASE", { current_version: 2 }),
    );
    renderWithClient(<AnnouncementVersionsScreen enabled />);
    fireEvent.change(screen.getByLabelText(/^Announcement ID/), { target: { value: ANN_ID } });
    fireEvent.click(screen.getByRole("button", { name: "Open history" }));

    fireEvent.click(await screen.findByRole("button", { name: "Correct" }));
    fireEvent.change(screen.getByLabelText(/^Corrected announcement/), {
      target: { value: "Sports day moved to Saturday." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save correction" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Error code: ANNOUNCEMENT.VERSION.STALE_BASE");
    expect(alert).toHaveTextContent("The latest version is now 2.");
    const [path, body] = mockPost.mock.calls[0];
    expect(path).toBe(`/announcements/${ANN_ID}/corrections`);
    expect(body.base_version).toBe(1);
    expect(screen.getByRole("button", { name: "Reload history" })).toBeInTheDocument();
  });

  it("withdraws with the current base version and offers republish afterwards", async () => {
    mockGet
      .mockResolvedValueOnce(envelope({ data: [announcementVersion()], next_before_version: null }))
      .mockResolvedValue(
        envelope({
          data: [announcementVersion({ version: 2, kind: "WITHDRAWAL" }), announcementVersion()],
          next_before_version: null,
        }),
      );
    mockPost.mockResolvedValueOnce(envelope(announcementVersion({ version: 2, kind: "WITHDRAWAL" })));
    renderWithClient(<AnnouncementVersionsScreen enabled />);
    fireEvent.change(screen.getByLabelText(/^Announcement ID/), { target: { value: ANN_ID } });
    fireEvent.click(screen.getByRole("button", { name: "Open history" }));

    fireEvent.click(await screen.findByRole("button", { name: "Withdraw" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm withdraw" }));

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/announcements/${ANN_ID}/withdraw`);
    expect(body.base_version).toBe(1);
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);
    expect(await screen.findByRole("button", { name: "Republish" })).toBeInTheDocument();
  });

  it("rejects a stale message edit by MESSAGE.VERSION.STALE_BASE and keeps history", async () => {
    mockGet.mockResolvedValue(
      envelope({
        data: [messageVersion({ version: 2, kind: "EDIT", content: "See you at 10." }), messageVersion()],
        next_before_version: null,
      }),
    );
    mockPost.mockRejectedValueOnce(errorEnvelope("MESSAGE.VERSION.STALE_BASE", { current_version: 3 }));
    renderWithClient(<AnnouncementVersionsScreen enabled />);
    fireEvent.change(screen.getByLabelText(/^Message ID/), { target: { value: MSG_ID } });
    fireEvent.click(screen.getByRole("button", { name: "Edit history" }));

    expect(await screen.findByText("See you at 10.")).toBeInTheDocument();
    expect(screen.getByText("See you at 9.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText(/^Edited message/), { target: { value: "See you at 11." } });
    fireEvent.click(screen.getByRole("button", { name: "Save edit" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Error code: MESSAGE.VERSION.STALE_BASE");
    const [path, body] = mockPost.mock.calls[0];
    expect(path).toBe(`/messages/${MSG_ID}/versions`);
    expect(body).toEqual({ body: "See you at 11.", base_version: 2, intent_id: expect.any(String) });
  });

  it("retract confirmation states the exact copy, never claims provider cancellation, and returns focus", async () => {
    mockPost.mockResolvedValueOnce(
      envelope({
        message_id: MSG_ID,
        retracted: true,
        version: 2,
        evidence_preserved: true,
        evidence_held: true,
        provider_cancellation: "NOT_ATTEMPTED",
        replayed: false,
      }),
    );
    renderWithClient(<AnnouncementVersionsScreen enabled />);
    fireEvent.change(screen.getByLabelText(/^Message ID/), { target: { value: MSG_ID } });
    const trigger = screen.getByRole("button", { name: "Retract" });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Other people may already have read this.")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Retract" }));

    await within(dialog).findByText(/Message retracted\./);
    expect(within(dialog).getByText(/were not cancelled/)).toBeInTheDocument();
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/messages/${MSG_ID}/retract`);
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);

    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });
});
