import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

interface GradeScaleSnapshotProps {
  termId: string;
  showInReport?: boolean;
}

export function GradeScaleSnapshot({ termId, showInReport = false }: GradeScaleSnapshotProps) {
  const { profile } = useAuth();

  const { data: gradeScale, isLoading } = useQuery({
    queryKey: ["grade-scale-snapshot", termId, profile?.tenant_id, profile?.school_id],
    queryFn: async () => {
      if (!profile?.tenant_id || !profile?.school_id) return [];

      // First try to get grade scale from grade_scale_settings table
      const { data: gradeScaleSettings, error } = await supabase
        .from("grade_scale_settings")
        .select("grade, min_score, max_score, points, description")
        .eq("tenant_id", profile.tenant_id)
        .eq("school_id", profile.school_id)
        .eq("is_active", true)
        .order("min_score", { ascending: false });

      if (!error && gradeScaleSettings && gradeScaleSettings.length > 0) {
        return gradeScaleSettings.map((scale) => ({
          grade: scale.grade,
          minScore: Number(scale.min_score),
          maxScore: Number(scale.max_score),
          points: Number(scale.points),
          description: scale.description || "",
        }));
      }

      // Fallback: Try to get from tenant_config grading settings
      const { data: tenantConfig } = await supabase
        .from("tenant_config")
        .select("config")
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (tenantConfig?.config) {
        const config = tenantConfig.config as { grading?: { grade_labels?: Array<{ min: number; max: number; label: string; description: string }> } };
        const gradeLabels = config.grading?.grade_labels;

        if (gradeLabels && gradeLabels.length > 0) {
          return gradeLabels.map((label, index) => ({
            grade: label.label,
            minScore: label.min,
            maxScore: label.max,
            points: gradeLabels.length - index, // Simple points calculation
            description: label.description || "",
          }));
        }
      }

      // Final fallback: Return empty array (component should handle this gracefully)
      return [];
    },
    enabled: !!profile?.tenant_id && !!profile?.school_id,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Current Grading Scale</CardTitle>
          <CardDescription>Loading grading scale...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!gradeScale || gradeScale.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Current Grading Scale</CardTitle>
          <CardDescription>
            No grading scale configured. Please set up a grading scale in settings.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (showInReport) {
    return (
      <div className="space-y-2">
        <h3 className="font-semibold text-sm">Grading Scale</h3>
        <div className="text-xs space-y-1">
          {gradeScale.map((scale) => (
            <div key={scale.grade} className="flex items-center justify-between">
              <span className="font-medium">{scale.grade}</span>
              <span className="text-muted-foreground">
                {scale.minScore}-{scale.maxScore}% ({scale.points} pts) - {scale.description}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Current Grading Scale</CardTitle>
        <CardDescription>
          This grading scale snapshot is used for this term's report cards
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {gradeScale.map((scale) => (
            <div
              key={scale.grade}
              className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Badge variant="outline" className="font-bold">
                  {scale.grade}
                </Badge>
                <div>
                  <p className="font-medium">{scale.description}</p>
                  <p className="text-sm text-muted-foreground">
                    {scale.minScore}% - {scale.maxScore}%
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-semibold">{scale.points} points</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
