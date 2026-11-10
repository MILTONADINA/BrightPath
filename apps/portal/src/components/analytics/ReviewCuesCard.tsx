import Box from "@mui/material/Box";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import FlagIcon from "@mui/icons-material/Flag";
import { Badge } from "@/components/ui/badge";
import { useReviewCues } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { cueReasonLabel } from "@/lib/api/analytics";
import { useNavigate } from "react-router-dom";
import { ErrorState } from "@/components/shared/ErrorState";

/**
 * Review cues (feature 63, FR-007): SUGGESTED prompts for a person to look at.
 * A cue is not a finding, a score or a prediction about the learner.
 */
export function ReviewCuesCard() {
  const navigate = useNavigate();
  const { data, isLoading, error, refetch } = useReviewCues();
  const cues = data ?? [];

  if (isLoading) return <LoadingSpinner />;
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Review cues unavailable"
        retry={() => void refetch()}
      />
    );
  }
  if (cues.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <FlagIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
            Review Cues
          </CardTitle>
          <CardDescription>No review cues right now</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const topCues = cues.slice(0, 5);

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: { xs: 2, sm: 1.5 } }}>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { md: '1.125rem' } }}>
              <FlagIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'text.secondary', flexShrink: 0 }} />
              <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Review Cues</Box>
            </CardTitle>
            <CardDescription sx={{ fontSize: { sm: '0.875rem' } }}>
              Suggestions for a teacher to review. They are not findings.
            </CardDescription>
          </Box>
          <Badge
            variant="secondary"
            sx={{ fontSize: { md: '1.125rem' }, px: { sm: 1.5 }, py: { sm: 0.75 }, flexShrink: 0 }}
          >
            {cues.length}
          </Badge>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 } }}>
        {topCues.map((row) => (
          <Box
            key={row.studentId}
            sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: { xs: 3, sm: 2.5, md: 2 }, display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 1.5 } }}
          >
            <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: { xs: 2, sm: 1.5 } }}>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Box component="h4" sx={{ fontWeight: 600, fontSize: { xs: '1.25rem', sm: '1.125rem', md: '1rem' }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {row.name}
                </Box>
                <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary' }}>
                  {row.admissionNumber} - {row.class}
                </Box>
              </Box>
              <Badge variant="outline" sx={{ fontSize: { sm: '0.75rem' }, flexShrink: 0 }}>
                Suggested - needs review
              </Badge>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, fontWeight: 500 }}>Why this was suggested:</Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                {row.cue.reasonCodes.map((code) => (
                  <Box
                    key={`${row.studentId}-${code}`}
                    sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary' }}
                  >
                    - {cueReasonLabel(code)}
                  </Box>
                ))}
              </Box>
              <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary' }}>
                Based on: {row.cue.sources.join(", ")}. {row.cue.limits}
              </Box>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: { xs: 1.5, sm: 1 }, borderTop: 1, borderColor: 'divider' }}>
              <Button
                size="sm"
                variant="outline"
                onClick={() => { void navigate(`/students/${row.studentId}/details`); /* void: router navigation does not reject unhandled */ }}
                sx={{ minHeight: { sm: '40px' }, fontSize: { sm: '0.875rem' } }}
              >
                View Details
              </Button>
            </Box>
          </Box>
        ))}

        {cues.length > topCues.length && (
          <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
            Showing {topCues.length} of {cueTotal(cues)} cues.
          </Box>
        )}
      </CardContent>
    </Card>
  );
}

function cueTotal(cues: { totalCues?: number }[]): number {
  return cues[0]?.totalCues ?? cues.length;
}
