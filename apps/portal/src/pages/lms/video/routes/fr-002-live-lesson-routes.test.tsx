/**
 * FR-002 / US-72.2 teacher route behaviour (written, not run: owner order
 * 2026-11-10). The routed pages mount the schedule and join screens with ids
 * from the URL, always show the non-video alternative, and render denied or
 * unknown targets as one neutral state that leaks nothing.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ReactElement } from "react";
import { backendApi } from "@/lib/api/backendApi";
import LiveLessonSchedulePage from "./LiveLessonSchedulePage";
import LiveLessonJoinPage from "./LiveLessonJoinPage";
import LiveLessonsPage from "./LiveLessonsPage";
import { LIVE_LESSON_ROUTES } from "./liveLessonRouteIds";

vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

const tenantConfig = vi.hoisted(() => ({
  value: {
    config: { id: "cfg" } as unknown,
    locale: { timezone: "Africa/Nairobi" },
    isLoading: false,
    isError: false,
    refetch: () => Promise.resolve(),
  },
}));
vi.mock("@/hooks/useTenantConfig", () => ({ useTenantConfig: () => tenantConfig.value }));

const CLASS_ID = "11111111-1111-4111-8111-111111111111";
const SUBJECT_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_CLASS = "44444444-4444-4444-8444-444444444444";
const LESSON_ID = "33333333-3333-4333-8333-333333333333";

const myClasses = [
  { class_id: CLASS_ID, class_name: "Grade 7 East", subject_id: SUBJECT_ID, subject_name: "Mathematics" },
];

function renderAt(path: string, routePath: string, page: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={routePath} element={page} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function mockGet(routes: Record<string, unknown>) {
  vi.mocked(backendApi.get).mockImplementation((url: string) => {
    if (url in routes) {
      const value = routes[url];
      return value instanceof Error || (value as { response?: unknown })?.response
        ? Promise.reject(value)
        : Promise.resolve({ data: value });
    }
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

describe("FR-002 teacher live-lesson routes", () => {
  beforeEach(() => {
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.post).mockReset();
    tenantConfig.value = { ...tenantConfig.value, config: { id: "cfg" }, isLoading: false, isError: false };
  });

  it("US-72.2: the schedule route mounts the schedule screen with the server label and school time zone", async () => {
    mockGet({ "/teacher/my-classes": myClasses });
    renderAt(`/teacher/lms/live-lessons/schedule/${CLASS_ID}/${SUBJECT_ID}`, LIVE_LESSON_ROUTES.schedule, <LiveLessonSchedulePage />);
    await screen.findByTestId("schedule-submit");
    expect(screen.getByText(/Grade 7 East - Mathematics/)).toBeInTheDocument();
    expect(screen.getByText(/Africa\/Nairobi/)).toBeInTheDocument();
    expect(screen.getByTestId("route-non-video-alternative")).toBeInTheDocument();
  });

  it("FR-002: scheduling posts the URL ids to NestJS with one intent and an Idempotency-Key", async () => {
    mockGet({ "/teacher/my-classes": myClasses });
    vi.mocked(backendApi.post).mockResolvedValueOnce({
      data: {
        id: LESSON_ID, class_id: CLASS_ID, subject_id: SUBJECT_ID, lesson_version: 1, status: "scheduled",
        starts_at: "2026-11-20T06:00:00.000Z", ends_at: "2026-11-20T06:40:00.000Z", school_timezone: "Africa/Nairobi",
        local_date: "2026-11-20", local_start_time: "09:00", local_end_time: "09:40",
        meeting_state: "ready", audience_size: 30, created_at: "2026-11-12T00:00:00.000Z",
      },
    });
    renderAt(`/teacher/lms/live-lessons/schedule/${CLASS_ID}/${SUBJECT_ID}`, LIVE_LESSON_ROUTES.schedule, <LiveLessonSchedulePage />);
    await screen.findByTestId("schedule-submit");
    fireEvent.change(screen.getByLabelText(/Date/), { target: { value: "2026-11-20" } });
    fireEvent.change(screen.getByLabelText(/Starts/), { target: { value: "09:00" } });
    fireEvent.change(screen.getByLabelText(/Ends/), { target: { value: "09:40" } });
    fireEvent.click(screen.getByTestId("schedule-submit"));
    await screen.findByTestId("lesson-ready");
    const [url, body, config] = vi.mocked(backendApi.post).mock.calls[0] as [
      string,
      { class_id: string; subject_id: string; intent_id: string },
      { headers: Record<string, string> },
    ];
    expect(url).toBe("/lms/lessons");
    expect(body.class_id).toBe(CLASS_ID);
    expect(body.subject_id).toBe(SUBJECT_ID);
    expect(body.intent_id).toBeTruthy();
    expect(config.headers["Idempotency-Key"]).toBeTruthy();
  });

  it("BP-BLUEPRINT-0664-AC-001: a class the teacher does not teach gets the same neutral denial as a malformed id, with no provider call", async () => {
    mockGet({ "/teacher/my-classes": myClasses });
    const first = renderAt(
      `/teacher/lms/live-lessons/schedule/${OTHER_CLASS}/${SUBJECT_ID}`,
      LIVE_LESSON_ROUTES.schedule,
      <LiveLessonSchedulePage />,
    );
    const denied = (await screen.findByTestId("live-lesson-not-available")).textContent;
    expect(screen.queryByTestId("schedule-submit")).toBeNull();
    expect(screen.queryByText(/Grade 7 East/)).toBeNull();
    expect(screen.getByTestId("route-non-video-alternative")).toBeInTheDocument();
    first.unmount();

    vi.mocked(backendApi.get).mockClear();
    renderAt("/teacher/lms/live-lessons/schedule/not-a-uuid/also-bad", LIVE_LESSON_ROUTES.schedule, <LiveLessonSchedulePage />);
    expect(screen.getByTestId("live-lesson-not-available").textContent).toBe(denied);
    expect(backendApi.get).not.toHaveBeenCalled();
    expect(backendApi.post).not.toHaveBeenCalled();
  });

  it("FR-002: without the school time zone the schedule screen is not offered", async () => {
    mockGet({ "/teacher/my-classes": myClasses });
    tenantConfig.value = { ...tenantConfig.value, config: null, isError: true };
    renderAt(`/teacher/lms/live-lessons/schedule/${CLASS_ID}/${SUBJECT_ID}`, LIVE_LESSON_ROUTES.schedule, <LiveLessonSchedulePage />);
    await screen.findByTestId("live-lesson-error");
    expect(screen.queryByTestId("schedule-submit")).toBeNull();
  });

  it("US-72.2: the join route mounts one Join action, never renders the handoff, and keeps the notes alternative", async () => {
    vi.mocked(backendApi.post).mockResolvedValueOnce({
      data: { lesson_id: LESSON_ID, handoff_token: "sbx_hof_secret", expires_at: "2026-11-20T06:05:00Z", single_use: true },
    });
    const { container } = renderAt(`/teacher/lms/live-lessons/${LESSON_ID}/join`, LIVE_LESSON_ROUTES.join, <LiveLessonJoinPage />);
    expect(screen.getAllByRole("button", { name: /join lesson/i })).toHaveLength(1);
    expect(screen.getByTestId("non-video-alternative")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("join-lesson"));
    await screen.findByTestId("join-launcher-unavailable");
    expect(vi.mocked(backendApi.post).mock.calls[0][0]).toBe(`/lms/lessons/${LESSON_ID}/join`);
    expect(container.innerHTML).not.toContain("sbx_hof_secret");
  });

  it("FR-002: a denied join shows the neutral message and no lesson detail", async () => {
    vi.mocked(backendApi.post).mockRejectedValueOnce({ response: { status: 403, data: { code: "LMS.VIDEO.JOIN_DENIED" } } });
    renderAt(`/teacher/lms/live-lessons/${LESSON_ID}/join`, LIVE_LESSON_ROUTES.join, <LiveLessonJoinPage />);
    fireEvent.click(screen.getByTestId("join-lesson"));
    await waitFor(() => expect(screen.getByTestId("join-error")).toHaveTextContent(/cannot join this lesson/i));
    expect(screen.queryByTestId("join-launcher-unavailable")).toBeNull();
    expect(screen.getByTestId("route-non-video-alternative")).toBeInTheDocument();
  });

  it("FR-002: a malformed lesson id never reaches the network", () => {
    renderAt("/teacher/lms/live-lessons/abc/join", LIVE_LESSON_ROUTES.join, <LiveLessonJoinPage />);
    expect(screen.getByTestId("live-lesson-not-available")).toHaveTextContent("This lesson is not available.");
    expect(screen.queryByTestId("join-lesson")).toBeNull();
    expect(backendApi.post).not.toHaveBeenCalled();
  });

  it("FR-002: the hub shows the empty state and links each class to its schedule route", async () => {
    mockGet({
      "/lms/lessons": { data: [], meta: { limit: 25, total: 0, hasMore: false, nextCursor: null } },
      "/teacher/my-classes": myClasses,
    });
    renderAt(LIVE_LESSON_ROUTES.list, LIVE_LESSON_ROUTES.list, <LiveLessonsPage />);
    await screen.findByTestId("live-lessons-empty");
    const link = await screen.findByRole("link", { name: "Schedule" });
    expect(link).toHaveAttribute("href", `/teacher/lms/live-lessons/schedule/${CLASS_ID}/${SUBJECT_ID}`);
    const params = vi.mocked(backendApi.get).mock.calls.find(([u]) => u === "/lms/lessons")?.[1] as { params: { limit: number } };
    expect(params.params.limit).toBeLessThanOrEqual(100);
  });

  it("FR-002: when the release profile lists no video operation the hub shows not-available, not an error", async () => {
    mockGet({
      "/lms/lessons": { response: { status: 503, data: { code: "RELEASE_AUTHORITY_UNAVAILABLE" } } },
      "/teacher/my-classes": [],
    });
    renderAt(LIVE_LESSON_ROUTES.list, LIVE_LESSON_ROUTES.list, <LiveLessonsPage />);
    expect(await screen.findByTestId("live-lesson-not-available")).toHaveTextContent(/not available for your school/i);
    expect(screen.queryByTestId("live-lessons-list")).toBeNull();
  });
});
