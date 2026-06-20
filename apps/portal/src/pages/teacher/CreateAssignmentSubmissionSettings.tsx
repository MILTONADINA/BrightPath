/**
 * CreateAssignmentSubmissionSettings — submission settings card
 * Extracted from CreateAssignment page component
 */

import type { UseFormReturn } from "react-hook-form";
import type { AssignmentFormData } from "./hooks/useCreateAssignmentForm";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import Box from "@mui/material/Box";

interface CreateAssignmentSubmissionSettingsProps {
  form: UseFormReturn<AssignmentFormData>;
}

export function CreateAssignmentSubmissionSettings({
  form,
}: CreateAssignmentSubmissionSettingsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Submission Settings</CardTitle>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {/*
          Only controls whose values the backend actually persists are rendered
          here. allow_late_submission + late_penalty_percent map to real
          lms_assignments columns (and the former is enforced at submit time).
          require_text_entry, require_file_upload, max_late_days and
          allow_resubmission have NO backing columns / enforcement, so showing
          editable controls for them would silently discard the teacher's choice
          on create/update — they are intentionally omitted until persisted.
        */}
        <FormField
          control={form.control}
          name="allow_late_submission"
          render={({ field }) => (
            <FormItem sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 2, border: 1, borderColor: 'divider', p: 1.5 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <FormLabel>Allow late submissions</FormLabel>
                <FormDescription sx={{ fontSize: '0.75rem' }}>
                  Accept work after due date
                </FormDescription>
              </Box>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />

        {form.watch("allow_late_submission") && (
          <FormField
            control={form.control}
            name="late_penalty_percent"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Late penalty %</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    {...field}
                    onChange={(e) =>
                      field.onChange(parseInt(e.target.value))
                    }
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
      </CardContent>
    </Card>
  );
}
