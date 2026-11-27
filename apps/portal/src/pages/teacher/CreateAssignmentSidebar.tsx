/**
 * CreateAssignmentSidebar — schedule, points, submission settings, actions
 * Extracted from CreateAssignment page component
 */

import type { UseFormReturn } from "react-hook-form";
import type { AssignmentFormData } from "./hooks/useCreateAssignmentForm";
import { CreateAssignmentSubmissionSettings } from "./CreateAssignmentSubmissionSettings";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { format } from "date-fns";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import Box from "@mui/material/Box";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantToday } from "@/lib/date/tenant-day";
import { isAssignmentDueDateDisabled } from "./assignment-due-time";

interface CreateAssignmentSidebarProps {
  form: UseFormReturn<AssignmentFormData>;
  isEditMode: boolean;
  isSaving: boolean;
  onCancel: () => void;
}

export function CreateAssignmentSidebar({
  form,
  isEditMode,
  isSaving,
  onCancel,
}: CreateAssignmentSidebarProps) {
  const { locale, isLoading: tenantConfigLoading } = useTenantConfig();
  const tenantDay = tenantToday(locale.timezone);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Due Date & Points */}
      <Card>
        <CardHeader>
          <CardTitle>Schedule &amp; Points</CardTitle>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <FormField
            control={form.control}
            name="due_date"
            render={({ field }) => (
              <FormItem sx={{ display: 'flex', flexDirection: 'column' }}>
                <FormLabel>Due Date *</FormLabel>
                <Popover>
                  <PopoverTrigger asChild>
                    <FormControl>
                      <Button
                        variant="outline"
                      >
                        {field.value ? (
                          format(field.value, "PPP")
                        ) : (
                          <span>Pick a date</span>
                        )}
                        <CalendarTodayIcon sx={{ ml: 'auto', height: 16, width: 16, opacity: 0.5 }} />
                      </Button>
                    </FormControl>
                  </PopoverTrigger>
                  <PopoverContent sx={{ width: 'auto', p: 0 }} align="start">
                    <Calendar
                      mode="single"
                      selected={field.value}
                      onSelect={field.onChange}
                      disabled={(date) =>
                        isAssignmentDueDateDisabled(date, tenantDay)
                      }
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="due_time"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Due Time</FormLabel>
                <FormControl>
                  <Input type="time" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            <FormField
              control={form.control}
              name="total_points"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Total Points</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={1}
                      max={1000}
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
              name="passing_points"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Passing</FormLabel>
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
        </CardContent>
      </Card>

      <CreateAssignmentSubmissionSettings form={form} />

      {/* Actions */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Button
          type="submit"
          sx={{ width: '100%' }}
          disabled={tenantConfigLoading || isSaving}
        >
          {isSaving
            ? "Saving..."
            : isEditMode
              ? "Update Assignment"
              : "Create Assignment"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
        >
          Cancel
        </Button>
      </Box>
    </Box>
  );
}
