import { UseFormReturn } from "react-hook-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Box } from "@mui/material";

/** FR-005: an empty minutes field stays undefined (no rule), never NaN or a default. */
const optionalMinutes = (value: unknown): number | undefined =>
  value === "" || value === null || value === undefined ? undefined : Number(value);

const NO_DEFAULT_HELP =
  "Leave empty for no rule: no grace interval or late state is applied. Tertiary late policy is set per session policy.";

interface PoliciesForm {
  gradingSystems: ("percentage" | "letter" | "points")[];
  passingGrade: number;
  attendanceGracePeriod: number | undefined;
  lateArrivalThreshold: number | undefined;
  feeReminderDays: number[];
  notifyParentsGrades: boolean;
  notifyParentsAttendance: boolean;
  notifyParentsFees: boolean;
}

interface TabPanelProps {
  form: UseFormReturn<PoliciesForm>;
  formValues: PoliciesForm;
}

export function GradingTabPanel({ form, formValues }: TabPanelProps) {
  const { register, setValue, formState: { errors } } = form;

  const toggleGradingSystem = (system: "percentage" | "letter" | "points", checked: boolean | string) => {
    const current = formValues.gradingSystems || [];
    if (checked) {
      setValue("gradingSystems", [...current, system], { shouldValidate: true });
    } else {
      setValue("gradingSystems", current.filter((s) => s !== system), { shouldValidate: true });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ fontSize: '1rem' }}>Grading System</CardTitle>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Label>Grading Systems (Select All That Apply)</Label>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            Schools can use multiple grading systems for different subjects or classes
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {([
              { id: "percentage", label: "Percentage (0-100)" },
              { id: "letter", label: "Letter Grades (A-F)" },
              { id: "points", label: "Points-Based" },
            ] as const).map(({ id, label }) => (
              <Box key={id} sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
                <Checkbox
                  id={`grading-${id}`}
                  checked={formValues.gradingSystems?.includes(id)}
                  onCheckedChange={(checked) => toggleGradingSystem(id, checked)}
                />
                <Box component="label" htmlFor={`grading-${id}`} sx={{ fontSize: '0.875rem', fontWeight: 500, cursor: 'pointer', lineHeight: 1 }}>
                  {label}
                </Box>
              </Box>
            ))}
          </Box>
          {errors.gradingSystems && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.gradingSystems.message}</Box>
          )}
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="passingGrade">Passing Grade (%)</Label>
          <Input id="passingGrade" type="number" min="0" max="100" disabled {...register("passingGrade", { valueAsNumber: true })} />
          {errors.passingGrade && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.passingGrade.message}</Box>
          )}
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Passing-grade policy is not written by onboarding yet. Configure it after setup.
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

export function AttendanceTabPanel({ form }: TabPanelProps) {
  const { register } = form;

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ fontSize: '1rem' }}>Attendance Rules</CardTitle>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="attendanceGracePeriod">Grace Period (minutes)</Label>
          <Input id="attendanceGracePeriod" type="number" min="0" max="60" {...register("attendanceGracePeriod", { setValueAs: optionalMinutes })} />
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Time allowed before marking attendance as late. {NO_DEFAULT_HELP}</Box>
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="lateArrivalThreshold">Late Arrival Threshold (minutes)</Label>
          <Input id="lateArrivalThreshold" type="number" min="0" max="60" {...register("lateArrivalThreshold", { setValueAs: optionalMinutes })} />
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>After this time, student is marked absent instead of late. {NO_DEFAULT_HELP}</Box>
        </Box>
      </CardContent>
    </Card>
  );
}

export function FeesTabPanel({ form, formValues }: TabPanelProps) {
  const { setValue } = form;

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ fontSize: '1rem' }}>Fee Collection</CardTitle>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Automatic Reminders</Label>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Send fee reminders before due date (days before)</Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Input
              type="text"
              value={formValues.feeReminderDays.join(", ")}
              onChange={(e) => {
                const values = e.target.value.split(",").map((v) => parseInt(v.trim())).filter((v) => !isNaN(v));
                setValue("feeReminderDays", values);
              }}
              placeholder="7, 3, 1"
            />
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Comma-separated list (e.g., 7, 3, 1)</Box>
        </Box>
      </CardContent>
    </Card>
  );
}

export function NotificationsTabPanel({ form, formValues }: TabPanelProps) {
  const { setValue } = form;

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ fontSize: '1rem' }}>Parent Notifications</CardTitle>
        <CardDescription>Configure which events trigger parent notifications</CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            <Label htmlFor="notifyParentsGrades">Grade Updates</Label>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Notify parents when grades are published</Box>
          </Box>
          <Switch id="notifyParentsGrades" checked={formValues.notifyParentsGrades} onCheckedChange={(checked) => setValue("notifyParentsGrades", checked)} />
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            <Label htmlFor="notifyParentsAttendance">Attendance Issues</Label>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Notify parents about absences and late arrivals</Box>
          </Box>
          <Switch id="notifyParentsAttendance" checked={formValues.notifyParentsAttendance} onCheckedChange={(checked) => setValue("notifyParentsAttendance", checked)} />
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            <Label htmlFor="notifyParentsFees">Fee Reminders</Label>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Send fee payment reminders to parents</Box>
          </Box>
          <Switch id="notifyParentsFees" checked={formValues.notifyParentsFees} onCheckedChange={(checked) => setValue("notifyParentsFees", checked)} />
        </Box>
      </CardContent>
    </Card>
  );
}
