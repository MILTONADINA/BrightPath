import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/forms/zodFormResolver";
import { z } from "zod";
import { useToast } from "@/hooks/useToast";
import { setupGradingSystems } from "@/lib/api/grades";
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
} from "./PoliciesTabPanels";

const policiesSchema = z.object({
  gradingSystems: z.array(z.enum(["percentage", "letter", "points"])).min(1, "Select at least one grading system"),
  passingGrade: z.number().min(0).max(100),
  // FR-005 / US-86.4: no grace or late default exists; an empty field means
  // no grace interval or late state. Tertiary late policy is per session policy.
  attendanceGracePeriod: z.number().min(0).max(60).optional(),
  lateArrivalThreshold: z.number().min(0).max(60).optional(),
  feeReminderDays: z.array(z.number()),
  notifyParentsGrades: z.boolean(),
  notifyParentsAttendance: z.boolean(),
  notifyParentsFees: z.boolean(),
});

export type PoliciesForm = z.infer<typeof policiesSchema>;

export function PoliciesDefaultsStep({ onNext, onSkip }: OnboardingStepProps) {
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  const form = useForm<PoliciesForm>({
    resolver: zodFormResolver(policiesSchema),
    defaultValues: {
      gradingSystems: ["percentage"],
      passingGrade: 50,
      attendanceGracePeriod: undefined,
      lateArrivalThreshold: undefined,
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
      await setupGradingSystems(gradingSystemsInput);

      toast({
        title: "Success",
        description: `${data.gradingSystems.length} grading ${data.gradingSystems.length === 1 ? 'system' : 'systems'} activated. Other policy groups remain unchanged.`,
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
        <CardTitle>Policies &amp; Defaults</CardTitle>
        <CardDescription>Configure grading, attendance, fees, and notification policies</CardDescription>
      </CardHeader>
      <CardContent>
        <Box component="form" onSubmit={(e) => { void form.handleSubmit(onSubmit)(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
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
              <UnavailablePolicyPanel area="Attendance rules" />
            </TabsContent>
            <TabsContent value="fees" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <UnavailablePolicyPanel area="Fee reminder schedules" />
            </TabsContent>
            <TabsContent value="notifications" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <UnavailablePolicyPanel area="Parent notification rules" />
            </TabsContent>
          </Tabs>

          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', pt: 2 }}>
            {onSkip && (
              <Button type="button" variant="outline" onClick={() => onSkip("Using system defaults")}>Skip for Now</Button>
            )}
            <Button type="submit" disabled={isSaving}>
              {isSaving && <CircularProgress size={16} sx={{ mr: 1 }} />}
              Save &amp; Continue
            </Button>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

function UnavailablePolicyPanel({ area }: { area: string }) {
  return (
    <Box role="status" sx={{ p: 2, border: 1, borderColor: "divider", borderRadius: 1 }}>
      {area} cannot be configured during onboarding yet. Existing organisation settings will not be changed.
    </Box>
  );
}
