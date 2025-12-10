import { useState } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2 } from "lucide-react";
import type { OnboardingStepProps } from "@/types/onboarding";

const policiesSchema = z.object({
  gradingSystem: z.enum(["percentage", "letter", "points"]),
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
      gradingSystem: "percentage",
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
        description: "Policies and defaults saved successfully",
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
                  <div className="space-y-2">
                    <Label htmlFor="gradingSystem">
                      Default Grading System
                    </Label>
                    <Select
                      value={formValues.gradingSystem}
                      onValueChange={(value: string) => {
                        const gradingValue = value as
                          | "percentage"
                          | "letter"
                          | "points";
                        setValue("gradingSystem", gradingValue, {
                          shouldValidate: true,
                        });
                      }}
                    >
                      <SelectTrigger id="gradingSystem">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="percentage">
                          Percentage (0-100)
                        </SelectItem>
                        <SelectItem value="letter">
                          Letter Grades (A-F)
                        </SelectItem>
                        <SelectItem value="points">Points-Based</SelectItem>
                      </SelectContent>
                    </Select>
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
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save & Continue
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
