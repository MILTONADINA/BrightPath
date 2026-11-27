/**
 * US-89.2 (BP-BLUEPRINT-0515-AC-001): overlap with and without a valid exception,
 * and a stale exception that cannot be published. The portal surfaces exactly
 * what NestJS decided; a client calendar edit or role title grants no exception.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const get = vi.fn();
const post = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ profile: { id: "u1", tenant_id: "t1" } }) }));

import { ExceptionsDrawer } from "../ExceptionsDrawer";
import { httpError, page, renderWithClient, UUID, version } from "./publication-test-utils";

const draft = version({ id: UUID.draft, state: "validated", version_no: 6, published_at: null });
const collisions = [{ slot_no: 9, other_slot_no: 4, resource_id: UUID.cohort }];

function open() {
  return renderWithClient(
    <ExceptionsDrawer open version={draft} timezone="Africa/Nairobi" collisions={collisions}
      onClose={() => undefined} />,
  );
}

async function submitFromCollision() {
  const user = userEvent.setup();
  // Picking a listed collision only fills the form; it records nothing by itself.
  fireEvent.mouseDown(screen.getByLabelText(/Start from a listed collision/));
  await user.click(await screen.findByRole("option", { name: "Slots 9 and 4" }));
  expect(post).not.toHaveBeenCalled();
  expect(screen.getByLabelText(/First slot number/)).toHaveValue("4");
  expect(screen.getByLabelText(/Second slot number/)).toHaveValue("9");
  await user.type(screen.getByLabelText(/Reviewer's reason/), "Exam accommodation");
  await user.type(screen.getByLabelText(/Exact offering versions/), UUID.offeringA);
  await user.type(screen.getByLabelText(/Accommodation policy version/), "1");
  fireEvent.change(screen.getByLabelText(/Expires \(/), { target: { value: "2027-01-10T10:00" } });
  await user.click(screen.getByRole("button", { name: /Submit for server review/ }));
}

describe("US-89.2 collisions resolved by server policy and reasoned exceptions", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockResolvedValue(page([]));
  });

  it("overlap WITH a valid exception: the server-recorded exception is shown", async () => {
    post.mockResolvedValue({
      data: {
        id: "e1", version_id: UUID.draft, slot_no_a: 4, slot_no_b: 9, cohort_id: UUID.cohort,
        reviewer_id: UUID.reviewer, policy_version_id: "p1", accommodation_version: 1,
        expires_at: "2027-01-10T07:00:00.000Z",
      },
    });
    open();
    await submitFromCollision();
    expect(await screen.findByText(/The server recorded the exception for slots 4 and 9/)).toBeInTheDocument();
    expect(post.mock.calls[0][1]).toMatchObject({ slot_no_a: 4, slot_no_b: 9, cohort_id: UUID.cohort });
  });

  it("overlap WITHOUT a valid exception: the rejection is shown and nothing is recorded", async () => {
    post.mockRejectedValue(httpError(422, "TIMETABLE.VALIDATION_FAILED", { errors: [{ type: "no_collision" }] }));
    open();
    await submitFromCollision();
    expect(await screen.findByText("Not recorded")).toBeInTheDocument();
    expect(screen.getByText(/no overlap between these slots to excuse/)).toBeInTheDocument();
    expect(screen.queryByText(/The server recorded the exception/)).not.toBeInTheDocument();
  });

  it("a stale exception is refused and shown as a conflict; the schedule is preserved", async () => {
    post.mockRejectedValue(httpError(409, "TIMETABLE.POLICY_STALE", { current_accommodation_version: 2 }));
    open();
    await submitFromCollision();
    expect(await screen.findByText("Conflict: the policy changed")).toBeInTheDocument();
    expect(screen.getByText(/current schedule is unchanged/)).toBeInTheDocument();
  });

  it("a published version offers no way to record an exception from the client", async () => {
    renderWithClient(
      <ExceptionsDrawer open version={version({ state: "published" })} timezone="Africa/Nairobi"
        onClose={() => undefined} />,
    );
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: /Submit for server review/ })).not.toBeInTheDocument();
    expect(screen.getByText(/recorded on a draft before it is validated/)).toBeInTheDocument();
  });
});
