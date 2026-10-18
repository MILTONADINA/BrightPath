import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Box } from '@mui/material';
import { STAFF_ROLE_OPTIONS } from '@/lib/constants/roles';

export type StaffEmploymentType = 'full_time' | 'part_time' | 'contract' | 'intern' | 'consultant';

interface EmploymentFormData {
  employee_id: string;
  role: string;
  designation: string;
  employee_type: StaffEmploymentType;
  department_id: string;
  hire_date: string;
  salary: string;
}

interface StaffEmploymentSectionProps {
  formData: EmploymentFormData;
  onChange: (patch: Partial<EmploymentFormData>) => void;
  departments: unknown[] | undefined;
  mode?: 'create' | 'edit';
  currencyCode?: string;
}

export function StaffEmploymentSection({
  formData,
  onChange,
  departments,
  mode = 'create',
  currencyCode,
}: StaffEmploymentSectionProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>
        Employment Information
      </Box>
      {mode === 'create' && (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="employee_id">Employee ID *</Label>
            <Input
              id="employee_id"
              value={formData.employee_id}
              onChange={(e) => onChange({ employee_id: e.target.value })}
              required
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="role">Role *</Label>
            <Select value={formData.role} onValueChange={(value) => onChange({ role: value })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STAFF_ROLE_OPTIONS.map((role) => (
                  <SelectItem key={role.value} value={role.value}>
                    {role.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </Box>
      )}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="designation">Designation</Label>
          <Select
            value={formData.designation}
            onValueChange={(value) => onChange({ designation: value })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select designation" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">None</SelectItem>
              <SelectItem value="class_teacher">Class Teacher</SelectItem>
              <SelectItem value="subject_teacher">Subject Teacher</SelectItem>
              <SelectItem value="hod">Head of Department (HOD)</SelectItem>
              <SelectItem value="senior_master">Senior Master</SelectItem>
              <SelectItem value="senior_mistress">Senior Mistress</SelectItem>
              <SelectItem value="dos">Director of Studies (DOS)</SelectItem>
              <SelectItem value="deputy_principal">Deputy Principal</SelectItem>
              <SelectItem value="form_master">Form Master</SelectItem>
              <SelectItem value="games_master">Games Master</SelectItem>
              <SelectItem value="guidance_counselor">Guidance Counselor</SelectItem>
              <SelectItem value="librarian">Librarian</SelectItem>
              <SelectItem value="bursar">Bursar</SelectItem>
              <SelectItem value="registrar">Registrar</SelectItem>
              <SelectItem value="secretary">Secretary</SelectItem>
              <SelectItem value="security">Security Officer</SelectItem>
              <SelectItem value="nurse">School Nurse</SelectItem>
              <SelectItem value="clerk">Clerk</SelectItem>
              <SelectItem value="driver">Driver</SelectItem>
              <SelectItem value="cleaner">Cleaner</SelectItem>
            </SelectContent>
          </Select>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Staff position within the school hierarchy
          </Box>
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="employee_type">Employee Type</Label>
          <Select
            value={formData.employee_type}
            onValueChange={(value) => onChange({ employee_type: value as StaffEmploymentType })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="full_time">Full-time</SelectItem>
              <SelectItem value="part_time">Part-time</SelectItem>
              <SelectItem value="contract">Contract</SelectItem>
              <SelectItem value="intern">Intern</SelectItem>
              <SelectItem value="consultant">Consultant</SelectItem>
            </SelectContent>
          </Select>
        </Box>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="department_id">Department (Optional)</Label>
          <Select
            value={formData.department_id}
            onValueChange={(value) => onChange({ department_id: value })}
          >
            <SelectTrigger sx={{ bgcolor: 'background.default' }}>
              <SelectValue placeholder="Select department (optional)" />
            </SelectTrigger>
            <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
              <SelectItem value="">None (assign later)</SelectItem>
              {departments?.length === 0 ? (
                <Box sx={{ p: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                  No departments found. You can create departments from the Staff page.
                </Box>
              ) : (
                departments?.map((dept: unknown) => (
                  <SelectItem key={(dept as { id: string }).id} value={(dept as { id: string }).id}>
                    <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                      <Box component="span" sx={{ fontWeight: 500 }}>
                        {(dept as { name: string }).name}
                      </Box>
                      <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        {(dept as { code: string }).code}
                      </Box>
                    </Box>
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            {departments?.length === 0
              ? 'Create departments from the Staff page to organize staff members'
              : 'Assign staff to a department for better organization'}
          </Box>
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="hire_date">Hire Date *</Label>
          <Input
            id="hire_date"
            type="date"
            value={formData.hire_date}
            onChange={(e) => onChange({ hire_date: e.target.value })}
            required
          />
        </Box>
      </Box>
      {mode === 'edit' && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="salary">
            {currencyCode ? `Salary (${currencyCode})` : 'Salary currency unavailable'}
          </Label>
          <Input
            id="salary"
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            value={formData.salary}
            onChange={(e) => onChange({ salary: e.target.value })}
            disabled={!currencyCode}
            aria-describedby="salary-format"
          />
          <Box
            id="salary-format"
            component="p"
            sx={{ fontSize: '0.75rem', color: 'text.secondary' }}
          >
            Enter a non-negative amount with exactly two decimal places.
          </Box>
        </Box>
      )}
    </Box>
  );
}
