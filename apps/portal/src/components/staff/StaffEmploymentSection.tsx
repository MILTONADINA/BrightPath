import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Box } from "@mui/material";

interface EmploymentFormData {
  employee_id: string;
  role: string;
  designation: string;
  employee_type: "teaching" | "administrative" | "support";
  department_id: string;
  hire_date: string;
  salary: string;
  qualifications: string;
}

interface StaffEmploymentSectionProps {
  formData: EmploymentFormData;
  onChange: (patch: Partial<EmploymentFormData>) => void;
  departments: unknown[] | undefined;
}

export function StaffEmploymentSection({ formData, onChange, departments }: StaffEmploymentSectionProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Employment Information</Box>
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
          <Select
            value={formData.role}
            onValueChange={(value) => onChange({ role: value })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="teacher">Teacher</SelectItem>
              <SelectItem value="admin">Administrator</SelectItem>
              <SelectItem value="principal">Principal</SelectItem>
              <SelectItem value="support">Support Staff</SelectItem>
            </SelectContent>
          </Select>
        </Box>
      </Box>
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
            onValueChange={(value) => onChange({ employee_type: value as "teaching" | "administrative" | "support" })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="teaching">Teaching Staff</SelectItem>
              <SelectItem value="administrative">Administrative Staff</SelectItem>
              <SelectItem value="support">Support Staff</SelectItem>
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
                      <Box component="span" sx={{ fontWeight: 500 }}>{(dept as { name: string }).name}</Box>
                      <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{(dept as { code: string }).code}</Box>
                    </Box>
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            {departments?.length === 0
              ? "Create departments from the Staff page to organize staff members"
              : "Assign staff to a department for better organization"}
          </Box>
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="hire_date">Hire Date</Label>
          <Input
            id="hire_date"
            type="date"
            value={formData.hire_date}
            onChange={(e) => onChange({ hire_date: e.target.value })}
          />
        </Box>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="salary">Salary (KES)</Label>
          <Input
            id="salary"
            type="number"
            min="0"
            step="0.01"
            value={formData.salary}
            onChange={(e) => onChange({ salary: e.target.value })}
          />
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="qualifications">Qualifications</Label>
          <Input
            id="qualifications"
            value={formData.qualifications}
            onChange={(e) => onChange({ qualifications: e.target.value })}
            placeholder="e.g., B.Ed Mathematics, M.Sc Physics"
          />
        </Box>
      </Box>
    </Box>
  );
}
