import { PasswordInput } from "@/components/auth/PasswordInput";
import TextField from "@mui/material/TextField";
import type { SignupFormData } from "./hooks/useSchoolAdminSignup";

interface SchoolAdminSignupPersonalInfoProps {
  formData: SignupFormData;
  setFormData: React.Dispatch<React.SetStateAction<SignupFormData>>;
  errors: Record<string, string>;
}

export function SchoolAdminSignupPersonalInfo({
  formData,
  setFormData,
  errors,
}: SchoolAdminSignupPersonalInfoProps) {
  return (
    <>
      <TextField
        id="fullName"
        label="Full name"
        placeholder="John Kamau"
        value={formData.fullName}
        onChange={(e) =>
          setFormData({ ...formData, fullName: e.target.value })
        }
        error={!!errors.fullName}
        helperText={errors.fullName}
        required
        fullWidth
        size="small"
        inputProps={{ autoComplete: "name" }}
      />

      <TextField
        id="email"
        label="Email address"
        type="email"
        placeholder="admin@yourschool.edu"
        value={formData.email}
        onChange={(e) =>
          setFormData({ ...formData, email: e.target.value })
        }
        error={!!errors.email}
        helperText={errors.email}
        required
        fullWidth
        size="small"
        inputProps={{ autoComplete: "email" }}
      />

      <PasswordInput
        id="password"
        label="Password *"
        value={formData.password}
        onChange={(value) =>
          setFormData({ ...formData, password: value })
        }
        placeholder="At least 8 characters"
        required
        showStrength={true}
      />

    </>
  );
}
