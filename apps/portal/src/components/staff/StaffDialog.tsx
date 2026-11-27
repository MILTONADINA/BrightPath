import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useCreateStaff, useUpdateStaff, useDepartments } from '@/hooks/queries/useStaff';
import { prodConsole } from '@/lib/production-logger';
import type { StaffMember } from '@/types/common';
import type { Staff } from '@/lib/api/staff';
import { Box } from '@mui/material';
import { useTenantConfig } from '@/hooks/useTenantConfig';

import { StaffPersonalInfoSection } from './StaffPersonalInfoSection';
import { StaffEmploymentSection, type StaffEmploymentType } from './StaffEmploymentSection';
import { isSalaryInputValid, salaryForEdit, salaryForPatch } from './staffSalary';

interface CreateStaffDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staff?: Staff | StaffMember | null;
}

export function CreateStaffDialog({ open, onOpenChange, staff }: CreateStaffDialogProps) {
  const createMutation = useCreateStaff();
  const updateMutation = useUpdateStaff();
  const { data: departments } = useDepartments();
  const { currency, isLoading: isTenantConfigLoading } = useTenantConfig();

  const [formData, setFormData] = useState({
    employee_id: '',
    role: 'teacher',
    department_id: '',
    hire_date: '',
    salary: '',
    designation: '',
    employee_type: 'full_time' as StaffEmploymentType,
    full_name: '',
    email: '',
    phone: '',
    date_of_birth: '',
    address: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
  });

  useEffect(() => {
    if (staff) {
      const canonical = 'staff_number' in staff;
      setFormData({
        employee_id: canonical ? staff.staff_number : staff.employee_number || '',
        role: 'teacher',
        department_id: canonical
          ? departments?.find((department) => department.name === staff.department)?.id || ''
          : staff.department_id || '',
        hire_date: staff.hire_date?.slice(0, 10) || '',
        salary: canonical ? salaryForEdit(staff.salary) : '',
        designation: staff.designation || '',
        employee_type: staff.employee_type || 'full_time',
        full_name: staff.profiles?.full_name || '',
        email: staff.profiles?.email || '',
        phone: canonical ? staff.phone : staff.profiles?.phone || '',
        date_of_birth: canonical ? staff.date_of_birth?.slice(0, 10) || '' : '',
        address: canonical ? staff.address || '' : '',
        emergency_contact_name: canonical ? staff.emergency_contact_name || '' : '',
        emergency_contact_phone: canonical ? staff.emergency_contact_phone || '' : '',
      });
    } else {
      setFormData({
        employee_id: '',
        role: 'teacher',
        department_id: '',
        hire_date: '',
        salary: '',
        designation: '',
        employee_type: 'full_time',
        full_name: '',
        email: '',
        phone: '',
        date_of_birth: '',
        address: '',
        emergency_contact_name: '',
        emergency_contact_phone: '',
      });
    }
  }, [staff, open, departments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (staff) {
        // PATCH /staff/:id whitelists the snake_case `staff` columns
        // (UpdateStaffDto). updateStaff() PATCHes a Partial<Staff>, so send that
        // shape directly — omitting empty optionals (the DTO @IsString/@IsDateString
        // reject null/empty). Name/email live on `profiles`, not `staff`, so they
        // are intentionally not sent through this endpoint.
        await updateMutation.mutateAsync({
          id: staff.id,
          data: {
            designation: formData.designation || undefined,
            employee_type: formData.employee_type,
            // staff.department is a NAME string column (UpdateStaffDto.department,
            // @db.VarChar(50)), but the <Select> binds the department's UUID. Resolve
            // the selected UUID back to its name before sending so we don't clobber
            // the human-readable department name with a raw 36-char UUID.
            department:
              departments?.find((d) => d.id === formData.department_id)?.name || undefined,
            hire_date: formData.hire_date || undefined,
            phone: formData.phone || undefined,
            address: formData.address || undefined,
            emergency_contact_name: formData.emergency_contact_name || undefined,
            emergency_contact_phone: formData.emergency_contact_phone || undefined,
            date_of_birth: formData.date_of_birth || undefined,
            salary: salaryForPatch(formData.salary),
          },
        });
      } else {
        // POST /staff @Body() is CreateStaffDto (camelCase). The global
        // ValidationPipe (forbidNonWhitelisted) rejects snake_case keys, and
        // departmentId is @IsUUID() — pass `undefined` (NOT null/"") when empty.
        await createMutation.mutateAsync({
          fullName: formData.full_name,
          email: formData.email,
          role: formData.role,
          phone: formData.phone || undefined,
          staffNumber: formData.employee_id,
          departmentId: formData.department_id || undefined,
          hireDate: formData.hire_date,
          designation: formData.designation || undefined,
          employeeType: formData.employee_type,
          dateOfBirth: formData.date_of_birth || undefined,
        });
      }
      onOpenChange(false);
    } catch (error) {
      prodConsole.error('Failed to save staff:', error);
    }
  };

  const updateFormData = (patch: Partial<typeof formData>) => {
    setFormData((prev) => ({ ...prev, ...patch }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '4xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>{staff ? 'Edit Staff Member' : 'Add Staff Member'}</DialogTitle>
          <DialogDescription>
            {staff ? 'Update staff member information' : 'Add a new staff member to your school'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { void handleSubmit(e); /* handleSubmit catches its own errors */ }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
            <StaffPersonalInfoSection
              formData={formData}
              onChange={updateFormData}
              mode={staff ? 'edit' : 'create'}
            />
            <StaffEmploymentSection
              formData={formData}
              onChange={updateFormData}
              departments={departments}
              mode={staff ? 'edit' : 'create'}
              currencyCode={isTenantConfigLoading ? undefined : currency.code}
            />

            {formData.role === 'teacher' && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>
                  Teaching Assignment
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Subjects and classes are assigned from the Timetable, where each assignment is
                  tied to a schedule slot. Teaching assignments are not saved from this form.
                </Box>
              </Box>
            )}
          </Box>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                createMutation.isPending ||
                updateMutation.isPending ||
                (Boolean(staff) && (isTenantConfigLoading || !isSalaryInputValid(formData.salary)))
              }
            >
              {(createMutation.isPending || updateMutation.isPending) && 'Saving...'}
              {!createMutation.isPending &&
                !updateMutation.isPending &&
                (staff ? 'Update Staff' : 'Add Staff')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
