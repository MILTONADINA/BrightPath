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

it("AC1 holds a pair picked by name, without typing an id", async () => {
  api.get.mockImplementation((_path: string, config: { params: { view: string } }) =>
    Promise.resolve({
      data:
        config.params.view === "links"
          ? {
              items: [
                {
                  learner_id: "learner",
                  party_type: "guardian",
                  party_id: "party",
                  learner: "Learner B",
                  guardian: "Guardian A",
                },
              ],
              next_cursor: null,
            }
          : { items: [], next_cursor: null },
    })
  );
  api.post.mockResolvedValue({ data: { outcome: "held" } });
  render(<GuardianReviewPage />);
  fireEvent.click(await screen.findByRole("button", { name: /review this link/i }));
  fireEvent.change(screen.getByLabelText(/evidence and source/i), {
    target: { value: "Court letter" },
  });
  fireEvent.click(screen.getByRole("button", { name: /put on hold now/i }));
  expect(await screen.findByText(/access is on hold/i)).toBeTruthy();
  expect(api.post).toHaveBeenCalledWith(
    "/identity/schools/school/guardian-reviews",
    {
      action: "hold",
      learner_id: "learner",
      party_type: "guardian",
      party_id: "party",
      reason: "custody_dispute",
      evidence: "Court letter",
      intent_id: expect.any(String),
    },
    expect.objectContaining({ headers: expect.objectContaining({ "Idempotency-Key": expect.any(String) }) })
  );
});
