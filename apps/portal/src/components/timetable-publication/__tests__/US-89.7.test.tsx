/**
 * US-89.7 (BP-TIMETABLE-WITHDRAW-AC-001, BP-BLUEPRINT-0173-R04-AC-001,
 * BP-BLUEPRINT-0513-R04-AC-001), portal surface: withdraw at an explicit effective
 * time in the SCHOOL timezone with notice, reason and base_version; the same
 * intent_id is reused when the outcome is unknown; the draft is kept; supersede
 * offers no path that bypasses validated publication.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const get = vi.fn();
const post = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ profile: { id: "u1", tenant_id: "t1" } }) }));

import { WithdrawDialog } from "../WithdrawDialog";
import { VersionsList } from "../VersionsList";
import {
  freshIntentState,
  nextIntentState,
  schoolLocalToIso,
  classifyTimetableFailure,
} from "@/hooks/useTimetablePublication";
import { httpError, networkError, renderWithClient, UUID, version } from "./publication-test-utils";

const published = version({ id: UUID.published, version_no: 7, state: "published", pointer_version: 12 });

function openDialog(onRequestSupersede?: () => void) {
  return renderWithClient(
    <WithdrawDialog open version={published} baseVersion={12} timezone="Africa/Nairobi"
      onClose={() => undefined} onRequestSupersede={onRequestSupersede} />,
  );
}

async function fill() {
  const user = userEvent.setup();
  fireEvent.change(screen.getByLabelText(/Effective time \(Africa\/Nairobi\)/), {
    target: { value: "2026-11-20T09:00" },
  });
  await user.type(screen.getByLabelText(/Notice to students and staff/), "Use the corrected timetable");
  await user.type(screen.getByLabelText(/^Reason/), "Wrong venue published");
  return user;
}

const withdrawal = {
  fact_id: "f1", version_id: UUID.published, kind: "withdraw", effective_at: "2026-11-20T06:00:00.000Z",
  notice_message: "Use the corrected timetable", reason: "Wrong venue published", applied: false, draft_retained: true,
};

describe("US-89.7 withdraw or supersede with effective time and notice", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it("sends the school-local effective time as an instant, with notice, reason and the observed pointer version", async () => {
    post.mockResolvedValue({ data: withdrawal });
    openDialog();
    const user = await fill();
    await user.click(screen.getByRole("button", { name: "Withdraw" }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe(`/timetables/versions/${UUID.published}/withdraw`);
    expect(body).toEqual({
      intent_id: expect.any(String),
      base_version: 12,
      effective_at: "2026-11-20T06:00:00.000Z",
      notice_message: "Use the corrected timetable",
      reason: "Wrong venue published",
    });
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);
    expect(await screen.findByText(/The draft is kept\./)).toBeInTheDocument();
    expect(screen.getByText(/takes effect 20 Nov 2026, 09:00 \(Africa\/Nairobi\)/)).toBeInTheDocument();
  });

  it("reuses the same intent_id and identical payload when the outcome is unknown", async () => {
    post.mockRejectedValueOnce(networkError());
    openDialog();
    const user = await fill();
    await user.click(screen.getByRole("button", { name: "Withdraw" }));

    expect(await screen.findByText("Status unknown")).toBeInTheDocument();
    // The payload is frozen so the retry is the same request.
    expect(screen.getByLabelText(/^Reason/)).toBeDisabled();

    post.mockResolvedValueOnce({ data: withdrawal });
    await user.click(screen.getAllByRole("button", { name: "Retry the same request" })[0]);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1]).toEqual(post.mock.calls[0][1]);
    expect(post.mock.calls[1][2].headers["Idempotency-Key"]).toBe(post.mock.calls[0][2].headers["Idempotency-Key"]);
    expect(await screen.findByText(/The draft is kept\./)).toBeInTheDocument();
  });

  it("a definite refusal (notice too short) leaves the form editable and the next attempt uses a fresh intent", async () => {
    post.mockRejectedValueOnce(
      httpError(422, "TIMETABLE.VALIDATION_FAILED", { errors: [{ type: "notice_too_short" }] }),
    );
    openDialog();
    const user = await fill();
    await user.click(screen.getByRole("button", { name: "Withdraw" }));
    expect(await screen.findByText(/earlier than the school's notice period allows/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Reason/)).not.toBeDisabled();

    post.mockResolvedValueOnce({ data: withdrawal });
    fireEvent.change(screen.getByLabelText(/Effective time/), { target: { value: "2026-11-27T09:00" } });
    await user.click(screen.getByRole("button", { name: "Withdraw" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1].intent_id).not.toBe(post.mock.calls[0][1].intent_id);
  });

  it("supersede cannot bypass validated publication: it sends nothing and points to the draft editor", async () => {
    const onRequestSupersede = vi.fn();
    openDialog(onRequestSupersede);
    const user = userEvent.setup();
    await user.click(screen.getByLabelText("Supersede"));
    expect(screen.getByText(/Supersede cannot\s+skip validation/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Withdraw" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Open drafts to validate and publish/ }));
    expect(onRequestSupersede).toHaveBeenCalledTimes(1);
    expect(post).not.toHaveBeenCalled();
  });

  it("uses the server's CURRENT pointer version as base_version, never the row's drafted-against base", async () => {
    get.mockImplementation(async (url: string) => {
      if (url === "/timetables/current") {
        return { data: { version: { id: UUID.published, version_no: 7, school_timezone: "Africa/Lagos" }, resync: { required: false, reason: null, pointer_version: 9 } } };
      }
      return {
        data: {
          data: [
            { id: UUID.published, name: "T1", period_id: UUID.period, version_no: 7, state: "published", published_at: "2026-10-01T06:00:00.000Z", withdrawn_at: null, supersedes: null, base_version: 3, created_at: "2026-09-30T06:00:00.000Z" },
            { id: UUID.draft, name: "T1 corrections", period_id: UUID.period, version_no: null, state: "draft", published_at: null, withdrawn_at: null, supersedes: null, base_version: 9, created_at: "2026-10-05T06:00:00.000Z" },
          ],
          meta: { limit: 25, hasMore: false, nextCursor: null },
        },
      };
    });
    renderWithClient(
      <VersionsList periodId={UUID.period} timezone="Africa/Nairobi" selectedVersionId={null}
        onSelectVersion={() => undefined} onOpenExceptions={() => undefined} />,
    );
    // The kept draft is listed as a draft and never as current.
    expect(await screen.findByText("Draft: T1 corrections")).toBeInTheDocument();
    expect(screen.getByText("Not published; never shown as current")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Withdraw or supersede Draft/ })).not.toBeInTheDocument();

    const user = userEvent.setup();
    await waitFor(() => expect(get).toHaveBeenCalledWith("/timetables/current", {
      params: { period_id: UUID.period, scope: "school", limit: 1 },
    }));
    await user.click(screen.getByRole("button", { name: "Withdraw or supersede Version 7" }));
    expect(await screen.findByText(/Based on publication version 9\./)).toBeInTheDocument();
    // The school timezone of the published version labels the picker.
    expect(screen.getByLabelText(/Effective time \(Africa\/Lagos\)/)).toBeInTheDocument();
  });

  it("refuses without a school timezone and never falls back to the browser's", () => {
    renderWithClient(
      <WithdrawDialog open version={published} baseVersion={12} timezone={null} onClose={() => undefined} />,
    );
    expect(screen.getByText(/school timezone is unknown/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Withdraw" })).toBeDisabled();
    expect(schoolLocalToIso("2026-11-20T09:00", null)).toEqual({ ok: false, reason: "no_timezone" });
  });

  it("refuses a local time that does not exist on that date in the school timezone", () => {
    expect(schoolLocalToIso("2026-03-08T02:30", "America/New_York")).toEqual({
      ok: false,
      reason: "nonexistent_local_time",
    });
    expect(schoolLocalToIso("2026-03-08T03:30", "America/New_York")).toEqual({
      ok: true,
      iso: "2026-03-08T07:30:00.000Z",
    });
  });

  it("intent transitions: ambiguous keeps, indeterminate rotates only the header key, refused rotates both", () => {
    const start = freshIntentState<string>();
    const ambiguous = nextIntentState(start, "p", { ok: false, failure: classifyTimetableFailure(networkError()) });
    expect(ambiguous).toEqual({ intentId: start.intentId, headerKey: start.headerKey, frozen: "p" });

    const spent = nextIntentState(ambiguous, "p", {
      ok: false,
      failure: classifyTimetableFailure(httpError(409, "IDEMPOTENCY_OUTCOME_INDETERMINATE")),
    });
    expect(spent.intentId).toBe(start.intentId);
    expect(spent.headerKey).not.toBe(start.headerKey);
    expect(spent.frozen).toBe("p");

    const refused = nextIntentState(start, "p", {
      ok: false,
      failure: classifyTimetableFailure(httpError(409, "TIMETABLE.NOT_PUBLISHED")),
    });
    expect(refused.intentId).not.toBe(start.intentId);
    expect(refused.frozen).toBeNull();

    const blocked = nextIntentState(start, "p", {
      ok: false,
      failure: classifyTimetableFailure(httpError(403, "TIMETABLE.CAPABILITY_DENIED")),
    });
    expect(blocked).toBe(start);
  });
});
