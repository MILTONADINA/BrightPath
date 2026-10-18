import Box from '@mui/material/Box';
import type { UseFormReturn } from 'react-hook-form';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { AddStudentFormValues } from './addStudentSchema';
import { ErrorState } from '@/components/shared/ErrorState';

interface GuardianFieldsProps {
  form: UseFormReturn<AddStudentFormValues>;
}

export function AddStudentGuardianFields({ form }: GuardianFieldsProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box component="h3" sx={{ fontWeight: 500 }}>
        Guardian Information
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
        <FormField
          control={form.control}
          name="guardian_name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Guardian Name</FormLabel>
              <FormControl>
                <Input placeholder="Jane Doe" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="guardian_relationship"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Relationship</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select relationship" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="Father">Father</SelectItem>
                  <SelectItem value="Mother">Mother</SelectItem>
                  <SelectItem value="Guardian">Guardian</SelectItem>
                  <SelectItem value="Uncle">Uncle</SelectItem>
                  <SelectItem value="Aunt">Aunt</SelectItem>
                  <SelectItem value="Grandfather">Grandfather</SelectItem>
                  <SelectItem value="Grandmother">Grandmother</SelectItem>
                  <SelectItem value="Sibling">Sibling</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
              <FormDescription>Guardian's relationship to student</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
        <FormField
          control={form.control}
          name="guardian_email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Guardian Email</FormLabel>
              <FormControl>
                <Input type="email" placeholder="parent@example.com" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="guardian_phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Guardian Phone</FormLabel>
              <FormControl>
                <Input placeholder="+254712345678 or 0712345678" {...field} />
              </FormControl>
              <FormDescription>Primary contact number for guardian</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </Box>
    </Box>
  );
}

interface MedicalAndEnrollmentFieldsProps {
  form: UseFormReturn<AddStudentFormValues>;
  classSections: { id: string; name: string }[] | undefined;
  academicYears: { id: string; name: string; is_current?: boolean }[] | undefined;
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
}

export function AddStudentMedicalAndEnrollmentFields({
  form,
  classSections,
  academicYears,
  isLoading,
  error,
  onRetry,
}: MedicalAndEnrollmentFieldsProps) {
  const enrollmentAvailable =
    !isLoading && !error && Boolean(classSections?.length && academicYears?.length);
  return (
    <>
      <FormField
        control={form.control}
        name="medical_info"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Medical Information (Optional)</FormLabel>
            <FormControl>
              <Textarea
                placeholder="Any allergies, medical conditions, or special needs..."
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box component="h3" sx={{ fontWeight: 500 }}>
          Class Enrollment (Optional)
        </Box>

        {isLoading && <Box role="status">Loading enrollment options…</Box>}
        {error && (
          <ErrorState error={error} title="Initial enrollment unavailable" retry={onRetry} />
        )}
        {!isLoading && !error && !enrollmentAvailable && (
          <Box role="status" sx={{ color: 'text.secondary' }}>
            Initial enrollment is unavailable until academic years and class sections exist.
          </Box>
        )}

        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
          <FormField
            control={form.control}
            name="academic_year_id"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Academic Year</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  value={field.value}
                  disabled={!enrollmentAvailable}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select academic year (optional)" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {academicYears?.map((year) => (
                      <SelectItem key={year.id} value={year.id}>
                        {year.name} {year.is_current && '(Current)'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormDescription>Select to enroll student in a class</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="class_section_id"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Class Section</FormLabel>
                <Select
                  onValueChange={field.onChange}
                  value={field.value}
                  disabled={!enrollmentAvailable}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select class (optional)" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {classSections?.map((section) => (
                      <SelectItem key={section.id} value={section.id}>
                        {section.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormDescription>Class to enroll the student into</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </Box>
      </Box>
    </>
  );
}
