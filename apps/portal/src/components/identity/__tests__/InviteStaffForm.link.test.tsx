// INV-SEC-218: the issued invitation shows its one-time link; a replay shows the already-shown notice.
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider, createTheme } from "@mui/material/styles";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ refreshUserData: vi.fn() }) }));
vi.mock("@/hooks/useTenantConfig", () => ({
  useTenantConfig: () => ({ locale: { code: "und", timezone: "UTC" } }),
}));

import { IdentityFormatProvider } from "../identity-format";
import { IDENTITY_COPY } from "../identity-copy";
import { InviteStaffForm } from "../InviteStaffForm";

const data = {
  schools: [{ value: "o1", label: "North School" }],
  ceilingOptions: [{ value: "c1", label: "Teacher" }],
};
const base = { id: "inv-1", state: "pending", expires_at: "2026-12-20T00:00:00.000Z", version: 1 };
const LINK = "https://portal.example/accept#t=CANARY&purpose=setup";

function show(issued: typeof base & { setup_link?: string; link_shown?: boolean }) {
  render(
    <ThemeProvider theme={createTheme()}>
      <QueryClientProvider client={new QueryClient()}>
        <IdentityFormatProvider formatter={(iso) => `when:${iso}`}>
          <InviteStaffForm
            state={{ kind: "ready", data }}
            online
            submitting={false}
            result={{ kind: "issued", issued }}
            onSubmit={vi.fn()}
            onRevoke={vi.fn()}
          />
        </IdentityFormatProvider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

afterEach(() => vi.restoreAllMocks());

describe("InviteStaffForm in-app link", () => {
  it("shows the link once, outside the live region", () => {
    show({ ...base, setup_link: LINK, link_shown: true });
    expect((screen.getByLabelText(IDENTITY_COPY.invite.linkLabel) as HTMLInputElement).value).toBe(LINK);
    expect(screen.getByTestId("identity-live-region")).not.toHaveTextContent("CANARY");
  });

  it("shows the already-shown notice on a replay", () => {
    show({ ...base, link_shown: false });
    expect(screen.queryByLabelText(IDENTITY_COPY.invite.linkLabel)).not.toBeInTheDocument();
    expect(screen.getByText(IDENTITY_COPY.invite.linkGone)).toBeInTheDocument();
  });
});
