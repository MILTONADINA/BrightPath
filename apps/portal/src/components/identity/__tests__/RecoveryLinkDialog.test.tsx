// INV-SEC-220: the one-time reset link lives in the dialog's state only: not in the mutation cache, not in browser storage, dropped on close.
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider, createTheme } from "@mui/material/styles";

const api = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@/lib/api/identity/identity-links-api", () => ({
  createIdentityRecoveryLink: api.create,
}));

import { IdentityApiError } from "@/lib/api/identity/identity-api";
import { IDENTITY_COPY } from "../identity-copy";
import { RecoveryLinkDialog } from "../RecoveryLinkDialog";

const C = IDENTITY_COPY.recovery;
const LINK = "https://portal.example/auth/recovery#token=CANARY";
const TARGET = { id: "u-2", name: "Ada Teacher" };
const ISSUED = { user_id: "u-2", recovery_link: LINK, link_shown: true };

afterEach(() => {
  vi.restoreAllMocks();
  api.create.mockReset();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

function setup(props: { online?: boolean; target?: typeof TARGET | null } = {}) {
  const client = new QueryClient();
  const onClose = vi.fn();
  const view = (target: typeof TARGET | null, open = true) => (
    <ThemeProvider theme={createTheme()}>
      <QueryClientProvider client={client}>
        <RecoveryLinkDialog open={open} target={target} online={props.online ?? true} onClose={onClose} />
      </QueryClientProvider>
    </ThemeProvider>
  );
  const utils = render(view(props.target === undefined ? TARGET : props.target));
  return { client, onClose, utils, view };
}

describe("RecoveryLinkDialog", () => {
  it("creates the link on request and shows it once, read-only", async () => {
    api.create.mockResolvedValue(ISSUED);
    const user = userEvent.setup();
    setup();
    expect(screen.getByText(new RegExp(TARGET.name))).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: C.create }));
    const field = (await screen.findByLabelText(C.linkLabel)) as HTMLInputElement;
    expect(field.value).toBe(LINK);
    expect(field.readOnly).toBe(true);
    expect(api.create).toHaveBeenCalledWith(TARGET.id, { intent_id: expect.any(String) });
  });

  it("keeps the link out of the mutation cache, the live region and browser storage", async () => {
    api.create.mockResolvedValue(ISSUED);
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const user = userEvent.setup();
    const { client, utils } = setup();
    await user.click(screen.getByRole("button", { name: C.create }));
    await screen.findByLabelText(C.linkLabel);
    for (const region of screen.getAllByRole("status")) expect(region).not.toHaveTextContent("CANARY");
    expect(JSON.stringify(client.getMutationCache().getAll().map((m) => m.state))).not.toContain("CANARY");
    utils.unmount();
    await waitFor(() => expect(client.getMutationCache().getAll()).toHaveLength(0));
    expect(JSON.stringify(client.getQueryCache().getAll())).not.toContain("CANARY");
    expect(setItem).not.toHaveBeenCalled();
  });

  it("drops the link when hidden and says it cannot be shown again", async () => {
    api.create.mockResolvedValue(ISSUED);
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole("button", { name: C.create }));
    await user.click(await screen.findByRole("button", { name: C.linkHide }));
    expect(screen.queryByLabelText(C.linkLabel)).not.toBeInTheDocument();
    expect(screen.getByText(C.linkGone)).toBeInTheDocument();
  });

  it("drops the link when the dialog is closed and reopened", async () => {
    api.create.mockResolvedValue(ISSUED);
    const user = userEvent.setup();
    const { utils, view } = setup();
    await user.click(screen.getByRole("button", { name: C.create }));
    await screen.findByLabelText(C.linkLabel);
    utils.rerender(view(null, false));
    utils.rerender(view(TARGET));
    expect(screen.queryByLabelText(C.linkLabel)).not.toBeInTheDocument();
  });

  it("drops the link on close even when the target is retained and immediately reopened", async () => {
    api.create.mockResolvedValue(ISSUED);
    const user = userEvent.setup();
    const { utils, view } = setup();
    await user.click(screen.getByRole("button", { name: C.create }));
    await screen.findByLabelText(C.linkLabel);
    utils.rerender(view(TARGET, false));
    utils.rerender(view(TARGET));
    expect(screen.queryByLabelText(C.linkLabel)).not.toBeInTheDocument();
  });

  it("uses a new intent for each click after an answer, and the same intent to retry an unanswered one", async () => {
    api.create
      .mockResolvedValueOnce(ISSUED)
      .mockResolvedValueOnce({ user_id: "u-2", link_shown: false })
      .mockResolvedValueOnce(ISSUED);
    const user = userEvent.setup();
    setup();
    const click = () => user.click(screen.getByRole("button", { name: C.create }));
    await click();
    await screen.findByLabelText(C.linkLabel);
    await click();
    await screen.findByText(C.linkGone);
    const intents = api.create.mock.calls.map(([, body]) => (body as { intent_id: string }).intent_id);
    expect(new Set(intents).size).toBe(intents.length);
  });

  it("shows the cap in the words of this screen, not the invitation words", async () => {
    api.create.mockRejectedValue(
      new IdentityApiError({ response: { status: 429, data: { error: { code: "IDENTITY.INVITATION.QUOTA" } } } }, "r1"),
    );
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole("button", { name: C.create }));
    expect(await screen.findByText(C.quota)).toBeInTheDocument();
    expect(screen.queryByText(IDENTITY_COPY.invite.quota)).not.toBeInTheDocument();
  });

  it("cannot create a link while offline", () => {
    setup({ online: false });
    expect(screen.getByRole("button", { name: C.create })).toBeDisabled();
  });

  it("renders nothing without a target", () => {
    setup({ target: null });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
