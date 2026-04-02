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
        <FormField
          control={form.control}
          name="require_text_entry"
          render={({ field }) => (
            <FormItem sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 2, border: 1, borderColor: 'divider', p: 1.5 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <FormLabel>Require text entry</FormLabel>
                <FormDescription sx={{ fontSize: '0.75rem' }}>
                  Students must type a response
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

        <FormField
          control={form.control}
          name="require_file_upload"
          render={({ field }) => (
            <FormItem sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 2, border: 1, borderColor: 'divider', p: 1.5 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <FormLabel>Require file upload</FormLabel>
                <FormDescription sx={{ fontSize: '0.75rem' }}>
                  Students must upload files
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
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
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

            <FormField
              control={form.control}
              name="max_late_days"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Max late days</FormLabel>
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
          </Box>
        )}

        <FormField
          control={form.control}
          name="allow_resubmission"
          render={({ field }) => (
            <FormItem sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 2, border: 1, borderColor: 'divider', p: 1.5 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <FormLabel>Allow resubmission</FormLabel>
                <FormDescription sx={{ fontSize: '0.75rem' }}>
                  Students can revise and resubmit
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
      </CardContent>
    </Card>
  );
}
