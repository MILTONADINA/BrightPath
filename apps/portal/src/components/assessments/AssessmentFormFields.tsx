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
import { UseFormReturn } from "react-hook-form";

interface AssessmentFormData {
  name: string;
  assessment_type: string;
  class_section_id: string;
  course_id: string;
  term_id: string;
  date: string;
  max_marks: string;
  passing_marks: string;
}

interface AssessmentFormFieldsProps {
  form: UseFormReturn<AssessmentFormData>;
  courses: Array<{ id: string; name: string; code: string }> | undefined;
  terms: Array<{ id: string; name: string }> | undefined;
}

export function AssessmentFormExtraFields({ form, courses: _courses, terms }: AssessmentFormFieldsProps) {
  return (
    <>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: { xs: 2, sm: 1.5 } }}>
        <FormField
          control={form.control}
          name="term_id"
          render={({ field }) => (
            <FormItem>
              <FormLabel sx={{ fontSize: { sm: '0.875rem' } }}>Term</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger sx={{ fontSize: { sm: '0.875rem' }, minHeight: '48px' }}>
                    <SelectValue placeholder="Select term" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {terms?.map((term) => (
                    <SelectItem key={term.id} value={term.id}>
                      {term.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="date"
          render={({ field }) => (
            <FormItem>
              <FormLabel sx={{ fontSize: { sm: '0.875rem' } }}>Date</FormLabel>
              <FormControl>
                <Input
                  type="date"
                  {...field}
                  sx={{ fontSize: { sm: '0.875rem' }, minHeight: '48px' }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: { xs: 2, sm: 1.5 } }}>
        <FormField
          control={form.control}
          name="max_marks"
          render={({ field }) => (
            <FormItem>
              <FormLabel sx={{ fontSize: { sm: '0.875rem' } }}>
                Total Marks
              </FormLabel>
              <FormControl>
                <Input
                  type="number"
                  placeholder="100"
                  {...field}
                  sx={{ fontSize: { sm: '0.875rem' }, minHeight: '48px' }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="passing_marks"
          render={({ field }) => (
            <FormItem>
              <FormLabel sx={{ fontSize: { sm: '0.875rem' } }}>
                Passing Marks
              </FormLabel>
              <FormControl>
                <Input
                  type="number"
                  placeholder="40"
                  {...field}
                  sx={{ fontSize: { sm: '0.875rem' }, minHeight: '48px' }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </Box>
    </>
  );
}
