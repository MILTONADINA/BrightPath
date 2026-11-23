/**
 * P3 step 6 (G-01, US-21.8): the relationship create form. One explicit
 * purpose per relationship, labelled fields, inline accessible validation,
 * and no submit while offline or already sending.
 */
import { describe, it, expect, vi } from "vitest";
import type { ReactElement } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toHaveNoViolations } from "jest-axe";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import { runAxe } from "@/lib/a11y/run-axe";
import { IDENTITY_COPY } from "../identity-copy";
import { RelationshipCreateForm, type RelationshipCreateResult } from "../RelationshipCreateForm";

expect.extend(toHaveNoViolations);

const C = IDENTITY_COPY.createRelationship;
const PARTY = "55555555-5555-4555-8555-555555555555";
const created: RelationshipCreateResult = {
  kind: "created",
  relationship: {
    id: "33333333-3333-4333-8333-333333333333",
    learner_id: "44444444-4444-4444-8444-444444444444",
    party_type: "guardian",
    party_id: PARTY,
    purpose: "payer",
    state: "active",
    effective_from: "2026-11-23T00:00:00.000Z",
    effective_to: null,
    version: 1,
  },
};

function wrap(ui: ReactElement) {
  return render(<ThemeProvider theme={createTheme()}>{ui}</ThemeProvider>);
}

const base = { online: true, submitting: false, result: null, onSubmit: vi.fn() };

async function fillValid(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(screen.getByLabelText(new RegExp(`^${C.purpose}`)), "payer");
  await user.type(screen.getByLabelText(new RegExp(`^${C.partyId}`)), ` ${PARTY} `);
  await user.type(screen.getByLabelText(new RegExp(`^${C.startDate}`)), "2026-11-23");
  await user.type(screen.getByLabelText(new RegExp(`^${C.proofRef}`)), "proof.doc-1");
}

describe("RelationshipCreateForm", () => {
  it("labels every field and offers each purpose separately with no default", () => {
    wrap(<RelationshipCreateForm {...base} />);
    expect(screen.getByRole("heading", { name: C.title })).toBeInTheDocument();
    const purpose = screen.getByLabelText(new RegExp(`^${C.purpose}`)) as HTMLSelectElement;
    expect(purpose.value).toBe("");
    const values = Array.from(purpose.options).map((o) => o.value).filter(Boolean);
    expect(values).toEqual(["guardian", "payer", "sponsor", "pickup", "emergency_contact", "communication"]);
    for (const label of [C.partyType, C.partyId, C.startDate, C.endDate, C.proofRef]) {
      expect(screen.getByLabelText(new RegExp(`^${label}`))).toBeInTheDocument();
    }
  });

  it("refuses an empty submit with inline, announced errors and sends nothing", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    wrap(<RelationshipCreateForm {...base} onSubmit={onSubmit} />);
    await user.click(screen.getByRole("button", { name: C.submit }));
    expect(onSubmit).not.toHaveBeenCalled();
    for (const label of [C.purpose, C.partyId, C.startDate, C.proofRef]) {
      expect(screen.getByLabelText(new RegExp(`^${label}`))).toHaveAttribute("aria-invalid", "true");
    }
    expect(screen.getByText(C.partyIdInvalid)).toBeInTheDocument();
    expect(screen.getByText(C.proofRefInvalid)).toBeInTheDocument();
  });

  it("rejects a malformed person id, proof reference and an end before the start", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    wrap(<RelationshipCreateForm {...base} onSubmit={onSubmit} />);
    await user.selectOptions(screen.getByLabelText(new RegExp(`^${C.purpose}`)), "pickup");
    await user.type(screen.getByLabelText(new RegExp(`^${C.partyId}`)), "not-a-uuid");
    await user.type(screen.getByLabelText(new RegExp(`^${C.startDate}`)), "2026-11-23");
    await user.type(screen.getByLabelText(new RegExp(`^${C.endDate}`)), "2026-11-22");
    await user.type(screen.getByLabelText(new RegExp(`^${C.proofRef}`)), "bad ref!");
    await user.click(screen.getByRole("button", { name: C.submit }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText(C.partyIdInvalid)).toBeInTheDocument();
    expect(screen.getByText(C.proofRefInvalid)).toBeInTheDocument();
    expect(screen.getByText(C.endDateInvalid)).toBeInTheDocument();
  });

  it("submits trimmed values for exactly one purpose", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    wrap(<RelationshipCreateForm {...base} onSubmit={onSubmit} />);
    await fillValid(user);
    await user.click(screen.getByRole("button", { name: C.submit }));
    expect(onSubmit).toHaveBeenCalledWith({
      partyType: "guardian",
      partyId: PARTY,
      purpose: "payer",
      startDate: "2026-11-23",
      endDate: "",
      proofRef: "proof.doc-1",
    });
  });

  it("cannot submit offline or while sending", () => {
    const { rerender } = wrap(<RelationshipCreateForm {...base} online={false} />);
    expect(screen.getByRole("button", { name: C.submit })).toBeDisabled();
    rerender(
      <ThemeProvider theme={createTheme()}>
        <RelationshipCreateForm {...base} submitting />
      </ThemeProvider>,
    );
    expect(screen.getByRole("button", { name: C.sending })).toBeDisabled();
  });

  it("clears the fields after a relationship is created, ready for the next purpose", async () => {
    const user = userEvent.setup();
    const { rerender } = wrap(<RelationshipCreateForm {...base} />);
    await fillValid(user);
    rerender(
      <ThemeProvider theme={createTheme()}>
        <RelationshipCreateForm {...base} result={created} />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText(new RegExp(`^${C.purpose}`))).toHaveValue("");
    expect(screen.getByLabelText(new RegExp(`^${C.partyId}`))).toHaveValue("");
    expect(screen.getByLabelText(new RegExp(`^${C.proofRef}`))).toHaveValue("");
    expect(screen.getByLabelText(new RegExp(`^${C.purpose}`))).not.toHaveAttribute("aria-invalid", "true");
  });

  it("announces a created relationship and shows a failure without server text", () => {
    const { rerender } = wrap(<RelationshipCreateForm {...base} result={created} />);
    expect(screen.getByTestId("identity-live-region")).toHaveTextContent(C.created);
    rerender(
      <ThemeProvider theme={createTheme()}>
        <RelationshipCreateForm
          {...base}
          result={{ kind: "failed", outcome: { kind: "denied", requestId: "r", retryAfterSeconds: null } }}
        />
      </ThemeProvider>,
    );
    expect(screen.getByText(IDENTITY_COPY.denied)).toBeInTheDocument();
  });

  it("is accessible when empty, invalid, offline, sent and failed", async () => {
    const results: Array<RelationshipCreateResult | null> = [
      null,
      created,
      { kind: "failed", outcome: { kind: "error", requestId: "req-1", retryAfterSeconds: null } },
    ];
    for (const result of results) {
      const view = wrap(<RelationshipCreateForm {...base} result={result} />);
      expect(await runAxe(view.baseElement)).toHaveNoViolations();
      view.unmount();
    }
    const offline = wrap(<RelationshipCreateForm {...base} online={false} />);
    expect(await runAxe(offline.baseElement)).toHaveNoViolations();
    offline.unmount();
    const user = userEvent.setup();
    const invalid = wrap(<RelationshipCreateForm {...base} />);
    await user.click(screen.getByRole("button", { name: C.submit }));
    expect(await runAxe(invalid.baseElement)).toHaveNoViolations();
  });
});
