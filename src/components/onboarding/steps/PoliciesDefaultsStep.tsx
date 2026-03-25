import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/useToast";
import { setupGradingSystems, GradingSystem } from "@/lib/api/grades";
import { updateMyOnboardingState } from "@/lib/api/onboarding";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { OnboardingStepProps } from "@/types/onboarding";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";

const policiesSchema = z.object({
  gradingSystems: z.array(z.enum(["percentage", "letter", "points"])).min(1, "Select at least one grading system"),
  passingGrade: z.number().min(0).max(100),
  attendanceGracePeriod: z.number().min(0).max(60),
  lateArrivalThreshold: z.number().min(0).max(60),
  feeReminderDays: z.array(z.number()),
  notifyParentsGrades: z.boolean(),
  notifyParentsAttendance: z.boolean(),
  notifyParentsFees: z.boolean(),
});

type PoliciesForm = z.infer<typeof policiesSchema>;

export function PoliciesDefaultsStep({ onNext, onSkip }: OnboardingStepProps) {
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<PoliciesForm>({
    resolver: zodResolver(policiesSchema),
    defaultValues: {
      gradingSystems: ["percentage"],
      passingGrade: 50,
      attendanceGracePeriod: 10,
      lateArrivalThreshold: 15,
      feeReminderDays: [7, 3, 1],
      notifyParentsGrades: true,
      notifyParentsAttendance: true,
      notifyParentsFees: true,
    },
  });

  const formValues = watch();

  const onSubmit = async (data: PoliciesForm) => {
    setIsSaving(true);
    try {
      // 1. Setup Grading Systems
      const gradingSystemsInput = {
        grading_systems: data.gradingSystems.map((system, index) => ({
          system_type: system as 'percentage' | 'letter' | 'points',
          is_active: true,
          is_default: index === 0,
        })),
      };

      // 2. Update Metadata (Policies)
      // Backend merges metadata automatically
      const metadataUpdate = {
        policies: data,
      };

      await Promise.all([
        setupGradingSystems(gradingSystemsInput),
        updateMyOnboardingState({ metadata: metadataUpdate }),
      ]);

      toast({
        title: "Success",
        description: `Policies saved successfully. ${data.gradingSystems.length} grading ${data.gradingSystems.length === 1 ? 'system' : 'systems'} activated.`,
      });

      onNext();
    } catch (error: unknown) {
      prodConsole.error('Failed to save policies:', error);
      toast({
        title: "Error",
        description:
          (error instanceof Error ? error.message : String(error)) ||
          "Failed to save policies",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card sx={{ maxWidth: '4xl', mx: 'auto' }}>
      <CardHeader>
        <CardTitle>Policies & Defaults</CardTitle>
        <CardDescription>
          Configure grading, attendance, fees, and notification policies
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Tabs defaultValue="grading" sx={{ width: '100%' }}>
            <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(4, 1fr)' }}>
              <TabsTrigger value="grading">Grading</TabsTrigger>
              <TabsTrigger value="attendance">Attendance</TabsTrigger>
              <TabsTrigger value="fees">Fees</TabsTrigger>
              <TabsTrigger value="notifications">Notifications</TabsTrigger>
            </TabsList>

            <TabsContent value="grading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Card>
                <CardHeader>
                  <CardTitle sx={{ fontSize: '1rem' }}>Grading System</CardTitle>
                </CardHeader>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    <Label>
                      Grading Systems (Select All That Apply)
                    </Label>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Schools can use multiple grading systems for different subjects or classes
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
                        <Checkbox
                          id="grading-percentage"
                          checked={formValues.gradingSystems?.includes("percentage")}
                          onCheckedChange={(checked) => {
                            const current = formValues.gradingSystems || [];
                            if (checked) {
                              setValue("gradingSystems", [...current, "percentage"], {
                                shouldValidate: true,
                              });
                            } else {
                              setValue(
                                "gradingSystems",
                                current.filter((s) => s !== "percentage"),
                                { shouldValidate: true }
                              );
                            }
                          }}
                        />
                        {/* TODO: peer-disabled:cursor-not-allowed peer-disabled:opacity-70 — peer pseudo-selectors require CSS Modules or Tailwind, not expressible in MUI sx */}
                        <Box
                          component="label"
                          htmlFor="grading-percentage"
                          sx={{ fontSize: '0.875rem', fontWeight: 500, cursor: 'pointer', lineHeight: 1 }}
                        >
                          Percentage (0-100)
                        </Box>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
                        <Checkbox
                          id="grading-letter"
                          checked={formValues.gradingSystems?.includes("letter")}
                          onCheckedChange={(checked) => {
                            const current = formValues.gradingSystems || [];
                            if (checked) {
                              setValue("gradingSystems", [...current, "letter"], {
                                shouldValidate: true,
                              });
                            } else {
                              setValue(
                                "gradingSystems",
                                current.filter((s) => s !== "letter"),
                                { shouldValidate: true }
                              );
                            }
                          }}
                        />
                        <Box
                          component="label"
                          htmlFor="grading-letter"
                          sx={{ fontSize: '0.875rem', fontWeight: 500, cursor: 'pointer', lineHeight: 1 }}
                        >
                          Letter Grades (A-F)
                        </Box>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
                        <Checkbox
                          id="grading-points"
                          checked={formValues.gradingSystems?.includes("points")}
                          onCheckedChange={(checked) => {
                            const current = formValues.gradingSystems || [];
                            if (checked) {
                              setValue("gradingSystems", [...current, "points"], {
                                shouldValidate: true,
                              });
                            } else {
                              setValue(
                                "gradingSystems",
                                current.filter((s) => s !== "points"),
                                { shouldValidate: true }
                              );
                            }
                          }}
                        />
                        <Box
                          component="label"
                          htmlFor="grading-points"
                          sx={{ fontSize: '0.875rem', fontWeight: 500, cursor: 'pointer', lineHeight: 1 }}
                        >
                          Points-Based
                        </Box>
                      </Box>
                    </Box>
                    {errors.gradingSystems && (
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                        {errors.gradingSystems.message}
                      </Box>
                    )}
                  </Box>

                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor="passingGrade">Passing Grade (%)</Label>
                    <Input
                      id="passingGrade"
                      type="number"
                      min="0"
                      max="100"
                      {...register("passingGrade", { valueAsNumber: true })}
                    />
                    {errors.passingGrade && (
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                        {errors.passingGrade.message}
                      </Box>
                    )}
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      Students scoring below this will be marked as failing
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="attendance" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Card>
                <CardHeader>
                  <CardTitle sx={{ fontSize: '1rem' }}>Attendance Rules</CardTitle>
                </CardHeader>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor="attendanceGracePeriod">
                      Grace Period (minutes)
                    </Label>
                    <Input
                      id="attendanceGracePeriod"
                      type="number"
                      min="0"
                      max="60"
                      {...register("attendanceGracePeriod", {
                        valueAsNumber: true,
                      })}
                    />
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      Time allowed before marking attendance as late
                    </Box>
                  </Box>

                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor="lateArrivalThreshold">
                      Late Arrival Threshold (minutes)
                    </Label>
                    <Input
                      id="lateArrivalThreshold"
                      type="number"
                      min="0"
                      max="60"
                      {...register("lateArrivalThreshold", {
                        valueAsNumber: true,
                      })}
                    />
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      After this time, student is marked absent instead of late
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="fees" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Card>
                <CardHeader>
                  <CardTitle sx={{ fontSize: '1rem' }}>Fee Collection</CardTitle>
                </CardHeader>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Automatic Reminders</Label>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Send fee reminders before due date (days before)
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Input
                        type="text"
                        value={formValues.feeReminderDays.join(", ")}
                        onChange={(e) => {
                          const values = e.target.value
                            .split(",")
                            .map((v) => parseInt(v.trim()))
                            .filter((v) => !isNaN(v));
                          setValue("feeReminderDays", values);
                        }}
                        placeholder="7, 3, 1"
                      />
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      Comma-separated list (e.g., 7, 3, 1)
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="notifications" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Card>
                <CardHeader>
                  <CardTitle sx={{ fontSize: '1rem' }}>
                    Parent Notifications
                  </CardTitle>
                  <CardDescription>
                    Configure which events trigger parent notifications
                  </CardDescription>
                </CardHeader>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                      <Label htmlFor="notifyParentsGrades">Grade Updates</Label>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        Notify parents when grades are published
                      </Box>
                    </Box>
                    <Switch
                      id="notifyParentsGrades"
                      checked={formValues.notifyParentsGrades}
                      onCheckedChange={(checked) =>
                        setValue("notifyParentsGrades", checked)
                      }
                    />
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                      <Label htmlFor="notifyParentsAttendance">
                        Attendance Issues
                      </Label>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        Notify parents about absences and late arrivals
                      </Box>
                    </Box>
                    <Switch
                      id="notifyParentsAttendance"
                      checked={formValues.notifyParentsAttendance}
                      onCheckedChange={(checked) =>
                        setValue("notifyParentsAttendance", checked)
                      }
                    />
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                      <Label htmlFor="notifyParentsFees">Fee Reminders</Label>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        Send fee payment reminders to parents
                      </Box>
                    </Box>
                    <Switch
                      id="notifyParentsFees"
                      checked={formValues.notifyParentsFees}
                      onCheckedChange={(checked) =>
                        setValue("notifyParentsFees", checked)
                      }
                    />
                  </Box>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', pt: 2 }}>
            {onSkip && (
              <Button
                type="button"
                variant="outline"
                onClick={() => onSkip("Using system defaults")}
              >
                Skip for Now
              </Button>
            )}
            <Button type="submit" disabled={isSaving}>
              {isSaving && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
              Save & Continue
            </Button>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
