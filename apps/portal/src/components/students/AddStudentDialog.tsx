import { useEffect } from 'react';
import Box from '@mui/material/Box';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/useToast';
import { useClassSections, useAcademicYears } from '@/hooks/useAcademicData';
import { useAuth } from '@/contexts/AuthContext';
import { useQuotaCheck, QUOTA_KEYS } from '@/hooks/useQuotaCheck';
import { useCreateStudent } from '@/hooks/useStudents';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { toCreateStudentInput } from '@/lib/api/students/create-input';
import { tenantToday } from '@/lib/date/tenant-day';

import { addStudentFormSchema, type AddStudentFormValues } from './addStudentSchema';
import {
  AddStudentGuardianFields,
  AddStudentMedicalAndEnrollmentFields,
} from './AddStudentGuardianFields';
import { OfflineFormBoundary } from "@/components/offline/OfflineFormBoundary";

interface AddStudentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const studentDefaults = (admissionDate = ''): AddStudentFormValues => ({
  full_name: '',
  email: '',
  phone: '',
  date_of_birth: '',
  gender: 'male',
  admission_number: '',
  admission_date: admissionDate,
  guardian_name: '',
  guardian_phone: '',
  guardian_email: '',
  guardian_relationship: 'Father',
  medical_info: '',
  class_section_id: '',
  academic_year_id: '',
});

export function AddStudentDialog({ open, onOpenChange }: AddStudentDialogProps) {
  const { toast } = useToast();
  const _queryClient = useQueryClient();
  const { profile } = useAuth();
  const classSectionsQuery = useClassSections();
  const academicYearsQuery = useAcademicYears();
  const { data: classSections } = classSectionsQuery;
  const { data: academicYears } = academicYearsQuery;
  const { checkQuota, isChecking } = useQuotaCheck();
  const { locale, isLoading: isTenantConfigLoading } = useTenantConfig();

  const form = useForm<AddStudentFormValues>({
    resolver: zodResolver(addStudentFormSchema),
    defaultValues: studentDefaults(isTenantConfigLoading ? '' : tenantToday(locale.timezone)),
  });

  useEffect(() => {
    // Admission is a tenant calendar day (@db.Date): wait for the canonical
    // IANA zone instead of pinning the form to UTC or the device (INV-TIME-001).
    if (!isTenantConfigLoading && !form.getValues('admission_date')) {
      form.setValue('admission_date', tenantToday(locale.timezone));
    }
  }, [form, isTenantConfigLoading, locale.timezone]);

  const { mutate: createStudent, isPending: isCreating } = useCreateStudent();

  const onSubmit = async (values: AddStudentFormValues) => {
    try {
      if (!profile?.school_id) {
        toast({
          title: 'Error',
          description: 'You must have a school assigned to add students. Contact your administrator.',
          variant: 'destructive',
        });
        return;
      }

      const quotaStatus = await checkQuota(QUOTA_KEYS.MAX_STUDENTS, 1, {
        showToast: true,
        customMessage: "You've reached your student limit. Upgrade your plan to add more students.",
      });

      if (!quotaStatus.allowed) return;

      // Map the form to the exact CreateStudentDto whitelist. organization_id /
      // tenant_id are derived server-side from the authenticated user, so they
      // are intentionally not sent. Raw form keys (full_name, guardian_name,
      // medical_info) are rejected by the backend — toCreateStudentInput drops
      // and translates them.
      createStudent(toCreateStudentInput(values), {
        onSuccess: () => {
          toast({ title: 'Success', description: 'Student added successfully' });
          form.reset(studentDefaults(isTenantConfigLoading ? '' : tenantToday(locale.timezone)));
          onOpenChange(false);
        },
        onError: (_error) => {
          // toast handling is already in the hook
        },
      });
    } catch (error: unknown) {
      toast({ title: 'Error', description: error instanceof Error ? error.message : 'Failed to add student', variant: 'destructive' });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Add New Student</DialogTitle>
          <DialogDescription>Enter student information and guardian details</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <Box
            component="form"
            onSubmit={(e) => { void form.handleSubmit(onSubmit)(e); }}
            sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}
          >
            {/* Student Information */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="h3" sx={{ fontWeight: 500 }}>
                Student Information
              </Box>

              <Box
                sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}
              >
                <FormField
                  control={form.control}
                  name="full_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl>
                        <Input placeholder="John Doe" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="admission_number"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Admission Number</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., ADM2025001, STU-001" {...field} />
                      </FormControl>
                      <FormDescription>Unique identifier for the student</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Box>

              <Box
                sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}
              >
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email (Optional)</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="student@school.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone (Optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="+254712345678 or 0712345678" {...field} />
                      </FormControl>
                      <FormDescription>Include country code if international</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Box>

              <Box
                sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}
              >
                <FormField
                  control={form.control}
                  name="date_of_birth"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Date of Birth</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="gender"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Gender</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="male">Male</SelectItem>
                          <SelectItem value="female">Female</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="admission_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Admission Date</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Box>
            </Box>

            <AddStudentGuardianFields form={form} />
            <AddStudentMedicalAndEnrollmentFields
              form={form}
              classSections={classSections}
              academicYears={academicYears}
              isLoading={classSectionsQuery.isLoading || academicYearsQuery.isLoading}
              error={(classSectionsQuery.error ?? academicYearsQuery.error) as Error | null}
              onRetry={() => {
                void classSectionsQuery.refetch();
                void academicYearsQuery.refetch();
              }}
            />

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <OfflineFormBoundary workflowId="students.add" dataClass="learner_record"><Button type="submit" disabled={isCreating || isChecking}>
                {isChecking ? 'Checking quota...' : isCreating ? 'Adding...' : 'Add Student'}
              </Button></OfflineFormBoundary>
            </Box>
          </Box>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
