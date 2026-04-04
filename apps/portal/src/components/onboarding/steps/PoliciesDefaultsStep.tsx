import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/useToast";
import { setupGradingSystems } from "@/lib/api/grades";
import { updateMyOnboardingState } from "@/lib/api/onboarding";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { OnboardingStepProps } from "@/types/onboarding";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";
import {
  GradingTabPanel,
  AttendanceTabPanel,
  FeesTabPanel,
  NotificationsTabPanel,
} from "./PoliciesTabPanels";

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

  const form = useForm<PoliciesForm>({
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

  const formValues = form.watch();

  const onSubmit = async (data: PoliciesForm) => {
    setIsSaving(true);
    try {
      const gradingSystemsInput = {
        grading_systems: data.gradingSystems.map((system, index) => ({
          system_type: system as 'percentage' | 'letter' | 'points',
          is_active: true,
          is_default: index === 0,
        })),
      };
      const metadataUpdate = { policies: data };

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
        description: (error instanceof Error ? error.message : String(error)) || "Failed to save policies",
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
        <CardDescription>Configure grading, attendance, fees, and notification policies</CardDescription>
      </CardHeader>
      <CardContent>
        <Box component="form" onSubmit={form.handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Tabs defaultValue="grading" sx={{ width: '100%' }}>
            <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(4, 1fr)' }}>
              <TabsTrigger value="grading">Grading</TabsTrigger>
              <TabsTrigger value="attendance">Attendance</TabsTrigger>
              <TabsTrigger value="fees">Fees</TabsTrigger>
              <TabsTrigger value="notifications">Notifications</TabsTrigger>
            </TabsList>

            <TabsContent value="grading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <GradingTabPanel form={form} formValues={formValues} />
            </TabsContent>
            <TabsContent value="attendance" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <AttendanceTabPanel form={form} formValues={formValues} />
            </TabsContent>
            <TabsContent value="fees" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <FeesTabPanel form={form} formValues={formValues} />
            </TabsContent>
            <TabsContent value="notifications" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <NotificationsTabPanel form={form} formValues={formValues} />
            </TabsContent>
          </Tabs>

          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', pt: 2 }}>
            {onSkip && (
              <Button type="button" variant="outline" onClick={() => onSkip("Using system defaults")}>Skip for Now</Button>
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
