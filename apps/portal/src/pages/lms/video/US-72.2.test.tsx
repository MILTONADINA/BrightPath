/**
 * US-72.2 portal behaviour (written, not run: owner order 2026-11-10).
 * Schedule screen: "creating the meeting - do not schedule again" pending
 * state, retries reuse one intent, one reconciled meeting. Join screen: a
 * single "Join lesson" action, no copyable link, a non-video alternative.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, fireEvent, waitFor, screen } from "@testing-library/react";
import { backendApi } from "@/lib/api/backendApi";
import ScheduleLiveLesson from "./ScheduleLiveLesson";
import JoinLiveLesson from "./JoinLiveLesson";

vi.mock("@/lib/api/backendApi", () => ({ backendApi: { post: vi.fn(), get: vi.fn() } }));

const lesson = (meeting_state: string) => ({
  id: "lesson-1", class_id: "c", subject_id: "s", lesson_version: 1, status: "scheduled",
  starts_at: "2026-11-20T06:00:00.000Z", ends_at: "2026-11-20T06:40:00.000Z", school_timezone: "Africa/Nairobi",
  local_date: "2026-11-20", local_start_time: "09:00", local_end_time: "09:40",
  meeting_state, audience_size: 30, created_at: "2026-11-12T00:00:00.000Z",
});

function fillSchedule() {
  fireEvent.change(screen.getByLabelText(/Date/), { target: { value: "2026-11-20" } });
  fireEvent.change(screen.getByLabelText(/Starts/), { target: { value: "09:00" } });
  fireEvent.change(screen.getByLabelText(/Ends/), { target: { value: "09:40" } });
}

describe("US-72.2 Schedule one lesson room and hand out private joins", () => {
  beforeEach(() => vi.mocked(backendApi.post).mockReset());

  it("US-72.2: a lost room-creation response shows 'do not schedule again' and the retry reuses one intent", async () => {
    const post = vi.mocked(backendApi.post);
    post.mockResolvedValueOnce({ data: lesson("creating") }).mockResolvedValueOnce({ data: lesson("ready") });
    render(<ScheduleLiveLesson classId="c" subjectId="s" label="Grade 7 Maths" schoolTimezone="Africa/Nairobi" />);
    fillSchedule();
    fireEvent.click(screen.getByTestId("schedule-submit"));
    await waitFor(() => expect(screen.getByTestId("lesson-creating")).toHaveTextContent(/do not schedule again/i));
    fireEvent.click(screen.getByTestId("schedule-submit"));
    await waitFor(() => expect(screen.getByTestId("lesson-ready")).toHaveTextContent(/One meeting is ready/));
    const [first, second] = post.mock.calls;
    expect(first[0]).toBe("/lms/lessons");
    expect((first[1] as { intent_id: string }).intent_id).toBe((second[1] as { intent_id: string }).intent_id);
    expect((first[2] as { headers: Record<string, string> }).headers["Idempotency-Key"]).toBe(
      (second[2] as { headers: Record<string, string> }).headers["Idempotency-Key"],
    );
    expect(screen.getByTestId("schedule-submit")).toBeDisabled();
  });

  it("US-72.2: a stale teacher sees a neutral denial", async () => {
    vi.mocked(backendApi.post).mockRejectedValueOnce({ response: { data: { code: "AUTH.ROLE.INSUFFICIENT" } } });
    render(<ScheduleLiveLesson classId="c" subjectId="s" label="Grade 7 Maths" schoolTimezone="Africa/Nairobi" />);
    fillSchedule();
    fireEvent.click(screen.getByTestId("schedule-submit"));
    await waitFor(() => expect(screen.getByTestId("lesson-error")).toHaveTextContent(/cannot schedule/));
  });

  it("US-72.2: join is one action, each press a fresh personal handoff, never a visible link", async () => {
    const post = vi.mocked(backendApi.post);
    const handoff = { lesson_id: "lesson-1", handoff_token: "sbx_hof_secret", expires_at: "2026-11-20T06:05:00Z", single_use: true };
    post.mockResolvedValue({ data: handoff });
    const onHandoff = vi.fn();
    const { container } = render(
      <JoinLiveLesson lessonId="lesson-1" title="Grade 7 Maths" alternativeHref="/lms/notes/1" onHandoff={onHandoff} />,
    );
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByTestId("non-video-alternative")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("join-lesson"));
    await waitFor(() => expect(onHandoff).toHaveBeenCalledWith(handoff));
    fireEvent.click(screen.getByTestId("join-lesson"));
    await waitFor(() => expect(onHandoff).toHaveBeenCalledTimes(2));
    expect((post.mock.calls[0][1] as { intent_id: string }).intent_id).not.toBe(
      (post.mock.calls[1][1] as { intent_id: string }).intent_id,
    );
    expect(container.textContent).not.toContain("sbx_hof_secret");
  });

  it("US-72.2: a non-member is denied and still offered the non-video alternative", async () => {
    vi.mocked(backendApi.post).mockRejectedValueOnce({ response: { data: { code: "JOIN_DENIED" } } });
    render(<JoinLiveLesson lessonId="lesson-1" title="Grade 7 Maths" alternativeHref="/lms/notes/1" onHandoff={vi.fn()} />);
    fireEvent.click(screen.getByTestId("join-lesson"));
    await waitFor(() => expect(screen.getByTestId("join-error")).toHaveTextContent(/cannot join/));
    expect(screen.getByText(/lesson notes or transcript/)).toBeInTheDocument();
  });
});
