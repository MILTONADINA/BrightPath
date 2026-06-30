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
import { ASSESSMENT_TYPES } from "@/lib/constants/grades";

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
  classes: Array<{ id: string; name: string }> | undefined;
  courses: Array<{ id: string; name: string; code: string }> | undefined;
  terms: Array<{ id: string; name: string }> | undefined;
}

const twoCol = {
  display: "grid",
  gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" },
  gap: { xs: 2, sm: 1.5 },
} as const;

const labelSx = { fontSize: { sm: "0.875rem" } } as const;
const triggerSx = { fontSize: { sm: "0.875rem" }, minHeight: "48px" } as const;
const inputSx = { fontSize: { sm: "0.875rem" }, minHeight: "48px" } as const;

export function AssessmentFormFields({
  form,
  classes,
  courses,
  terms,
}: AssessmentFormFieldsProps) {
  return (
    <>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel sx={labelSx}>Assessment Name</FormLabel>
            <FormControl>
              <Input
                placeholder="e.g. Mid-Term Mathematics"
                {...field}
                sx={inputSx}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <Box sx={twoCol}>
        <FormField
          control={form.control}
          name="assessment_type"
          render={({ field }) => (
            <FormItem>
              <FormLabel sx={labelSx}>Type</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger sx={triggerSx}>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {ASSESSMENT_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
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
          name="class_section_id"
          render={({ field }) => (
            <FormItem>
              <FormLabel sx={labelSx}>Class</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger sx={triggerSx}>
                    <SelectValue placeholder="Select class" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {classes?.map((cls) => (
                    <SelectItem key={cls.id} value={cls.id}>
                      {cls.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
      </Box>

      <Box sx={twoCol}>
        <FormField
          control={form.control}
          name="course_id"
          render={({ field }) => (
            <FormItem>
              <FormLabel sx={labelSx}>Course</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger sx={triggerSx}>
                    <SelectValue placeholder="Select course" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {courses?.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.name}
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
          name="term_id"
          render={({ field }) => (
            <FormItem>
              <FormLabel sx={labelSx}>Term</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger sx={triggerSx}>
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
      </Box>

      <Box sx={twoCol}>
        <FormField
          control={form.control}
          name="date"
          render={({ field }) => (
            <FormItem>
              <FormLabel sx={labelSx}>Date</FormLabel>
              <FormControl>
                <Input type="date" {...field} sx={inputSx} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="max_marks"
          render={({ field }) => (
            <FormItem>
              <FormLabel sx={labelSx}>Total Marks</FormLabel>
              <FormControl>
                <Input type="number" placeholder="100" {...field} sx={inputSx} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </Box>

      <Box sx={twoCol}>
        <FormField
          control={form.control}
          name="passing_marks"
          render={({ field }) => (
            <FormItem>
              <FormLabel sx={labelSx}>Passing Marks</FormLabel>
              <FormControl>
                <Input type="number" placeholder="40" {...field} sx={inputSx} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </Box>
    </>
  );
}
