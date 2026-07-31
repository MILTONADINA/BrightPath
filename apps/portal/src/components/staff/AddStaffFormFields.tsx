import Box from "@mui/material/Box";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { STAFF_ROLE_OPTIONS, type StaffRoleOption } from "@/lib/constants/roles";
import type { UseFormReturn } from "react-hook-form";
import type { StaffFormData } from "./addStaffSchema";

interface AddStaffFormFieldsProps {
  form: UseFormReturn<StaffFormData>;
  departments: Array<{ id: string; name: string; code?: string }>;
  isDepartmentsLoading: boolean;
  roleOptions?: readonly StaffRoleOption[];
}

export function AddStaffFormFields({
  form,
  departments,
  isDepartmentsLoading,
  roleOptions = STAFF_ROLE_OPTIONS,
}: AddStaffFormFieldsProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, overflowY: 'auto', flex: 1, pr: 1, mr: -1 }}>
      <FormField
        control={form.control}
        name="full_name"
        render={({ field }) => (
          <FormItem>
            <FormLabel sx={{ fontSize: '0.75rem' }}>Full Name</FormLabel>
            <FormControl>
              <Input
                placeholder="John Smith"
                {...field}
                sx={{ height: 32, fontSize: '0.875rem' }}
              />
            </FormControl>
            <FormMessage sx={{ fontSize: '0.75rem' }} />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="email"
        render={({ field }) => (
          <FormItem>
            <FormLabel sx={{ fontSize: '0.75rem' }}>Email</FormLabel>
            <FormControl>
              <Input
                type="email"
                placeholder="john.smith@school.com"
                {...field}
                required
                sx={{ height: 32, fontSize: '0.875rem' }}
              />
            </FormControl>
            <FormMessage sx={{ fontSize: '0.75rem' }} />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="phone"
        render={({ field }) => (
          <FormItem>
            <FormLabel sx={{ fontSize: '0.75rem' }}>Phone (Optional)</FormLabel>
            <FormControl>
              <Input
                placeholder="+254712345678"
                {...field}
                sx={{ height: 32, fontSize: '0.875rem' }}
              />
            </FormControl>
            <FormMessage sx={{ fontSize: '0.75rem' }} />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="role"
        render={({ field }) => (
          <FormItem>
            <FormLabel sx={{ fontSize: '0.75rem' }}>Role</FormLabel>
            <Select
              onValueChange={field.onChange}
              defaultValue={field.value}
            >
              <FormControl>
                <SelectTrigger sx={{ height: 32, fontSize: '0.875rem' }}>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {roleOptions.map((role) => (
                  <SelectItem
                    key={role.value}
                    value={role.value}
                    sx={{ fontSize: '0.875rem' }}
                  >
                    {role.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage sx={{ fontSize: '0.75rem' }} />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="department_id"
        render={({ field }) => (
          <FormItem>
            <FormLabel sx={{ fontSize: '0.75rem' }}>
              Department (Optional)
            </FormLabel>
            <Select
              onValueChange={field.onChange}
              value={field.value ?? undefined}
            >
              <FormControl>
                <SelectTrigger
                  sx={{ height: 32, fontSize: '0.875rem' }}
                  disabled={isDepartmentsLoading}
                >
                  <SelectValue
                    placeholder={
                      isDepartmentsLoading
                        ? "Loading departments..."
                        : departments.length === 0
                          ? "No departments found"
                          : "Select department"
                    }
                  />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {departments.length === 0 ? (
                  <SelectItem
                    value="no-dept"
                    disabled
                    sx={{ fontSize: '0.875rem', color: 'text.secondary' }}
                  >
                    No departments available
                  </SelectItem>
                ) : (
                  departments?.map((dept, index: number) => {
                    const deptId = dept.id;
                    const deptName = dept.name || "Unknown";
                    const deptCode = dept.code || "";
                    const key = deptId || `dept-${index}`;
                    const value = deptId || "";

                    return (
                      <SelectItem
                        key={key}
                        value={value}
                        sx={{ fontSize: '0.875rem' }}
                      >
                        {deptName} ({deptCode})
                      </SelectItem>
                    );
                  })
                )}
              </SelectContent>
            </Select>
            <FormMessage sx={{ fontSize: '0.75rem' }} />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="hire_date"
        render={({ field }) => (
          <FormItem>
            <FormLabel sx={{ fontSize: '0.75rem' }}>Hire Date</FormLabel>
            <FormControl>
              <Input type="date" {...field} sx={{ height: 32, fontSize: '0.875rem' }} />
            </FormControl>
            <FormMessage sx={{ fontSize: '0.75rem' }} />
          </FormItem>
        )}
      />
    </Box>
  );
}
