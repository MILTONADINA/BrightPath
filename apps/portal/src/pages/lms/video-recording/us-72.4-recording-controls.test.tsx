import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

vi.mock("@/lib/api/backendApi", () => ({
  backendApi: { post: vi.fn() },
}));

import { backendApi } from "@/lib/api/backendApi";
import { RecordingControls } from "./RecordingControls";

const LESSON = "33333333-3333-4333-8333-333333333333";

function view(state: string, consent: string) {
  return {
    lesson_id: LESSON,
    recording_id: state === "off" ? null : "88888888-8888-4888-8888-888888888888",
    state,
    notice_active: state === "recording",
    quarantined: state === "quarantined",
    consent: { state: consent, authorization_id: null, granted_at: null, withdrawn_at: null },
  };
}

describe("US-72.4 host recording controls", () => {
  beforeEach(() => {
    vi.mocked(backendApi.post).mockReset();
  });

  it("US-72.4: recording is off by default and no notice is shown", () => {
    render(<RecordingControls lessonId={LESSON} />);
    expect(screen.getAllByText("Recording is off").length).toBeGreaterThan(0);
    expect(screen.queryByTestId("recording-notice")).toBeNull();
    expect(screen.getByRole("button", { name: /stop recording/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /emergency stop/i })).toBeEnabled();
  });

  it("BP-BLUEPRINT-0666-AC-001: Start a recording without a lawful-purpose grant or after withdrawal", async () => {
    vi.mocked(backendApi.post).mockRejectedValueOnce({
      response: { status: 403, data: { code: "LMS.VIDEO.RECORDING_NOT_AUTHORIZED", details: { missing: ["lawful_basis"] } } },
    });
    render(<RecordingControls lessonId={LESSON} />);
    fireEvent.click(screen.getByRole("button", { name: /start recording/i }));
    await waitFor(() => expect(screen.getAllByText("Recording is not available for this lesson.").length).toBeGreaterThan(0));
    expect(screen.getByText("No current lawful-purpose or consent grant")).toBeInTheDocument();
    expect(screen.queryByTestId("recording-notice")).toBeNull();
    const [url, body, config] = vi.mocked(backendApi.post).mock.calls[0] as [string, { intent_id: string }, { headers: Record<string, string> }];
    expect(url).toBe(`/lms/lessons/${LESSON}/recording/start`);
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);
  });

  it("US-72.4: an active recording shows a persistent notice and announces it; withdrawal stops it", async () => {
    vi.mocked(backendApi.post)
      .mockResolvedValueOnce({ data: view("recording", "granted") } as never)
      .mockResolvedValueOnce({ data: view("emergency_stopped", "withdrawn") } as never);
    render(<RecordingControls lessonId={LESSON} />);
    fireEvent.click(screen.getByRole("button", { name: /start recording/i }));
    await waitFor(() => expect(screen.getByTestId("recording-notice")).toBeInTheDocument());
    expect(screen.getByRole("status")).toHaveTextContent("Recording in progress");
    fireEvent.click(screen.getByRole("button", { name: /withdraw consent/i }));
    await waitFor(() => expect(screen.queryByTestId("recording-notice")).toBeNull());
    expect(screen.getByRole("status")).toHaveTextContent("Recording emergency-stopped");
    expect(screen.getByText("Consent withdrawn")).toBeInTheDocument();
  });

  it("US-72.4: the emergency stop sends a reason and shows quarantine without exposing a location", async () => {
    vi.mocked(backendApi.post).mockResolvedValueOnce({ data: view("quarantined", "granted") } as never);
    render(<RecordingControls lessonId={LESSON} />);
    fireEvent.click(screen.getByRole("button", { name: /emergency stop/i }));
    await waitFor(() => expect(screen.getByText(/stays in quarantine/i)).toBeInTheDocument());
    const [, body] = vi.mocked(backendApi.post).mock.calls[0] as [string, { reason: string }];
    expect(body.reason.length).toBeGreaterThan(0);
    expect(document.body.innerHTML).not.toMatch(/https?:\/\//);
  });
});
