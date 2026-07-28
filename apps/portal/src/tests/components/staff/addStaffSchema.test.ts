import { describe, expect, it } from "vitest";
import { staffSchema } from "@/components/staff/addStaffSchema";

const validStaff = {
  full_name: "Test Teacher",
  email: "teacher@example.com",
  phone: "",
  role: "teacher",
  department_id: null,
  hire_date: "2026-07-28",
};

describe("addStaffSchema invitation email", () => {
  it("accepts a staff invitation with a usable email", () => {
    expect(staffSchema.safeParse(validStaff).success).toBe(true);
  });

  it("rejects a blank email before creating an unredeemable invitation", () => {
    expect(staffSchema.safeParse({ ...validStaff, email: "" }).success).toBe(
      false,
    );
  });

  it("rejects a missing email before creating an unredeemable invitation", () => {
    const { email: _email, ...withoutEmail } = validStaff;
    expect(staffSchema.safeParse(withoutEmail).success).toBe(false);
  });
});
