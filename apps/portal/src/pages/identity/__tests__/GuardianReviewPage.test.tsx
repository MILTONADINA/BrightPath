import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import GuardianReviewPage from "../GuardianReviewPage";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: api }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    profile: null,
    grantSchools: ["school"],
    user: { id: "reviewer" },
    getCurrentTenantId: () => "tenant",
  }),
}));

it("AC1 confirms the selected proposal without typing an id", async () => {
  api.get
    .mockResolvedValueOnce({
      data: {
        items: [
          {
            id: "link",
            version: 3,
            guardian: "Guardian A",
            learner: "Learner B",
            proposal_id: "proposal",
            reason: "withdrawal",
            evidence: "Signed withdrawal",
            can_confirm: true,
          },
        ],
      },
    })
    .mockResolvedValue({ data: { items: [] } });
  api.post.mockResolvedValue({ data: { outcome: "revoked" } });
  render(<GuardianReviewPage />);
  fireEvent.click(await screen.findByRole("button", { name: /confirm withdrawal/i }));
  expect(await screen.findByText(/relationship ended/i)).toBeTruthy();
  expect(api.post).toHaveBeenCalledWith(
    "/identity/schools/school/guardian-reviews",
    {
      relationship_id: "link",
      expected_version: 3,
      proposal_id: "proposal",
      reason: "withdrawal",
      evidence: "Signed withdrawal",
      intent_id: expect.any(String),
    },
    expect.objectContaining({ headers: expect.objectContaining({ "Idempotency-Key": expect.any(String) }) })
  );
});
