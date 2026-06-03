import Box from "@mui/material/Box";
import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/api/backendApi";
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

      try {
        const { data } = await backendApi.get("/grading/scale", {
          params: {
            tenant_id: profile.tenant_id,
            school_id: profile.school_id,
          },
        });

        if (data && Array.isArray(data) && data.length > 0) {
          return data.map((scale: { grade: string; min_score: number; max_score: number; points: number; description?: string }) => ({
            grade: scale.grade,
            minScore: Number(scale.min_score),
            maxScore: Number(scale.max_score),
            points: Number(scale.points),
            description: scale.description || "",
          }));
        }
      } catch {
        // Endpoint may not exist yet, fall through to empty
      }

      // Return empty array (component handles this gracefully)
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
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} sx={{ height: 64, width: '100%' }} />
            ))}
          </Box>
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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Box component="h3" sx={{ fontWeight: 600, fontSize: '0.875rem' }}>Grading Scale</Box>
        <Box sx={{ fontSize: '0.75rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {gradeScale.map((scale) => (
            <Box key={scale.grade} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box component="span" sx={{ fontWeight: 500 }}>{scale.grade}</Box>
              <Box component="span" sx={{ color: 'text.secondary' }}>
                {scale.minScore}-{scale.maxScore}% ({scale.points} pts) - {scale.description}
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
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
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          {gradeScale.map((scale) => (
            <Box
              key={scale.grade}
              sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2, '&:hover': { bgcolor: 'action.hover' }, transition: 'all 0.2s' }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Badge variant="outline" sx={{ fontWeight: 700 }}>
                  {scale.grade}
                </Badge>
                <Box>
                  <Box component="p" sx={{ fontWeight: 500 }}>{scale.description}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {scale.minScore}% - {scale.maxScore}%
                  </Box>
                </Box>
              </Box>
              <Box sx={{ textAlign: 'right' }}>
                <Box component="p" sx={{ fontWeight: 600 }}>{scale.points} points</Box>
              </Box>
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}
