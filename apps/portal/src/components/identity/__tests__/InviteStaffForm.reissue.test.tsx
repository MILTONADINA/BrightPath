// INV-SEC-221: where the link is no longer shown, staff can replace the pending invitation to get a new one.
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider, createTheme } from "@mui/material/styles";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ refreshUserData: vi.fn() }) }));
vi.mock("@/hooks/useTenantConfig", () => ({
  useTenantConfig: () => ({ locale: { code: "und", timezone: "UTC" } }),
}));

import { IdentityFormatProvider } from "../identity-format";
import { IDENTITY_COPY } from "../identity-copy";
import { InviteStaffForm, type InviteStaffResult } from "../InviteStaffForm";

const C = IDENTITY_COPY.invite;
const data = {
  schools: [{ value: "o1", label: "North School" }],
  ceilingOptions: [{ value: "c1", label: "Teacher" }],
};
const base = { id: "inv-1", state: "pending", expires_at: "2026-12-20T00:00:00.000Z", version: 4 };
const LINK = "https://portal.example/accept#t=CANARY&purpose=setup";

function show(result: InviteStaffResult, extra: { onReissue?: () => void; online?: boolean } = {}) {
  const onReissue = vi.fn();
  render(
    <ThemeProvider theme={createTheme()}>
      <QueryClientProvider client={new QueryClient()}>
        <IdentityFormatProvider formatter={(iso) => `when:${iso}`}>
          <InviteStaffForm
            state={{ kind: "ready", data }}
            online={extra.online ?? true}
            submitting={false}
            result={result}
            onSubmit={vi.fn()}
            onRevoke={vi.fn()}
            onReissue={onReissue}
          />
        </IdentityFormatProvider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
  return { onReissue };
}

afterEach(() => vi.restoreAllMocks());

describe("InviteStaffForm reissue", () => {
  it("offers Reissue only where the link is not shown", () => {
    show({ kind: "issued", issued: { ...base, setup_link: LINK, link_shown: true } });
    expect(screen.queryByRole("button", { name: C.reissue })).not.toBeInTheDocument();
  });

  it("asks for confirmation, then replaces the invitation it was read at", async () => {
    const user = userEvent.setup();
    const issued = { ...base, link_shown: false };
    const { onReissue } = show({ kind: "issued", issued });
    await user.click(screen.getByRole("button", { name: C.reissue }));
    expect(onReissue).not.toHaveBeenCalled();
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: C.reissue }));
    expect(onReissue).toHaveBeenCalledWith(issued);
  });

  it("cancelling the confirmation replaces nothing", async () => {
    const user = userEvent.setup();
    const { onReissue } = show({ kind: "issued", issued: { ...base, link_shown: false } });
    await user.click(screen.getByRole("button", { name: C.reissue }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: IDENTITY_COPY.relationships.cancel }));
    expect(onReissue).not.toHaveBeenCalled();
  });

  it("cannot reissue while offline", () => {
    show({ kind: "issued", issued: { ...base, link_shown: false } }, { online: false });
    expect(screen.getByRole("button", { name: C.reissue })).toBeDisabled();
  });

  it("keeps the invitation and its Reissue action after a failed reissue", () => {
    show({
      kind: "failed",
      action: "reissue",
      outcome: { kind: "conflict", requestId: null, retryAfterSeconds: null },
      issued: { ...base, link_shown: false },
    });
    expect(screen.getByRole("button", { name: C.reissue })).toBeInTheDocument();
  });
});
