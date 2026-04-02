import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/auth/PasswordInput";
import Box from "@mui/material/Box";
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
      <Box sx={{ gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: { sm: 2 } ,  display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 1.5 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="firstName" sx={{ fontSize: { sm: '1rem' } }}>
            First name *
          </Label>
          <Input
            id="firstName"
            type="text"
            placeholder="John"
            value={formData.firstName}
            onChange={(e) =>
              setFormData({ ...formData, firstName: e.target.value })
            }
            sx={{ height: { sm: 48 }, fontSize: '1rem' }}
            required
          />
          {errors.firstName && (
            <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
              {errors.firstName}
            </Box>
          )}
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="lastName" sx={{ fontSize: { sm: '1rem' } }}>
            Last name *
          </Label>
          <Input
            id="lastName"
            type="text"
            placeholder="Doe"
            value={formData.lastName}
            onChange={(e) =>
              setFormData({ ...formData, lastName: e.target.value })
            }
            sx={{ height: { sm: 48 }, fontSize: '1rem' }}
            required
          />
          {errors.lastName && (
            <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
              {errors.lastName}
            </Box>
          )}
        </Box>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="email" sx={{ fontSize: { sm: '1rem' } }}>
          Email address *
        </Label>
        <Input
          id="email"
          type="email"
          placeholder="admin@yourschool.edu"
          value={formData.email}
          onChange={(e) =>
            setFormData({ ...formData, email: e.target.value })
          }
          sx={{ height: { sm: 48 }, fontSize: '1rem' }}
          required
        />
        {errors.email && (
          <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
            {errors.email}
          </Box>
        )}
      </Box>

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
