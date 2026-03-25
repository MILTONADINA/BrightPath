import { UseFormReturn } from "react-hook-form";
import { AssignmentFormData } from "./types";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Box } from "@mui/material";

interface AssignmentSettingsProps {
  form: UseFormReturn<AssignmentFormData>;
}

export function AssignmentSettings({ form }: AssignmentSettingsProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Due Date & Points */}
      <Card>
        <CardHeader>
          <CardTitle>Schedule & Points</CardTitle>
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
                        sx={{ width: '100%', pl: 1.5, justifyContent: 'flex-start', fontWeight: 'normal', color: !field.value ? 'text.secondary' : 'text.primary' }}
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
                      disabled={(date) => date < new Date()}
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

          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <FormField
              control={form.control}
              name="total_points"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Total Points</FormLabel>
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

      {/* Submission Settings */}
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
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(2, 1fr)' }}>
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
    </Box>
  );
}
