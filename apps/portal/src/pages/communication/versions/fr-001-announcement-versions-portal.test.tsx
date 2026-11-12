/**
 * FR-001 (BP-ANNOUNCEMENT-001) portal: the composer cannot expand the audience
 * or claim priority, schedule and class rules are enforced before submit, an
 * audience rejection shows its code, and history pages are bounded (<= 100).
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

import { AnnouncementComposeForm } from "./AnnouncementComposeForm";
import { AnnouncementHistoryDialog } from "./AnnouncementHistoryDialog";
import {
  ANN_ID,
  announcementVersion,
  envelope,
  errorEnvelope,
  renderWithClient,
} from "./versionsTestHarness";

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
});

function fill(effective: string, expires = "") {
  fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: "Fees" } });
  fireEvent.change(screen.getByLabelText(/^Announcement\s*\*?$/), { target: { value: "Due soon." } });
  fireEvent.change(screen.getByLabelText(/^Effective from/), { target: { value: effective } });
  if (expires) {
    fireEvent.change(screen.getByLabelText(/^Expires/), { target: { value: expires } });
  }
}

describe("FR-001 announcement composer and history", () => {
  it("offers no recipient list, count or priority control", () => {
    renderWithClient(<AnnouncementComposeForm onPublished={() => undefined} />);
    expect(screen.queryByLabelText(/recipients/i)).toBeNull();
    expect(screen.queryByLabelText(/priority|emergency/i)).toBeNull();
    expect(screen.getByText(/never carries emergency priority/)).toBeInTheDocument();
  });

  it("blocks an expiry that is not after the effective time", () => {
    renderWithClient(<AnnouncementComposeForm onPublished={() => undefined} />);
    fill("2026-11-20T08:00", "2026-11-19T08:00");
    expect(screen.getByRole("button", { name: "Publish" })).toBeDisabled();
    expect(screen.getByText("Must be after the effective time")).toBeInTheDocument();
  });

  it("shows ANNOUNCEMENT.AUDIENCE.INVALID by code when the server refuses the audience", async () => {
    mockPost.mockRejectedValueOnce(errorEnvelope("ANNOUNCEMENT.AUDIENCE.INVALID"));
    renderWithClient(<AnnouncementComposeForm onPublished={() => undefined} />);
    fill("2026-11-20T08:00");
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Error code: ANNOUNCEMENT.AUDIENCE.INVALID");
  });

  it("starts a fresh intent after an intent conflict so the next attempt is new", async () => {
    mockPost
      .mockRejectedValueOnce(errorEnvelope("ANNOUNCEMENT.INTENT.CONFLICT"))
      .mockResolvedValueOnce(envelope(announcementVersion()));
    renderWithClient(<AnnouncementComposeForm onPublished={() => undefined} />);
    fill("2026-11-20T08:00");
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(mockPost.mock.calls[1][1].intent_id).not.toBe(mockPost.mock.calls[0][1].intent_id);
  });

  it("pages history with before_version and a bounded limit", async () => {
    mockGet
      .mockResolvedValueOnce(
        envelope({ data: [announcementVersion({ version: 30 })], next_before_version: 30 }),
      )
      .mockResolvedValueOnce(envelope({ data: [announcementVersion()], next_before_version: null }));
    renderWithClient(
      <AnnouncementHistoryDialog open announcementId={ANN_ID} onClose={() => undefined} />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Load older versions" }));
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(2));
    const [path, config] = mockGet.mock.calls[1];
    expect(path).toBe(`/announcements/${ANN_ID}/versions`);
    expect(config.params.before_version).toBe(30);
    expect(config.params.limit).toBeLessThanOrEqual(100);
  });
});
