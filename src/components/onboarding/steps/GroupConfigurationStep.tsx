import { useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Building2, Plus, Trash2, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { OnboardingStepProps } from "@/types/onboarding";

const INSTITUTION_LEVELS = [
  { value: "primary", label: "Primary School", avgStudents: 500 },
  { value: "secondary", label: "Secondary School", avgStudents: 800 },
  { value: "tvet", label: "TVET/Vocational", avgStudents: 1000 },
  { value: "university", label: "University/College", avgStudents: 5000 },
] as const;

const groupConfigSchema = z.object({
  schools: z.array(
    z.object({
      level: z.string().min(1, "Please select institution level"),
      count: z.coerce.number().min(1, "Must have at least 1 school").max(50, "Maximum 50 schools per level"),
      avgStudents: z.coerce.number().min(50, "Minimum 50 students").max(20000, "Maximum 20,000 students"),
      avgStaff: z.coerce.number().min(5, "Minimum 5 staff").max(1000, "Maximum 1,000 staff"),
    })
  ).min(1, "Add at least one school configuration"),
});

type GroupConfigForm = z.infer<typeof groupConfigSchema>;

export function GroupConfigurationStep({ onNext, onSkip, correlationId }: OnboardingStepProps) {
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<GroupConfigForm>({
    resolver: zodResolver(groupConfigSchema),
    defaultValues: {
      schools: [
        {
          level: "secondary",
          count: 1,
          avgStudents: 800,
          avgStaff: 50,
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "schools",
  });

  const schools = watch("schools");

  const getTotals = () => {
    return schools.reduce(
      (acc, school) => ({
        schools: acc.schools + (school.count || 0),
        students: acc.students + (school.count || 0) * (school.avgStudents || 0),
        staff: acc.staff + (school.count || 0) * (school.avgStaff || 0),
      }),
      { schools: 0, students: 0, staff: 0 }
    );
  };

  const totals = getTotals();

  const onSubmit = async (data: GroupConfigForm) => {
    setIsSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Get existing metadata first
      const { data: existingState } = await supabase
        .from("onboarding_state")
        .select("metadata")
        .eq("user_id", user.id)
        .eq("persona", "owner")
        .single();

      const existingMetadata = (existingState?.metadata as any) || {};

      // Save group configuration to onboarding state metadata
      const { error: stateError } = await supabase
        .from("onboarding_state")
        .update({
          metadata: {
            ...existingMetadata,
            group_configuration: {
              schools: data.schools,
              totals,
              configured_at: new Date().toISOString(),
            },
          },
        })
        .eq("user_id", user.id)
        .eq("persona", "owner");

      if (stateError) throw stateError;

      toast({
        title: "Configuration Saved",
        description: `Your group of ${totals.schools} schools has been configured`,
      });

      onNext();
    } catch (error: any) {
      console.error("Failed to save group configuration:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to save configuration",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleLevelChange = (index: number, level: string) => {
    setValue(`schools.${index}.level`, level);
    const levelData = INSTITUTION_LEVELS.find(l => l.value === level);
    if (levelData) {
      setValue(`schools.${index}.avgStudents`, levelData.avgStudents);
      setValue(`schools.${index}.avgStaff`, Math.round(levelData.avgStudents / 15));
    }
  };

  return (
    <Card className="max-w-3xl mx-auto">
      <CardHeader>
        <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-2">
          <Building2 className="h-6 w-6 text-primary" />
        </div>
        <CardTitle>Configure Your School Group</CardTitle>
        <CardDescription>
          Tell us about your schools to calculate accurate pricing and capacity
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Summary Card */}
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="pt-6">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <div className="text-3xl font-bold text-primary">{totals.schools}</div>
                  <div className="text-sm text-muted-foreground mt-1">Total Schools</div>
                </div>
                <div>
                  <div className="text-3xl font-bold text-primary">
                    {totals.students.toLocaleString()}
                  </div>
                  <div className="text-sm text-muted-foreground mt-1">Total Students</div>
                </div>
                <div>
                  <div className="text-3xl font-bold text-primary">
                    {totals.staff.toLocaleString()}
                  </div>
                  <div className="text-sm text-muted-foreground mt-1">Total Staff</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* School Configurations */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">School Configurations</h3>
              <Badge variant="secondary">{fields.length} type{fields.length !== 1 && 's'}</Badge>
            </div>

            {fields.map((field, index) => (
              <Card key={field.id} className="relative">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">Configuration {index + 1}</CardTitle>
                    {fields.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => remove(index)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor={`schools.${index}.level`}>Institution Level *</Label>
                      <Select
                        value={schools[index]?.level}
                        onValueChange={(value) => handleLevelChange(index, value)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {INSTITUTION_LEVELS.map((level) => (
                            <SelectItem key={level.value} value={level.value}>
                              {level.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {errors.schools?.[index]?.level && (
                        <p className="text-sm text-destructive">
                          {errors.schools[index]?.level?.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor={`schools.${index}.count`}>Number of Schools *</Label>
                      <Input
                        id={`schools.${index}.count`}
                        type="number"
                        min="1"
                        max="50"
                        {...register(`schools.${index}.count`)}
                        placeholder="e.g., 5"
                      />
                      {errors.schools?.[index]?.count && (
                        <p className="text-sm text-destructive">
                          {errors.schools[index]?.count?.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor={`schools.${index}.avgStudents`}>
                        Avg Students per School *
                      </Label>
                      <Input
                        id={`schools.${index}.avgStudents`}
                        type="number"
                        min="50"
                        max="20000"
                        {...register(`schools.${index}.avgStudents`)}
                        placeholder="e.g., 800"
                      />
                      {errors.schools?.[index]?.avgStudents && (
                        <p className="text-sm text-destructive">
                          {errors.schools[index]?.avgStudents?.message}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor={`schools.${index}.avgStaff`}>
                        Avg Staff per School *
                      </Label>
                      <Input
                        id={`schools.${index}.avgStaff`}
                        type="number"
                        min="5"
                        max="1000"
                        {...register(`schools.${index}.avgStaff`)}
                        placeholder="e.g., 50"
                      />
                      {errors.schools?.[index]?.avgStaff && (
                        <p className="text-sm text-destructive">
                          {errors.schools[index]?.avgStaff?.message}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Calculation Display */}
                  <div className="pt-3 border-t">
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="text-muted-foreground">Subtotal Students:</div>
                      <div className="font-medium text-right">
                        {((schools[index]?.count || 0) * (schools[index]?.avgStudents || 0)).toLocaleString()}
                      </div>
                      <div className="text-muted-foreground">Subtotal Staff:</div>
                      <div className="font-medium text-right">
                        {((schools[index]?.count || 0) * (schools[index]?.avgStaff || 0)).toLocaleString()}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}

            {errors.schools && !Array.isArray(errors.schools) && (
              <p className="text-sm text-destructive">{errors.schools.message}</p>
            )}

            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() =>
                append({
                  level: "primary",
                  count: 1,
                  avgStudents: 500,
                  avgStaff: 35,
                })
              }
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Another School Type
            </Button>
          </div>

          {/* Info Box */}
          <Card className="bg-muted/50">
            <CardContent className="pt-6">
              <div className="flex gap-3">
                <Info className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
                <div className="text-sm text-muted-foreground space-y-2">
                  <p>
                    This configuration helps us calculate accurate pricing based on your total
                    capacity needs. You can add actual schools later.
                  </p>
                  <p className="text-xs">
                    <strong>Tip:</strong> If you have different types of institutions (e.g., 3
                    primary schools and 2 secondary schools), add multiple configurations.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            {onSkip && (
              <Button
                type="button"
                variant="outline"
                onClick={() => onSkip("Will configure schools later")}
              >
                Skip for Now
              </Button>
            )}
            <Button type="submit" disabled={isSaving} className="flex-1">
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Continue to Plan Selection
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
