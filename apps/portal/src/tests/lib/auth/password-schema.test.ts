import { describe, expect, it } from "vitest";
import { strongPasswordSchema } from "@/lib/auth/password-schema";
import { createSignupSchema } from "@/components/auth/signup/types";
import { setupSchema } from "@/pages/acceptInvitationSchema";

describe("shared password UX schema", () => {
  it.each([
    ["too short", "Aa1!short"],
    ["missing uppercase", "lowercase123!"],
    ["missing lowercase", "UPPERCASE123!"],
    ["missing number", "NoNumberHere!"],
    ["missing special", "NoSpecial1234"],
  ])("rejects %s passwords", (_label, password) => {
    expect(strongPasswordSchema.safeParse(password).success).toBe(false);
  });

  it("is shared by signup and invitation acceptance", () => {
    const weak = "abcdefghijkl";
    const signup = createSignupSchema(null).safeParse({
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.test",
      password: weak,
      confirmPassword: weak,
    });
    const invitation = setupSchema.safeParse({
      password: weak,
      confirmPassword: weak,
    });

    expect(signup.success).toBe(false);
    expect(invitation.success).toBe(false);
    expect(strongPasswordSchema.safeParse("CorrectHorse1!").success).toBe(true);
  });
});
