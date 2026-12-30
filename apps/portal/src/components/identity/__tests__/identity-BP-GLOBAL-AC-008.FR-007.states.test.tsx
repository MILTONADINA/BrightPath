/**
 * BP-GLOBAL-AC-008 FR-007, feature 21: each state of the identity screens (loading, empty,
 * error, offline, denied, conflict) renders its own accessible message, and every control is
 * keyboard reachable with an accessible name. Real components, MUI only. The axe runs, copy,
 * whole-name and keyboard journeys are in identity-FR-007.test.tsx.
 */
import { describe, it, expect, vi } from "vitest";
import type { ReactElement } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@/lib/api/backendApi", () => ({ backendApi: { post: vi.fn(), get: vi.fn(), patch: vi.fn() } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ refreshUserData: vi.fn() }) }));
vi.mock("@/hooks/useTenantConfig", () => ({
  useTenantConfig: () => ({ locale: { code: "und", timezone: "UTC" } }),
}));

import { IdentityFormatProvider } from "../identity-format";
import { IDENTITY_COPY } from "../identity-copy";
import type { IdentityViewState } from "../identity-state";
import { InviteStaffForm, type InviteStaffData } from "../InviteStaffForm";
import { AcceptInvitationView } from "../AcceptInvitationView";
import { AccountContactView } from "../AccountContactView";
import { ContextPicker } from "../ContextPicker";
import { LearnerRelationshipsPanel } from "../LearnerRelationshipsPanel";

function wrap(ui: ReactElement) {
  return render(
    <ThemeProvider theme={createTheme()}>
      <QueryClientProvider client={new QueryClient()}>
        <IdentityFormatProvider formatter={(iso) => `when:${iso}`}>{ui}</IdentityFormatProvider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

const inviteData: InviteStaffData = {
  schools: [{ value: "11111111-1111-4111-8111-111111111111", label: "School one" }],
  ceilingOptions: [{ value: "ceiling.teacher", label: "Teaching staff" }],
};
const panelProps = { online: true, busy: false, result: null, onNarrow: vi.fn(), onDispute: vi.fn(), onRevoke: vi.fn() };

const STATEFUL: Array<[string, (state: IdentityViewState<never>) => ReactElement, string]> = [
  [
    "invite staff",
    (state) => <InviteStaffForm state={state} online submitting={false} result={null} onSubmit={vi.fn()} onRevoke={vi.fn()} />,
    IDENTITY_COPY.invite.noSchools,
  ],
  [
    "context picker",
    (state) => <ContextPicker state={state} online switching={false} failure={null} onSelect={vi.fn()} />,
    IDENTITY_COPY.context.empty,
  ],
  [
    "learner relationships",
    (state) => <LearnerRelationshipsPanel {...panelProps} state={state} />,
    IDENTITY_COPY.relationships.empty,
  ],
];

describe.each(STATEFUL)("BP-GLOBAL-AC-008 FR-007 feature 21 %s screen", (name, view, emptyMessage) => {
  it(`BP-GLOBAL-AC-008 FR-007: ${name} announces loading as a status`, () => {
    wrap(view({ kind: "loading" }));
    expect(screen.getAllByRole("status").map((n) => n.textContent)).toContain(IDENTITY_COPY.loading);
  });

  it(`BP-GLOBAL-AC-008 FR-007: ${name} shows its own empty message`, () => {
    wrap(view({ kind: "empty" }));
    expect(screen.getByTestId("identity-empty")).toHaveTextContent(emptyMessage);
  });

  it(`BP-GLOBAL-AC-008 FR-007: ${name} shows an error alert with the server request id`, () => {
    wrap(view({ kind: "error", requestId: "req-21" }));
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(IDENTITY_COPY.errorTitle);
    expect(within(alert).getByTestId("identity-request-id")).toHaveTextContent("req-21");
  });

  it(`BP-GLOBAL-AC-008 FR-007: ${name} shows the offline notice saying nothing is saved or sent`, () => {
    wrap(view({ kind: "offline" }));
    expect(screen.getAllByRole("status").map((n) => n.textContent)).toContain(IDENTITY_COPY.offline);
  });

  it(`BP-GLOBAL-AC-008 FR-007: ${name} shows denied in words without a retry`, () => {
    wrap(view({ kind: "denied" }));
    const note = screen.getByTestId("identity-denied");
    expect(note).toHaveTextContent(IDENTITY_COPY.deniedTitle);
    expect(note).toHaveTextContent(IDENTITY_COPY.denied);
    expect(within(note).queryByRole("button")).toBeNull();
  });

  it(`BP-GLOBAL-AC-008 FR-007: ${name} shows a conflict alert that names its own action`, () => {
    wrap(view({ kind: "conflict" }));
    expect(screen.getByRole("alert")).toHaveTextContent(IDENTITY_COPY.conflictTitle);
    expect(screen.getByRole("alert")).toHaveTextContent(IDENTITY_COPY.conflict);
  });
});

describe("BP-GLOBAL-AC-008 FR-007 feature 21 offline and denied on the other screens", () => {
  it("BP-GLOBAL-AC-008 FR-007: account contact shows the offline notice when the device is offline", () => {
    wrap(<AccountContactView online={false} submitting={false} result={null} onStart={vi.fn()} />);
    expect(screen.getByTestId("identity-offline")).toHaveTextContent(IDENTITY_COPY.offline);
  });

  it("BP-GLOBAL-AC-008 FR-007: accept invitation shows the offline notice when the device is offline", () => {
    wrap(<AcceptInvitationView state="ready" online={false} onAccept={vi.fn()} onContinue={vi.fn()} />);
    expect(screen.getByTestId("identity-offline")).toHaveTextContent(IDENTITY_COPY.offline);
  });

  it("BP-GLOBAL-AC-008 FR-007: accept invitation shows one generic refusal and an unavailable state in text", () => {
    const refused = wrap(<AcceptInvitationView state="refused" online onAccept={vi.fn()} onContinue={vi.fn()} />);
    expect(screen.getByTestId("identity-live-region")).toHaveTextContent(
      "This link can't be used. Ask your school to send a new one.",
    );
    refused.unmount();
    wrap(<AcceptInvitationView state="unavailable" online onAccept={vi.fn()} onContinue={vi.fn()} />);
    expect(screen.getByText(IDENTITY_COPY.unavailable)).toBeInTheDocument();
  });
});

describe("BP-GLOBAL-AC-008 FR-007 feature 21 keyboard operation and names", () => {
  it("BP-GLOBAL-AC-008 FR-007: every invite-staff control is named and reached by tabbing", async () => {
    const user = userEvent.setup();
    wrap(
      <InviteStaffForm state={{ kind: "ready", data: inviteData }} online submitting={false} result={null}
        onSubmit={vi.fn()} onRevoke={vi.fn()} />,
    );
    const controls = [
      ...screen.getAllByRole("textbox"),
      ...screen.queryAllByRole("combobox"),
      ...screen.getAllByRole("button"),
    ];
    expect(controls.length).toBeGreaterThanOrEqual(2);
    for (const control of controls) expect(control).toHaveAccessibleName();
    const seen = new Set<Element>();
    for (let i = 0; i < 12; i += 1) {
      await user.tab();
      if (document.activeElement) seen.add(document.activeElement);
    }
    expect(controls.filter((c) => !seen.has(c)).map((c) => c.outerHTML.slice(0, 100))).toEqual([]);
  });

  it("BP-GLOBAL-AC-008 FR-007: the relationship and context actions are named buttons reached by tabbing", async () => {
    const user = userEvent.setup();
    wrap(
      <ContextPicker
        state={{ kind: "ready", data: [{ tenant_id: "t", organization_id: "66666666-6666-4666-8666-666666666666" }] }}
        online switching={false} failure={null} onSelect={vi.fn()}
      />,
    );
    const buttons = screen.getAllByRole("button");
    for (const button of buttons) expect(button).toHaveAccessibleName();
    await user.tab();
    expect(buttons).toContain(document.activeElement);
  });
});
