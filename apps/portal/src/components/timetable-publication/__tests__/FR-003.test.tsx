/**
 * FR-003 (BP-BLUEPRINT-0515-001): NestJS evaluates collisions; an approved overlap
 * is recorded as a reasoned exception (reviewer, reason, offering versions,
 * expiry). The portal only sends the reviewer's request and shows what the server
 * recorded; it never marks an exception granted on its own.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const get = vi.fn();
const post = vi.fn();
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a) } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ profile: { id: "u1", tenant_id: "t1" } }) }));

import { ExceptionForm } from "../ExceptionForm";
import { buildExceptionPayload } from "@/hooks/useTimetablePublication";
import { httpError, renderWithClient, UUID } from "./publication-test-utils";

async function fill() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/First slot number/), "3");
  await user.type(screen.getByLabelText(/Second slot number/), "7");
  await user.type(screen.getByLabelText(/Cohort the slots overlap on/), UUID.cohort);
  await user.type(screen.getByLabelText(/Reviewer's reason/), "Accessible room only available then");
  await user.type(screen.getByLabelText(/Exact offering versions/), `${UUID.offeringA}, ${UUID.offeringB}`);
  await user.type(screen.getByLabelText(/Accommodation policy version/), "4");
  fireEvent.change(screen.getByLabelText(/Expires \(Africa\/Nairobi\)/), { target: { value: "2027-01-31T09:00" } });
  return user;
}

describe("FR-003 reasoned clash exception is recorded by the server", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it("sends reviewer reason, exact offering versions, accommodation version and school-time expiry with one intent", async () => {
    post.mockResolvedValue({
      data: {
        id: "e1", version_id: UUID.draft, slot_no_a: 3, slot_no_b: 7, cohort_id: UUID.cohort,
        reviewer_id: UUID.reviewer, policy_version_id: "p1", accommodation_version: 4,
        expires_at: "2027-01-31T06:00:00.000Z",
      },
    });
    renderWithClient(<ExceptionForm draftId={UUID.draft} timezone="Africa/Nairobi" />);
    const user = await fill();
    await user.click(screen.getByRole("button", { name: /Submit for server review/ }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe(`/timetables/versions/${UUID.draft}/exceptions`);
    expect(body).toEqual({
      intent_id: expect.any(String),
      slot_no_a: 3,
      slot_no_b: 7,
      cohort_id: UUID.cohort,
      reason: "Accessible room only available then",
      offering_version_ids: [UUID.offeringA, UUID.offeringB],
      accommodation_version: 4,
      expires_at: "2027-01-31T06:00:00.000Z",
    });
    expect(config.headers["Idempotency-Key"]).toBe(body.intent_id);
    // The client sends no approval, reviewer identity or decision of its own.
    expect(body).not.toHaveProperty("approved");
    expect(body).not.toHaveProperty("granted");
    expect(body).not.toHaveProperty("reviewer_id");
    expect(await screen.findByText(/The server recorded the exception for slots 3 and 7/)).toBeInTheDocument();
  });

  it("shows no recorded exception when the server rejects the overlap as unauthorized", async () => {
    post.mockRejectedValue(
      httpError(422, "TIMETABLE.VALIDATION_FAILED", { errors: [{ type: "exceptions_not_allowed" }] }),
    );
    renderWithClient(<ExceptionForm draftId={UUID.draft} timezone="Africa/Nairobi" />);
    const user = await fill();
    await user.click(screen.getByRole("button", { name: /Submit for server review/ }));

    expect(await screen.findByText(/does not allow clash exceptions/)).toBeInTheDocument();
    expect(screen.queryByText(/The server recorded the exception/)).not.toBeInTheDocument();
  });

  it("refuses to build a request without a reason, offering versions or ordered slots", () => {
    const base = {
      draftId: UUID.draft, slotNoA: "3", slotNoB: "7", cohortId: UUID.cohort, reason: "r",
      offeringVersionIds: UUID.offeringA, accommodationVersion: "1", expiresLocal: "2027-01-31T09:00",
      timezone: "Africa/Nairobi",
    };
    expect(buildExceptionPayload({ ...base, reason: "  " })).toMatchObject({ ok: false, field: "reason" });
    expect(buildExceptionPayload({ ...base, offeringVersionIds: "" })).toMatchObject({ ok: false, field: "offeringVersionIds" });
    expect(buildExceptionPayload({ ...base, slotNoB: "2" })).toMatchObject({ ok: false, field: "slotNoB" });
    expect(buildExceptionPayload({ ...base, timezone: "" })).toMatchObject({ ok: false, field: "expiresLocal" });
    expect(buildExceptionPayload(base)).toMatchObject({ ok: true });
  });
});
