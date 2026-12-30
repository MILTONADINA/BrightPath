/**
 * US-58.2 — Assign and hand over assets exactly once (BP-BLUEPRINT-0758-AC-001).
 * Portal behaviour:
 * - the handover card shows exactly the five spec states;
 * - a reservation sends the base custody version with one intent id (header + body);
 * - the losing concurrent reservation shows the server's conflict and allocates nothing;
 * - a lost handover response is retried with the same handover id;
 * - transitions show APPLIED / PENDING / CONFLICT outcomes explicitly;
 * - the workspace is online-only and lists every section.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: api }));
const fetchStaffPage = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/staff/crud", () => ({ fetchStaffPage }));
vi.mock("@/lib/api/procurement", () => ({
  fetchRequisitions: vi.fn().mockResolvedValue({ data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } }),
}));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ profile: { tenant_id: "t-1" }, getCurrentOrganizationId: () => "11111111-1111-4111-8111-111111111111" }),
}));
const online = vi.hoisted(() => ({ value: true }));
vi.mock("@/hooks/useOnlineStatus", () => ({ useOnlineStatus: () => online.value }));
vi.mock("../aftercare/MaintenancePanel", () => ({ default: () => <p>maintenance panel</p> }));
vi.mock("../aftercare/DisposalPanel", () => ({ default: () => <p>disposal panel</p> }));
vi.mock("../aftercare/ReportsPanel", () => ({ default: () => <p>reports panel</p> }));

import HandoverCard from "../HandoverCard";
import { handoverDisplayState } from "../HandoverCard.helpers";
import AssignmentsPanel from "../AssignmentsPanel";
import AssetJourneysWorkspace from "../AssetJourneysWorkspace";
import { createAsjHandover } from "@/lib/api/asset-journeys";

const ORG = "11111111-1111-4111-8111-111111111111";
const ASSET = { id: "33333333-3333-4333-8333-333333333333", asset_name: "Projector", custody_version: 7 };
const RES = { id: "res-1", asset_id: ASSET.id, recipient_id: "u-amina", base_custody_version: 7, state: "RESERVED" as const };
const future = new Date(Date.now() + 3_600_000).toISOString();
const HANDOVER = { id: "h-row", handover_id: "h-1", reservation_id: "res-1", recipient_id: "u-amina", state: "AWAITING_ACK" as const, expires_at: future };

function wrap(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
  online.value = true;
  fetchStaffPage.mockReset();
  fetchStaffPage.mockResolvedValue({
    data: [{ user_id: "u-amina", staff_number: "S1", profiles: { full_name: "Amina Okello" } }],
    meta: { total: 1, page: 1, limit: 25 },
  });
  api.get.mockImplementation((_path: string, cfg: { params: { status: string } }) =>
    Promise.resolve({ data: cfg.params.status === "available" ? [ASSET] : [] }));
});

async function reserveProjectorForAmina() {
  await userEvent.click(await screen.findByLabelText(/^Asset/));
  await userEvent.click(await screen.findByRole("option", { name: "Projector" }));
  await userEvent.type(screen.getByLabelText(/^Recipient/), "Ami");
  await userEvent.click(await screen.findByRole("option", { name: "Amina Okello" }));
  await userEvent.click(screen.getByRole("button", { name: "Reserve for recipient" }));
}

describe("US-58.2 handover states", () => {
  it("derives exactly the five spec states", () => {
    const past = new Date(Date.now() - 1000).toISOString();
    expect(handoverDisplayState(RES, null, false)).toBe("Reserved");
    expect(handoverDisplayState(RES, HANDOVER, false)).toBe("Awaiting acknowledgement");
    expect(handoverDisplayState(RES, { ...HANDOVER, state: "ACKNOWLEDGED" }, false)).toBe("Acknowledged");
    expect(handoverDisplayState(RES, { ...HANDOVER, state: "EXPIRED" }, false)).toBe("Expired");
    expect(handoverDisplayState(RES, { ...HANDOVER, expires_at: past }, false)).toBe("Expired");
    expect(handoverDisplayState(RES, { ...HANDOVER, state: "CONFLICT" }, false)).toBe("Conflict");
    expect(handoverDisplayState(RES, null, true)).toBe("Conflict");
  });

  it("uses the plain-language awaiting copy and offers no acknowledgement on the portal", () => {
    wrap(<HandoverCard assetName="Projector" recipientName="Amina" reservation={RES} handover={HANDOVER} />);
    expect(screen.getByText("Handed to Amina. Waiting for them to confirm.")).toBeInTheDocument();
    expect(screen.getByLabelText("Handover state: Awaiting acknowledgement")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /acknowledge/i })).toBeNull();
  });
});

describe("US-58.2 reservation and handover", () => {
  it("reserves at the base custody version with one intent id in header and body", async () => {
    api.post.mockResolvedValueOnce({ data: RES });
    wrap(<AssignmentsPanel organizationId={ORG} online />);
    await reserveProjectorForAmina();
    expect(await screen.findByLabelText("Handover state: Reserved")).toBeInTheDocument();
    const [path, body, cfg] = api.post.mock.calls[0];
    expect(path).toBe(`/assets/${ASSET.id}/reservations`);
    expect(body).toMatchObject({ organizationId: ORG, recipientId: "u-amina", baseCustodyVersion: 7 });
    expect(cfg.headers["Idempotency-Key"]).toBe(body.intent_id);
  });

  it("shows the conflict for the losing concurrent reservation and allocates nothing", async () => {
    api.post.mockRejectedValueOnce({ response: { status: 409, data: { error: { code: "ASSET.CUSTODY.STALE" } } } });
    wrap(<AssignmentsPanel organizationId={ORG} online />);
    await reserveProjectorForAmina();
    expect(await screen.findByRole("alert")).toHaveTextContent("This asset changed hands since you loaded it.");
    expect(screen.queryByLabelText(/Handover state:/)).toBeNull();
    expect(screen.getByText("No reservation made in this session.")).toBeInTheDocument();
  });

  it("retries a lost handover response with the same handover id", async () => {
    api.post
      .mockResolvedValueOnce({ data: RES })
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockResolvedValueOnce({ data: HANDOVER });
    wrap(<AssignmentsPanel organizationId={ORG} online />);
    await reserveProjectorForAmina();
    await userEvent.click(await screen.findByRole("button", { name: "Hand over" }));
    await userEvent.click(await screen.findByRole("button", { name: "Hand over" }));
    expect(await screen.findByText("Handed to Amina Okello. Waiting for them to confirm.")).toBeInTheDocument();
    const first = api.post.mock.calls[1];
    const second = api.post.mock.calls[2];
    expect(first[0]).toBe("/assets/handovers");
    expect(second[1].handoverId).toBe(first[1].handoverId);
    expect(second[2].headers["Idempotency-Key"]).toBe(first[1].handoverId);
    expect(first[1]).not.toHaveProperty("intent_id");
  });

  it("shows a handover conflict on the card", async () => {
    api.post
      .mockResolvedValueOnce({ data: RES })
      .mockRejectedValueOnce({ response: { status: 409, data: { error: { code: "ASSET.HANDOVER.CONFLICT" } } } });
    wrap(<AssignmentsPanel organizationId={ORG} online />);
    await reserveProjectorForAmina();
    await userEvent.click(await screen.findByRole("button", { name: "Hand over" }));
    expect(await screen.findByLabelText("Handover state: Conflict")).toBeInTheDocument();
    expect(screen.getByText(/No second asset was allocated/)).toBeInTheDocument();
  });

  it("sends the handover id as the idempotency key without a body intent id", async () => {
    api.post.mockResolvedValue({ data: HANDOVER });
    await createAsjHandover({ organizationId: ORG, handoverId: "h-1", reservationId: "res-1" });
    expect(api.post).toHaveBeenCalledWith(
      "/assets/handovers",
      { organizationId: ORG, handoverId: "h-1", reservationId: "res-1" },
      { headers: { "Idempotency-Key": "h-1" } },
    );
  });

  it("disables reservation while offline", async () => {
    wrap(<AssignmentsPanel organizationId={ORG} online={false} />);
    await userEvent.click(await screen.findByLabelText(/^Asset/));
    await userEvent.click(await screen.findByRole("option", { name: "Projector" }));
    expect(screen.getByRole("button", { name: "Reserve for recipient" })).toBeDisabled();
  });
});

describe("US-58.2 transitions", () => {
  it("states a PENDING outcome explicitly instead of claiming the change applied", async () => {
    api.get.mockImplementation((_p: string, cfg: { params: { status: string } }) =>
      Promise.resolve({ data: cfg.params.status === "assigned" ? [{ ...ASSET, asset_name: "Laptop" }] : [] }));
    api.post.mockResolvedValueOnce({ data: { id: "t-1", kind: "RETURN", outcome: "PENDING" } });
    wrap(<AssignmentsPanel organizationId={ORG} online />);
    await userEvent.click(await screen.findByLabelText(/^Assigned asset/));
    await userEvent.click(await screen.findByRole("option", { name: "Laptop" }));
    await userEvent.type(screen.getByLabelText(/^Reason/), "Term ended");
    await userEvent.click(screen.getByRole("button", { name: "Record change" }));
    expect(await screen.findByText(/Recorded as pending/)).toBeInTheDocument();
    const [path, body, cfg] = api.post.mock.calls[0];
    expect(path).toBe(`/assets/${ASSET.id}/assignment-transitions`);
    expect(body).toMatchObject({ kind: "RETURN", baseCustodyVersion: 7, reason: "Term ended" });
    expect(cfg.headers["Idempotency-Key"]).toBe(body.intent_id);
  });
});

describe("US-58.2 workspace", () => {
  it("lists every section and states it is online-only", async () => {
    api.get.mockResolvedValue({ data: [] });
    wrap(<AssetJourneysWorkspace />);
    for (const name of ["Acquisitions", "Assignments", "Maintenance", "Disposals", "Reports", "Stock advisories"]) {
      expect(screen.getByRole("tab", { name })).toBeInTheDocument();
    }
    expect(screen.getByText(/work online only/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Maintenance" }));
    expect(await screen.findByText("maintenance panel")).toBeInTheDocument();
  });

  it("warns when offline that nothing is saved or queued", async () => {
    online.value = false;
    wrap(<AssetJourneysWorkspace />);
    await waitFor(() => expect(screen.getByText(/You are offline\. .*nothing you do now is saved or queued/)).toBeInTheDocument());
  });
});
