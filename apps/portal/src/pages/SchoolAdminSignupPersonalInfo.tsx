import { PasswordInput } from "@/components/auth/PasswordInput";
import Box from "@mui/material/Box";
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
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
          gap: 2,
        }}
      >
        <TextField
          id="firstName"
          label="First name"
          placeholder="John"
          value={formData.firstName}
          onChange={(e) =>
            setFormData({ ...formData, firstName: e.target.value })
          }
          error={!!errors.firstName}
          helperText={errors.firstName}
          required
          fullWidth
          size="small"
        />

        <TextField
          id="lastName"
          label="Last name"
          placeholder="Doe"
          value={formData.lastName}
          onChange={(e) =>
            setFormData({ ...formData, lastName: e.target.value })
          }
          error={!!errors.lastName}
          helperText={errors.lastName}
          required
          fullWidth
          size="small"
        />
      </Box>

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

      <PasswordInput
        id="confirmPassword"
        label="Confirm Password *"
        value={formData.confirmPassword}
        onChange={(value) =>
          setFormData({ ...formData, confirmPassword: value })
        }
        placeholder="Re-enter your password"
        required
        showStrength={false}
        matchValue={formData.password}
        showMatchIndicator={true}
      />
    </>
  );
}
