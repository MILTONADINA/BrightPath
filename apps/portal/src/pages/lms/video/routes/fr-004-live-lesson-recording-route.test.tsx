/**
 * FR-004 / US-72.4 teacher recording route behaviour (written, not run: owner
 * order 2026-11-10). The routed page mounts the host recording controls for
 * the lesson in the URL: off by default, server-decided transitions, a live
 * region announcing state, the emergency stop, and the non-video alternative.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { backendApi } from "@/lib/api/backendApi";
import LiveLessonRecordingPage from "./LiveLessonRecordingPage";
import { LIVE_LESSON_ROUTES } from "./liveLessonRouteIds";

vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

const LESSON_ID = "33333333-3333-4333-8333-333333333333";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={LIVE_LESSON_ROUTES.recording} element={<LiveLessonRecordingPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

function view(state: string, consent: string) {
  return {
    lesson_id: LESSON_ID,
    recording_id: state === "off" ? null : "88888888-8888-4888-8888-888888888888",
    state,
    notice_active: state === "recording",
    quarantined: state === "quarantined",
    consent: { state: consent, authorization_id: null, granted_at: null, withdrawn_at: null },
  };
}

describe("FR-004 / US-72.4 teacher recording route", () => {
  beforeEach(() => {
    vi.mocked(backendApi.post).mockReset();
    vi.mocked(backendApi.get).mockReset();
  });

  it("US-72.4: the route mounts the controls off by default with the notes alternative and no network call", () => {
    renderAt(`/teacher/lms/live-lessons/${LESSON_ID}/recording`);
    expect(screen.getAllByText("Recording is off").length).toBeGreaterThan(0);
    expect(screen.queryByTestId("recording-notice")).toBeNull();
    expect(screen.getByRole("button", { name: /emergency stop/i })).toBeEnabled();
    expect(screen.getByTestId("route-non-video-alternative")).toBeInTheDocument();
    expect(backendApi.post).not.toHaveBeenCalled();
  });

  it("FR-004: start posts to the URL lesson with an intent and announces the server state in a live region", async () => {
    vi.mocked(backendApi.post).mockResolvedValueOnce({ data: view("recording", "granted") });
    renderAt(`/teacher/lms/live-lessons/${LESSON_ID}/recording`);
    fireEvent.click(screen.getByRole("button", { name: /start recording/i }));
    await screen.findByTestId("recording-notice");
    const [url, body, config] = vi.mocked(backendApi.post).mock.calls[0] as [
      string,
      { intent_id: string },
      { headers: Record<string, string> },
    ];
    expect(url).toBe(`/lms/lessons/${LESSON_ID}/recording/start`);
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);
    const live = screen.getByRole("status");
    expect(live).toHaveAttribute("aria-live", "assertive");
    expect(live).toHaveTextContent("Recording in progress");
  });

  it("BP-BLUEPRINT-0666-AC-001: a refused start keeps recording off and names the missing requirement", async () => {
    vi.mocked(backendApi.post).mockRejectedValueOnce({
      response: {
        status: 403,
        data: { code: "LMS.VIDEO.RECORDING_NOT_AUTHORIZED", details: { missing: ["caption_or_transcript"] } },
      },
    });
    renderAt(`/teacher/lms/live-lessons/${LESSON_ID}/recording`);
    fireEvent.click(screen.getByRole("button", { name: /start recording/i }));
    await waitFor(() => expect(screen.getByText("No captions or transcript provision")).toBeInTheDocument());
    expect(screen.queryByTestId("recording-notice")).toBeNull();
  });

  it("US-72.4: emergency stop reaches the server and the notice clears", async () => {
    vi.mocked(backendApi.post)
      .mockResolvedValueOnce({ data: view("recording", "granted") })
      .mockResolvedValueOnce({ data: view("emergency_stopped", "granted") });
    renderAt(`/teacher/lms/live-lessons/${LESSON_ID}/recording`);
    fireEvent.click(screen.getByRole("button", { name: /start recording/i }));
    await screen.findByTestId("recording-notice");
    fireEvent.click(screen.getByRole("button", { name: /emergency stop/i }));
    await waitFor(() => expect(screen.queryByTestId("recording-notice")).toBeNull());
    expect(vi.mocked(backendApi.post).mock.calls[1][0]).toBe(`/lms/lessons/${LESSON_ID}/recording/emergency-stop`);
  });

  it("FR-004: a malformed lesson id shows the neutral state and never mounts the controls", () => {
    renderAt("/teacher/lms/live-lessons/not-a-lesson/recording");
    expect(screen.getByTestId("live-lesson-not-available")).toHaveTextContent("This lesson is not available.");
    expect(screen.queryByRole("button", { name: /start recording/i })).toBeNull();
    expect(backendApi.post).not.toHaveBeenCalled();
  });
});
