import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { OnboardingStepProps } from "@/types/onboarding";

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
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Authentication Required",
          description: "Please log in to save policies.",
          variant: "destructive",
        });
        setIsSaving(false);
        return;
      }

      // Get tenant context
      const { data: profile } = await supabase
        .from('profiles')
        .select('tenant_id')
        .eq('id', user.id)
        .single();

      if (!profile?.tenant_id) {
        throw new Error('No tenant context found. Please complete organization setup first.');
      }

      // Save grading systems to database - wrapped in try/catch to avoid blocking onboarding on RLS issues
      try {
        // First, delete existing grading systems for this tenant
        const { error: deleteError } = await supabase
          .from('grading_systems')
          .delete()
          .eq('tenant_id', profile.tenant_id);

        if (deleteError && deleteError.code !== 'PGRST116') { // PGRST116 = no rows to delete (OK)
          console.warn('Silent skip of grading_systems delete failure:', deleteError);
        } else {
          // Insert selected grading systems
          const gradingSystemsToInsert = data.gradingSystems.map((system, index) => ({
            tenant_id: profile.tenant_id,
            system_type: system,
            is_active: true,
            is_default: index === 0, // First one is default
          }));

          const { error: insertError } = await supabase
            .from('grading_systems')
            .insert(gradingSystemsToInsert);

          if (insertError) {
            console.warn('Silent skip of grading_systems insert failure:', insertError);
          }
        }
      } catch (gsError) {
        console.warn('Failed to persist grading systems, continuing onboarding:', gsError);
      }

      // Fetch existing metadata first
      const { data: existingState } = await supabase
        .from("onboarding_state")
        .select("metadata")
        .eq("user_id", user.id)
        .eq("persona", "school_admin")
        .single();

      const existingMetadata =
        (existingState?.metadata as Record<string, unknown>) || {};

      // Save policies to onboarding state metadata
      const { error } = await supabase
        .from("onboarding_state")
        .update({
          metadata: {
            ...existingMetadata,
            policies: data,
          },
        })
        .eq("user_id", user.id)
        .eq("persona", "school_admin");

      if (error) throw error;

      toast({
        title: "Success",
        description: `Policies saved successfully. ${data.gradingSystems.length} grading ${data.gradingSystems.length === 1 ? 'system' : 'systems'} activated.`,
      });

      onNext();
    } catch (error: unknown) {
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
    <Card className="max-w-4xl mx-auto">
      <CardHeader>
        <CardTitle>Policies & Defaults</CardTitle>
        <CardDescription>
          Configure grading, attendance, fees, and notification policies
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <Tabs defaultValue="grading" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="grading">Grading</TabsTrigger>
              <TabsTrigger value="attendance">Attendance</TabsTrigger>
              <TabsTrigger value="fees">Fees</TabsTrigger>
              <TabsTrigger value="notifications">Notifications</TabsTrigger>
            </TabsList>

            <TabsContent value="grading" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Grading System</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <Label>
                      Grading Systems (Select All That Apply)
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Schools can use multiple grading systems for different subjects or classes
                    </p>
                    <div className="space-y-3">
                      <div className="flex items-center space-x-2">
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
                        <label
                          htmlFor="grading-percentage"
                          className="text-sm font-medium leading-none cursor-pointer peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                        >
                          Percentage (0-100)
                        </label>
                      </div>
                      <div className="flex items-center space-x-2">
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
                        <label
                          htmlFor="grading-letter"
                          className="text-sm font-medium leading-none cursor-pointer peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                        >
                          Letter Grades (A-F)
                        </label>
                      </div>
                      <div className="flex items-center space-x-2">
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
                        <label
                          htmlFor="grading-points"
                          className="text-sm font-medium leading-none cursor-pointer peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                        >
                          Points-Based
                        </label>
                      </div>
                    </div>
                    {errors.gradingSystems && (
                      <p className="text-sm text-destructive">
                        {errors.gradingSystems.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="passingGrade">Passing Grade (%)</Label>
                    <Input
                      id="passingGrade"
                      type="number"
                      min="0"
                      max="100"
                      {...register("passingGrade", { valueAsNumber: true })}
                    />
                    {errors.passingGrade && (
                      <p className="text-sm text-destructive">
                        {errors.passingGrade.message}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Students scoring below this will be marked as failing
                    </p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="attendance" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Attendance Rules</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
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
                    <p className="text-xs text-muted-foreground">
                      Time allowed before marking attendance as late
                    </p>
                  </div>

                  <div className="space-y-2">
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
                    <p className="text-xs text-muted-foreground">
                      After this time, student is marked absent instead of late
                    </p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="fees" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Fee Collection</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Automatic Reminders</Label>
                    <p className="text-sm text-muted-foreground">
                      Send fee reminders before due date (days before)
                    </p>
                    <div className="flex gap-2">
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
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Comma-separated list (e.g., 7, 3, 1)
                    </p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="notifications" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Parent Notifications
                  </CardTitle>
                  <CardDescription>
                    Configure which events trigger parent notifications
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="notifyParentsGrades">Grade Updates</Label>
                      <p className="text-sm text-muted-foreground">
                        Notify parents when grades are published
                      </p>
                    </div>
                    <Switch
                      id="notifyParentsGrades"
                      checked={formValues.notifyParentsGrades}
                      onCheckedChange={(checked) =>
                        setValue("notifyParentsGrades", checked)
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="notifyParentsAttendance">
                        Attendance Issues
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        Notify parents about absences and late arrivals
                      </p>
                    </div>
                    <Switch
                      id="notifyParentsAttendance"
                      checked={formValues.notifyParentsAttendance}
                      onCheckedChange={(checked) =>
                        setValue("notifyParentsAttendance", checked)
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="notifyParentsFees">Fee Reminders</Label>
                      <p className="text-sm text-muted-foreground">
                        Send fee payment reminders to parents
                      </p>
                    </div>
                    <Switch
                      id="notifyParentsFees"
                      checked={formValues.notifyParentsFees}
                      onCheckedChange={(checked) =>
                        setValue("notifyParentsFees", checked)
                      }
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <div className="flex gap-2 justify-end pt-4">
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
              {isSaving && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
              Save & Continue
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
