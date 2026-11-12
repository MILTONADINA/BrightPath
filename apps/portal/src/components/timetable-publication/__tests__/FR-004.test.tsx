/**
 * FR-004 (BP-BLUEPRINT-0515-001): an exception drafted before the offering or
 * accommodation policy changed is refused as stale (TIMETABLE.POLICY_STALE) and
 * exposed as a CONFLICT to the reviewer; a client calendar edit grants nothing and
 * the current schedule is preserved.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const get = vi.fn();
const post = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ profile: { id: "u1", tenant_id: "t1" } }) }));

import { ExceptionForm } from "../ExceptionForm";
import { ExceptionsDrawer } from "../ExceptionsDrawer";
import { classifyTimetableFailure } from "@/hooks/useTimetablePublication";
import { httpError, page, renderWithClient, UUID, version } from "./publication-test-utils";

async function fillAndSubmit() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/First slot number/), "1");
  await user.type(screen.getByLabelText(/Second slot number/), "2");
  await user.type(screen.getByLabelText(/Cohort the slots overlap on/), UUID.cohort);
  await user.type(screen.getByLabelText(/Reviewer's reason/), "Shared lab");
  await user.type(screen.getByLabelText(/Exact offering versions/), UUID.offeringA);
  await user.type(screen.getByLabelText(/Accommodation policy version/), "2");
  fireEvent.change(screen.getByLabelText(/Expires \(/), { target: { value: "2027-02-01T08:00" } });
  await user.click(screen.getByRole("button", { name: /Submit for server review/ }));
  return user;
}

describe("FR-004 stale exception is a conflict for the reviewer", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it("shows TIMETABLE.POLICY_STALE as a conflict, grants nothing and names the current policy version", async () => {
    post.mockRejectedValue(
      httpError(409, "TIMETABLE.POLICY_STALE", {
        current_policy_version_id: "p9",
        current_accommodation_version: 3,
      }),
    );
    renderWithClient(<ExceptionForm draftId={UUID.draft} timezone="Africa/Nairobi" />);
    await fillAndSubmit();

    expect(await screen.findByText("Conflict: the policy changed")).toBeInTheDocument();
    expect(screen.getByText(/Nothing was recorded and the current schedule is unchanged/)).toBeInTheDocument();
    expect(screen.getByText(/current accommodation policy is version 3/)).toBeInTheDocument();
    expect(screen.queryByText(/The server recorded the exception/)).not.toBeInTheDocument();
  });

  it("a stale refusal is definite: the next deliberate attempt uses a fresh intent", async () => {
    post.mockRejectedValueOnce(httpError(409, "TIMETABLE.POLICY_STALE", { current_accommodation_version: 3 }));
    renderWithClient(<ExceptionForm draftId={UUID.draft} timezone="Africa/Nairobi" />);
    const user = await fillAndSubmit();
    await screen.findByText("Conflict: the policy changed");

    post.mockRejectedValueOnce(httpError(409, "TIMETABLE.POLICY_STALE", { current_accommodation_version: 3 }));
    await user.click(screen.getByRole("button", { name: /Submit for server review/ }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1].intent_id).not.toBe(post.mock.calls[0][1].intent_id);
    // The form stayed editable: the reviewer must review again, nothing is auto-applied.
    expect(screen.getByLabelText(/Accommodation policy version/)).not.toBeDisabled();
  });

  it("lists a server-stale exception as a conflict, never as active", async () => {
    get.mockResolvedValue(
      page([
        {
          id: "e1", reviewer_id: UUID.reviewer, reason: "Shared lab",
          offering_versions: [UUID.offeringA], expires_at: "2027-02-01T05:00:00.000Z",
          status: "stale", slot_no_a: 1, slot_no_b: 2,
        },
      ]),
    );
    renderWithClient(
      <ExceptionsDrawer open version={version({ id: UUID.draft, state: "draft", version_no: 5 })}
        timezone="Africa/Nairobi" onClose={() => undefined} />,
    );
    expect(await screen.findByText("Stale - needs review")).toBeInTheDocument();
    expect(screen.getByText(/does not excuse the clash\. The current schedule is preserved/)).toBeInTheDocument();
    expect(screen.queryByText("Active")).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(`/timetables/versions/${UUID.draft}/exceptions`, {
      params: { limit: 25 },
    });
  });

  it("classifies POLICY_STALE as a definite refusal, not an unknown outcome", () => {
    const failure = classifyTimetableFailure(httpError(409, "TIMETABLE.POLICY_STALE"));
    expect(failure.kind).toBe("refused");
    expect(failure.code).toBe("TIMETABLE.POLICY_STALE");
  });
});
