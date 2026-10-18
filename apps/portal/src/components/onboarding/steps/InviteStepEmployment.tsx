import Box from "@mui/material/Box";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { format } from "date-fns";
import type { StaffRoleOption } from "@/lib/constants/roles";
import type { UseFormRegister, FieldErrors, UseFormWatch, UseFormSetValue } from "react-hook-form";
import type { InviteFormData } from "./InviteUserWizard";

interface InviteStepEmploymentProps {
  register: UseFormRegister<InviteFormData>;
  errors: FieldErrors<InviteFormData>;
  watch: UseFormWatch<InviteFormData>;
  setValue: UseFormSetValue<InviteFormData>;
  departments: Array<{ id: string; name: string }>;
  roleOptions: readonly StaffRoleOption[];
}

export function InviteStepEmployment({ register, errors, watch, setValue, departments, roleOptions }: InviteStepEmploymentProps) {
  const selectedRole = watch("role");
  const selectedHireDate = watch("hire_date");

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="employee_number">Employee Number</Label>
        <Input
          id="employee_number"
          {...register("employee_number")}
          placeholder="EMP001"
        />
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label>Hire Date *</Label>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              sx={{ width: '100%', justifyContent: 'flex-start', textAlign: 'left', fontWeight: 400, color: !selectedHireDate ? 'text.secondary' : 'text.primary' }}
            >
              <CalendarMonthIcon sx={{ mr: 1, height: 16, width: 16 }} />
              {selectedHireDate ? format(selectedHireDate, "PPP") : "Pick a date"}
            </Button>
          </PopoverTrigger>
          <PopoverContent sx={{ width: 'auto', p: 0 }}>
            <Calendar
              mode="single"
              selected={selectedHireDate}
              onSelect={(date) => {
                if (date) setValue("hire_date", date);
              }}
              initialFocus
            />
          </PopoverContent>
        </Popover>
        {errors.hire_date && (
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.hire_date.message}</Box>
        )}
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="role">
          Role <Box component="span" sx={{ color: 'error.main' }}>*</Box>
        </Label>
        <Select
          value={selectedRole}
          onValueChange={(value) => setValue("role", value)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {roleOptions.map((role) => (
                <SelectItem key={role.value} value={role.value}>
                  {role.label}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
        {errors.role && (
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.role.message}</Box>
        )}
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label>Department</Label>
        <Select
          value={watch("department_id")}
          onValueChange={(value) => setValue("department_id", value)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select department" />
          </SelectTrigger>
          <SelectContent>
            {departments.map((dept) => (
              <SelectItem key={dept.id} value={dept.id}>
                {dept.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="designation">Job Title (Optional)</Label>
        <Input
          id="designation"
          {...register("designation")}
          placeholder="Senior Mathematics Teacher"
        />
      </Box>

      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
        The invitation will be delivered by email with a secure link where the
        user creates their password.
      </Box>
    </Box>
  );
}
