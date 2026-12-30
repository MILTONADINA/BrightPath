// INV-SEC-218: the one-time invitation link is shown once, held in component state only, never in browser storage.
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import { IDENTITY_COPY } from "../identity-copy";
import { InvitationLinkPanel } from "../InvitationLinkPanel";

const LINK = "https://portal.example/accept#t=CANARY&purpose=setup";
const C = IDENTITY_COPY.invite;

function renderPanel(props: { link?: string; linkShown: boolean; onDismiss?: () => void }) {
  return render(
    <ThemeProvider theme={createTheme()}>
      <InvitationLinkPanel link={props.link} linkShown={props.linkShown} onDismiss={props.onDismiss ?? vi.fn()} />
    </ThemeProvider>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe("InvitationLinkPanel", () => {
  it("shows the link read-only with the shown-once notice", () => {
    renderPanel({ link: LINK, linkShown: true });
    const field = screen.getByLabelText(C.linkLabel) as HTMLInputElement;
    expect(field.value).toBe(LINK);
    expect(field.readOnly).toBe(true);
    expect(screen.getByText(C.linkShownOnce)).toBeInTheDocument();
  });

  it("copies the link on request and announces it without echoing the link", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    renderPanel({ link: LINK, linkShown: true });
    await user.click(screen.getByRole("button", { name: C.linkCopy }));
    expect(writeText).toHaveBeenCalledWith(LINK);
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent(C.linkCopied);
    expect(status).not.toHaveTextContent("CANARY");
  });

  it("dismisses through the parent", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    renderPanel({ link: LINK, linkShown: true, onDismiss });
    await user.click(screen.getByRole("button", { name: C.linkHide }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("says the link was already shown when the server did not return one", () => {
    renderPanel({ linkShown: false });
    expect(screen.queryByLabelText(C.linkLabel)).not.toBeInTheDocument();
    expect(screen.getByText(C.linkGone)).toBeInTheDocument();
  });

  it("writes nothing to browser storage", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    renderPanel({ link: LINK, linkShown: true });
    await user.click(screen.getByRole("button", { name: C.linkCopy }));
    expect(setItem).not.toHaveBeenCalled();
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0);
  });
});
