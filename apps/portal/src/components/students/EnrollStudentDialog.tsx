import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCreateEnrollment } from '@/hooks/useEnrollments';
import { useAcademicYears, useClassSections } from '@/hooks/useAcademicData';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/contexts/AuthContext';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { tenantToday } from '@/lib/date/tenant-day';
import { ClassSectionWithDetails } from '@/types/database';
import { ErrorState } from '@/components/shared/ErrorState';
import { prodConsole } from "@/lib/production-logger";

interface EnrollStudentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentId: string;
  studentName: string;
}

const enrollmentDefaults = (enrollmentDate = '') => ({
  class_section_id: '',
  academic_year_id: '',
  enrollment_date: enrollmentDate,
});

export function EnrollStudentDialog({
  open,
  onOpenChange,
  studentId,
  studentName,
}: EnrollStudentDialogProps) {
  const createEnrollment = useCreateEnrollment();
  const academicYearsQuery = useAcademicYears();
  const classSectionsQuery = useClassSections();
  const { data: academicYears } = academicYearsQuery;
  const { data: classSections } = classSectionsQuery;
  useAuth();
  const { locale, isLoading: isTenantConfigLoading } = useTenantConfig();

  const [formData, setFormData] = useState(() =>
    enrollmentDefaults(isTenantConfigLoading ? '' : tenantToday(locale.timezone))
  );

  useEffect(() => {
    // `student_enrollments.enrollment_date` is @db.Date: wait for the tenant's
    // IANA zone instead of deriving the default from UTC/device time (INV-TIME-001).
    if (!isTenantConfigLoading) {
      setFormData((current) =>
        current.enrollment_date
          ? current
          : { ...current, enrollment_date: tenantToday(locale.timezone) }
      );
    }
  }, [isTenantConfigLoading, locale.timezone]);

  // Get current academic year
  const currentYear = academicYears?.find((year) => year.is_current);

  // The backend CreateEnrollmentDto requires a non-empty UUID academic_year_id
  // (@IsNotEmpty @IsUUID). The dropdown defaults to the current year, but when
  // no year is flagged is_current the user must pick one explicitly — otherwise
  // we would POST academic_year_id:"" and get an opaque 400.
  const resolvedAcademicYearId = formData.academic_year_id || currentYear?.id || '';

  const handleSubmit = async (e: React.FormEvent) => {
    try {
      e.preventDefault();

      // grade_level_id is required by the backend CreateEnrollmentDto (@IsNotEmpty
      // @IsUUID). The dialog only collects the class section, so derive the grade
      // level from the chosen section (the classes row carries grade_level_id).
      const selectedSection = classSections?.find(
        (section: ClassSectionWithDetails) => section.id === formData.class_section_id
      );

      // tenant_id is automatically added by useCreateEnrollment hook
      await createEnrollment.mutateAsync({
        student_id: studentId,
        class_section_id: formData.class_section_id,
        grade_level_id: selectedSection?.grade_level_id ?? '',
        academic_year_id: resolvedAcademicYearId,
        enrollment_date: formData.enrollment_date,
        status: 'active',
      });

      // Reset and close
      setFormData(enrollmentDefaults(isTenantConfigLoading ? '' : tenantToday(locale.timezone)));
      onOpenChange(false);
    } catch (error: unknown) {
      // useCreateEnrollment.onError already toasts; log for diagnostics.
      prodConsole.error("[EnrollStudentDialog] Submit failed:", error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle sx={{ fontSize: { sm: '1.25rem' }, fontWeight: 700 }}>
            Enroll Student
          </DialogTitle>
          <DialogDescription sx={{ fontSize: { sm: '0.875rem' } }}>
            Enroll <strong>{studentName}</strong> in a class section
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { void handleSubmit(e); }}>
          <Box
            sx={{
              display: { xs: 'flex', sm: 'flex' },
              flexDirection: { xs: 'column', sm: 'column' },
              gap: { xs: 2, sm: 2 },
              py: { xs: 2, sm: 2 },
            }}
          >
            {academicYearsQuery.isLoading || classSectionsQuery.isLoading ? (
              <Box role="status">Loading enrollment options…</Box>
            ) : academicYearsQuery.error || classSectionsQuery.error ? (
              <ErrorState
                error={(academicYearsQuery.error ?? classSectionsQuery.error) as Error}
                title="Enrollment options unavailable"
                retry={() => {
                  void academicYearsQuery.refetch();
                  void classSectionsQuery.refetch();
                }}
              />
            ) : !academicYears || academicYears.length === 0 ? (
              <Box
                sx={{
                  borderRadius: 1,
                  border: 1,
                  borderColor: 'error.main',
                  p: 2,
                  bgcolor: 'error.light',
                  opacity: 0.9,
                }}
              >
                <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
                  No academic years found. Please create an academic year first in Academic Setup.
                </Box>
              </Box>
            ) : !classSections || classSections.length === 0 ? (
              <Box
                sx={{
                  borderRadius: 1,
                  border: 1,
                  borderColor: 'error.main',
                  p: 2,
                  bgcolor: 'error.light',
                  opacity: 0.9,
                }}
              >
                <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'error.main' }}>
                  No class sections found. Please create class sections first in Academic Setup.
                </Box>
              </Box>
            ) : (
              <>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="class_section_id" sx={{ fontSize: { sm: '0.875rem' } }}>
                    Class Section *
                  </Label>
                  <Select
                    value={formData.class_section_id}
                    onValueChange={(value) => setFormData({ ...formData, class_section_id: value })}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select class section" />
                    </SelectTrigger>
                    <SelectContent>
                      {classSections.map((section: ClassSectionWithDetails) => (
                        <SelectItem key={section.id} value={section.id}>
                          {section.name}{' '}
                          {section.programs?.name ? `(${section.programs.name})` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="academic_year_id">Academic Year {currentYear ? '' : '*'}</Label>
                  <Select
                    value={resolvedAcademicYearId}
                    onValueChange={(value) => setFormData({ ...formData, academic_year_id: value })}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={currentYear?.name || 'Select academic year'} />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.isArray(academicYears) &&
                        academicYears.map((year) => (
                          <SelectItem key={year.id} value={year.id}>
                            {year.name} {year.is_current ? '(Current)' : ''}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    {currentYear
                      ? 'Defaults to current academic year'
                      : 'No current academic year set — please select one'}
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="enrollment_date">Enrollment Date</Label>
                  <Input
                    id="enrollment_date"
                    type="date"
                    value={formData.enrollment_date}
                    onChange={(e) => setFormData({ ...formData, enrollment_date: e.target.value })}
                  />
                </Box>
              </>
            )}
          </Box>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              sx={{
                minHeight: { sm: '40px' },
                fontSize: { sm: '0.875rem' },
                width: { sm: 'auto' },
                touchAction: 'manipulation',
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                createEnrollment.isPending ||
                academicYearsQuery.isLoading ||
                classSectionsQuery.isLoading ||
                Boolean(academicYearsQuery.error || classSectionsQuery.error) ||
                !academicYears ||
                academicYears.length === 0 ||
                !classSections ||
                classSections.length === 0 ||
                !formData.class_section_id ||
                !resolvedAcademicYearId
              }
              sx={{
                minHeight: { sm: '40px' },
                fontSize: { sm: '0.875rem' },
                width: { sm: 'auto' },
                touchAction: 'manipulation',
              }}
            >
              {createEnrollment.isPending ? 'Enrolling...' : 'Enroll Student'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
