/**
 * P3 step 6 (US-21.8, FR-003, FR-006): create wiring. School-local dates
 * become instants in the school time zone, one intent id is reused only for
 * an unanswered retry, and a created row refreshes the learner list.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({ establishLearnerRelationship: vi.fn() }));
vi.mock("@/lib/api/identity/identity-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/identity/identity-api")>()),
  establishLearnerRelationship: api.establishLearnerRelationship,
}));

import { useCreateLearnerRelationship } from "../useCreateLearnerRelationship";
import type { RelationshipCreateValues } from "@/components/identity/RelationshipCreateForm";

const LEARNER = "44444444-4444-4444-8444-444444444444";
const values: RelationshipCreateValues = {
  partyType: "guardian",
  partyId: "55555555-5555-4555-8555-555555555555",
  purpose: "payer",
  startDate: "2026-11-23",
  endDate: "2027-07-01",
  proofRef: "proof.doc-1",
};
const created = {
  id: "33333333-3333-4333-8333-333333333333",
  learner_id: LEARNER,
  party_type: "guardian",
  party_id: values.partyId,
  purpose: "payer",
  state: "active",
  effective_from: "2026-11-22T21:00:00.000Z",
  effective_to: null,
  version: 1,
};

function setup() {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = renderHook(() => useCreateLearnerRelationship(LEARNER, "Africa/Nairobi"), { wrapper });
  return { hook, invalidate };
}

beforeEach(() => {
  api.establishLearnerRelationship.mockReset();
});

describe("useCreateLearnerRelationship", () => {
  it("sends one purpose with school-local dates as school-time-zone instants", async () => {
    api.establishLearnerRelationship.mockResolvedValueOnce(created);
    const { hook, invalidate } = setup();
    act(() => hook.result.current.submit(values));
    await waitFor(() => expect(hook.result.current.result?.kind).toBe("created"));
    const body = api.establishLearnerRelationship.mock.calls[0][0];
    expect(body).toEqual({
      intent_id: expect.any(String),
      learner_id: LEARNER,
      party_type: "guardian",
      party_id: values.partyId,
      purpose: "payer",
      effective_from: "2026-11-22T21:00:00.000Z",
      effective_to: "2027-06-30T21:00:00.000Z",
      proof_ref: "proof.doc-1",
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["identity", "learner-relationships", LEARNER] });
  });

  it("omits the end when none was chosen", async () => {
    api.establishLearnerRelationship.mockResolvedValueOnce(created);
    const { hook } = setup();
    act(() => hook.result.current.submit({ ...values, endDate: "" }));
    await waitFor(() => expect(hook.result.current.result?.kind).toBe("created"));
    expect(api.establishLearnerRelationship.mock.calls[0][0]).not.toHaveProperty("effective_to");
  });

  it("reuses the intent id after no answer and rotates it when the inputs change", async () => {
    api.establishLearnerRelationship.mockRejectedValue(new Error("no response"));
    const { hook } = setup();
    act(() => hook.result.current.submit(values));
    await waitFor(() => expect(hook.result.current.result?.kind).toBe("failed"));
    expect(hook.result.current.result).toMatchObject({ outcome: { kind: "indeterminate" } });
    act(() => hook.result.current.submit(values));
    await waitFor(() => expect(api.establishLearnerRelationship).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(hook.result.current.submitting).toBe(false));
    act(() => hook.result.current.submit({ ...values, purpose: "sponsor" }));
    await waitFor(() => expect(api.establishLearnerRelationship).toHaveBeenCalledTimes(3));
    const ids = api.establishLearnerRelationship.mock.calls.map((call) => call[0].intent_id);
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[0]);
  });

  it("rotates the intent id after a definitive answer", async () => {
    api.establishLearnerRelationship.mockResolvedValue(created);
    const { hook } = setup();
    act(() => hook.result.current.submit(values));
    await waitFor(() => expect(hook.result.current.result?.kind).toBe("created"));
    act(() => hook.result.current.submit(values));
    await waitFor(() => expect(api.establishLearnerRelationship).toHaveBeenCalledTimes(2));
    const ids = api.establishLearnerRelationship.mock.calls.map((call) => call[0].intent_id);
    expect(ids[1]).not.toBe(ids[0]);
  });
});
