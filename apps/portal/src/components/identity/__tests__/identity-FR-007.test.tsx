// INV-VERIFY-024-CLASS: Enumerates every identity component, page and API source and asserts each uses MUI only, no provider SDK and no browser storage.
/**
 * FR-007 (BP-GLOBAL-AC-008, BP-GLOBAL-AC-009): every feature-21 portal screen
 * is MUI-only and WCAG 2.2 AA in each state, keyboard-complete, with live
 * regions for status/refusal messages, whole-name rendering and one generic
 * invitation refusal.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { ReactElement } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toHaveNoViolations } from "jest-axe";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import { runAxe } from "@/lib/a11y/run-axe";

const backend = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn(), patch: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: backend }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ refreshUserData: vi.fn() }),
}));
vi.mock("@/hooks/useTenantConfig", () => ({
  useTenantConfig: () => ({ locale: { code: "und", timezone: "UTC" } }),
}));

import { IdentityFormatProvider } from "../identity-format";
import { IDENTITY_COPY, revokeCopy } from "../identity-copy";
import type { IdentityViewState } from "../identity-state";
import { InviteStaffForm, type InviteStaffData } from "../InviteStaffForm";
import { AcceptInvitationView, type AcceptInvitationState } from "../AcceptInvitationView";
import { AccountContactView } from "../AccountContactView";
import { ContextPicker } from "../ContextPicker";
import { LearnerRelationshipsPanel } from "../LearnerRelationshipsPanel";
import { mapIdentityError, IDENTITY_INVITATION_REFUSAL_COPY } from "@/lib/api/identity/identity-error-map";
import type { IdentityLearnerRelationship } from "@/lib/api/identity/identity-api-types";
import IdentityAcceptInvitationPage from "@/pages/identity/IdentityAcceptInvitationPage";

expect.extend(toHaveNoViolations);

const LONG_SINGLE_PART_NAME = "ወልደሚካኤልገብረመድህንአስፋውተክለሃይማኖትወልደጊዮርጊስ";
const TOKEN = "a".repeat(64);

function wrap(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <ThemeProvider theme={createTheme()}>
      <QueryClientProvider client={client}>
        <IdentityFormatProvider formatter={(iso) => `when:${iso}`}>{ui}</IdentityFormatProvider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

async function expectAccessible(ui: ReactElement) {
  const { baseElement, unmount } = wrap(ui);
  expect(await runAxe(baseElement)).toHaveNoViolations();
  unmount();
}

async function tabTo(user: ReturnType<typeof userEvent.setup>, target: HTMLElement) {
  for (let i = 0; i < 25 && document.activeElement !== target; i += 1) await user.tab();
  expect(target).toHaveFocus();
}

const denied = mapIdentityError({ response: { status: 404, data: { error: { code: "RELEASE.OPERATION.DISABLED" } } } });
const BASE_STATES: Array<IdentityViewState<never>> = [
  { kind: "loading" },
  { kind: "empty" },
  { kind: "error", requestId: "req-123" },
  { kind: "offline" },
  { kind: "denied" },
  { kind: "conflict" },
];

const inviteData: InviteStaffData = {
  schools: [{ value: "11111111-1111-4111-8111-111111111111", label: "School one" }],
  ceilingOptions: [{ value: "ceiling.teacher", label: "Teaching staff" }],
};
const issued = { id: "22222222-2222-4222-8222-222222222222", state: "pending", expires_at: "2026-11-19T00:00:00.000Z", version: 1 };

function relationship(overrides: Partial<IdentityLearnerRelationship> = {}): IdentityLearnerRelationship {
  return {
    id: "33333333-3333-4333-8333-333333333333",
    learner_id: "44444444-4444-4444-8444-444444444444",
    party_type: "guardian",
    party_id: "55555555-5555-4555-8555-555555555555",
    purpose: "pickup",
    state: "active",
    effective_from: "2026-01-01T00:00:00.000Z",
    effective_to: null,
    version: 3,
    party_display_name: LONG_SINGLE_PART_NAME,
    ...overrides,
  };
}

const panelProps = { online: true, busy: false, result: null, onNarrow: vi.fn(), onDispute: vi.fn(), onRevoke: vi.fn() };

beforeEach(() => [backend.post, backend.get, backend.patch].forEach((fn) => fn.mockReset()));

describe("FR-007 every state is accessible", () => {
  it("InviteStaffForm", async () => {
    for (const state of BASE_STATES) {
      await expectAccessible(
        <InviteStaffForm state={state} online submitting={false} result={null} onSubmit={vi.fn()} onRevoke={vi.fn()} />,
      );
    }
    await expectAccessible(
      <InviteStaffForm state={{ kind: "ready", data: inviteData }} online submitting={false}
        result={{ kind: "issued", issued }} onSubmit={vi.fn()} onRevoke={vi.fn()} />,
    );
    await expectAccessible(
      <InviteStaffForm state={{ kind: "ready", data: inviteData }} online={false} submitting={false}
        result={{ kind: "failed", action: "issue", outcome: { kind: "quota", requestId: "r", retryAfterSeconds: 30 } }}
        onSubmit={vi.fn()} onRevoke={vi.fn()} />,
    );
  });

  it("AcceptInvitationView", async () => {
    const states: AcceptInvitationState[] = ["ready", "submitting", "pending", "accepted", "refused", "quota", "signin", "unavailable"];
    for (const state of states) {
      await expectAccessible(<AcceptInvitationView state={state} online onAccept={vi.fn()} onContinue={vi.fn()} />);
    }
    await expectAccessible(<AcceptInvitationView state="ready" online={false} onAccept={vi.fn()} onContinue={vi.fn()} />);
  });

  it("AccountContactView", async () => {
    const failed = (kind: "error" | "conflict") => ({ kind: "failed" as const, outcome: { kind, requestId: "req-9", retryAfterSeconds: null } });
    const results = [null, { kind: "failed" as const, outcome: denied }, failed("error"), failed("conflict"),
      { kind: "state" as const, state: "proof_pending" as const }, { kind: "state" as const, state: "completed" as const }];
    for (const result of results) {
      await expectAccessible(<AccountContactView online submitting={false} result={result} onStart={vi.fn()} />);
    }
    await expectAccessible(<AccountContactView online={false} submitting={false} result={null} onStart={vi.fn()} />);
  });

  it("ContextPicker", async () => {
    for (const state of BASE_STATES) {
      await expectAccessible(<ContextPicker state={state} online switching={false} failure={null} onSelect={vi.fn()} />);
    }
    const ready = { kind: "ready" as const, data: [{ tenant_id: "t", organization_id: "66666666-6666-4666-8666-666666666666" }] };
    await expectAccessible(<ContextPicker state={ready} online switching={false} failure={null} onSelect={vi.fn()} />);
    await expectAccessible(<ContextPicker state={ready} online switching failure={null} onSelect={vi.fn()} />);
    await expectAccessible(<ContextPicker state={ready} online switching={false} failure={denied} onSelect={vi.fn()} />);
  });

  it("LearnerRelationshipsPanel", async () => {
    for (const state of BASE_STATES) {
      await expectAccessible(<LearnerRelationshipsPanel {...panelProps} state={state} />);
    }
    const rows = [relationship(), relationship({ id: "77777777-7777-4777-8777-777777777777", purpose: "guardian", state: "disputed" })];
    await expectAccessible(<LearnerRelationshipsPanel {...panelProps} state={{ kind: "ready", data: rows }} />);
    await expectAccessible(
      <LearnerRelationshipsPanel {...panelProps} state={{ kind: "ready", data: rows }}
        result={{ kind: "done", action: "revoke", relationship: relationship({ state: "revoked" }) }} />,
    );
  });
});

describe("FR-007 names, live regions and copy", () => {
  it("shows the server request id in the error state and the approved context copy", () => {
    wrap(<ContextPicker state={{ kind: "error", requestId: "req-abc" }} online switching={false} failure={null} onSelect={vi.fn()} />);
    expect(screen.getByRole("heading", { name: IDENTITY_COPY.context.title })).toBeInTheDocument();
    expect(screen.getByText("Choose a school. You will only see that school's information.")).toBeInTheDocument();
    expect(screen.getByTestId("identity-request-id")).toHaveTextContent("req-abc");
  });

  it("renders a single-part non-Latin long name whole, never split", () => {
    wrap(<LearnerRelationshipsPanel {...panelProps} state={{ kind: "ready", data: [relationship()] }} />);
    expect(screen.getByTestId("identity-person-name").textContent).toBe(LONG_SINGLE_PART_NAME);
    expect(screen.getByRole("button", { name: `${IDENTITY_COPY.relationships.revoke}: pickup permission, ${LONG_SINGLE_PART_NAME}` })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: `${IDENTITY_COPY.relationships.purpose}: pickup permission` })).toBeInTheDocument();
  });

  it("announces one identical refusal for expired, revoked, replayed and wrong-account links", async () => {
    const seen: string[] = [];
    for (const reason of ["expired", "revoked", "replayed", "wrong_subject", "malformed"]) {
      backend.post.mockRejectedValueOnce({
        response: reason === "malformed"
          ? { status: 400, data: { error: { code: "BAD_REQUEST", message: "token must match" } } }
          : { status: 409, data: { error: { code: "IDENTITY.INVITATION.REFUSED", message: `server text ${reason}` } } },
      });
      const user = userEvent.setup();
      const view = wrap(
        <MemoryRouter initialEntries={[`/identity/accept?token=${TOKEN}`]}>
          <Routes><Route path="/identity/accept" element={<IdentityAcceptInvitationPage />} /></Routes>
        </MemoryRouter>,
      );
      await user.click(screen.getByRole("button", { name: IDENTITY_COPY.accept.submit }));
      await waitFor(() => expect(screen.getByTestId("identity-live-region")).toHaveTextContent(IDENTITY_INVITATION_REFUSAL_COPY));
      expect(screen.getByTestId("identity-live-region")).toHaveAttribute("aria-live", "polite");
      seen.push(screen.getByTestId("identity-live-region").textContent ?? "");
      expect(screen.queryByText(new RegExp(`server text|${reason}`, "i"))).toBeNull();
      view.unmount();
    }
    expect(new Set(seen).size).toBe(1);
    expect(seen[0]).toBe("This link can't be used. Ask your school to send a new one.");
    const headers = backend.post.mock.calls[0][2].headers as Record<string, string>;
    expect(headers["Idempotency-Key"]).toBe(backend.post.mock.calls[0][1].intent_id);
  });
});

describe("FR-007 keyboard-only journeys", () => {
  it("completes an invite and its revoke with the keyboard only", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onRevoke = vi.fn();
    const { rerender } = wrap(
      <InviteStaffForm state={{ kind: "ready", data: inviteData }} online submitting={false} result={null} onSubmit={onSubmit} onRevoke={onRevoke} />,
    );
    await tabTo(user, screen.getByRole("textbox", { name: new RegExp(IDENTITY_COPY.invite.contact) }));
    await user.keyboard("new.staff@example.org");
    await tabTo(user, screen.getByRole("button", { name: IDENTITY_COPY.invite.submit }));
    await user.keyboard("{Enter}");
    expect(onSubmit).toHaveBeenCalledWith({
      organizationId: inviteData.schools[0].value,
      contactEmail: "new.staff@example.org",
      ceilingRef: "ceiling.teacher",
    });
    rerender(
      <ThemeProvider theme={createTheme()}>
        <QueryClientProvider client={new QueryClient()}>
          <InviteStaffForm state={{ kind: "ready", data: inviteData }} online submitting={false}
            result={{ kind: "issued", issued }} onSubmit={onSubmit} onRevoke={onRevoke} />
        </QueryClientProvider>
      </ThemeProvider>,
    );
    expect(screen.getByTestId("identity-live-region")).toHaveTextContent(IDENTITY_COPY.invite.sent);
    const revoke = screen.getByRole("button", { name: IDENTITY_COPY.invite.revoke });
    await tabTo(user, revoke);
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: IDENTITY_COPY.invite.revokeConfirmTitle });
    await tabTo(user, within(dialog).getByRole("button", { name: IDENTITY_COPY.invite.revoke }));
    await user.keyboard("{Enter}");
    expect(onRevoke).toHaveBeenCalledWith(issued);
  });

  it("revokes a relationship with the keyboard only and returns focus to the heading", async () => {
    const user = userEvent.setup();
    const onRevoke = vi.fn();
    const rel = relationship();
    wrap(<LearnerRelationshipsPanel {...panelProps} onRevoke={onRevoke} state={{ kind: "ready", data: [rel] }} />);
    const trigger = screen.getByRole("button", { name: new RegExp(`^${IDENTITY_COPY.relationships.revoke}:`) });
    await tabTo(user, trigger);
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: IDENTITY_COPY.relationships.revokeTitle });
    expect(within(dialog).getByText(revokeCopy("pickup"))).toBeInTheDocument();
    await tabTo(user, within(dialog).getByRole("button", { name: IDENTITY_COPY.relationships.revoke }));
    await user.keyboard("{Enter}");
    expect(onRevoke).toHaveBeenCalledWith(rel);
    await waitFor(() => expect(screen.getByRole("heading", { name: IDENTITY_COPY.relationships.title })).toHaveFocus());
  });

  it("every action target is at least 48 x 48 CSS px", () => {
    wrap(<LearnerRelationshipsPanel {...panelProps} state={{ kind: "ready", data: [relationship()] }} />);
    for (const button of screen.getAllByRole("button")) {
      const style = window.getComputedStyle(button);
      expect(parseFloat(style.minHeight)).toBeGreaterThanOrEqual(48);
      expect(parseFloat(style.minWidth)).toBeGreaterThanOrEqual(48);
    }
  });
});

describe("FR-007 static: MUI only, backend API only, nothing stored", () => {
  const src = path.resolve(__dirname, "../../..");
  const listFiles = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) return name === "__tests__" ? [] : listFiles(full);
      return /\.(ts|tsx)$/.test(name) ? [full] : [];
    });
  const files = [
    ...listFiles(path.join(src, "components/identity")),
    ...listFiles(path.join(src, "pages/identity")),
    ...listFiles(path.join(src, "lib/api/identity")),
    path.join(src, "pages/AcceptInvitation.tsx"),
    path.join(src, "pages/AcceptInvitationError.tsx"),
    path.join(src, "pages/acceptInvitationViews.tsx"),
    path.join(src, "components/staff/PendingInvitationsTab.tsx"),
    path.join(src, "components/staff/AddStaffDialog.tsx"),
  ];
  const forbidden: Array<[string, RegExp]> = [
    ["shadcn ui", /from\s+["']@\/components\/ui(\/|["'])/],
    ["sonner", /from\s+["']sonner["']/],
    ["supabase", /@\/integrations\/supabase|@supabase\/supabase-js/],
    ["tailwind classes", /className\s*=/],
    ["browser storage", /\b(localStorage|indexedDB|sessionStorage|serviceWorker)\b/],
  ];

  it.each(files.map((file) => [path.relative(src, file), file]))("%s", (_name, file) => {
    const text = readFileSync(file, "utf8");
    for (const [label, pattern] of forbidden) {
      expect({ label, hit: pattern.test(text) }).toEqual({ label, hit: false });
    }
    expect(text.split("\n").length).toBeLessThanOrEqual(300);
  });
});
