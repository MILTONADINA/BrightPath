import Box from "@mui/material/Box";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import WarningIcon from "@mui/icons-material/Warning";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useStudentsAtRisk } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import type { StudentAtRisk } from "@/types/analytics";
import { useNavigate } from "react-router-dom";
import { ErrorState } from "@/components/shared/ErrorState";

export function StudentAtRiskCard() {
  const navigate = useNavigate();
  const { data, isLoading, error, refetch } = useStudentsAtRisk();
  const atRiskStudents = (data ?? []) as StudentAtRisk[];

  if (isLoading) return <LoadingSpinner />;
  if (error) {
    return (
      <ErrorState
        error={error}
        title="At-risk students unavailable"
        retry={() => void refetch()}
      />
    );
  }
  if (atRiskStudents.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <WarningIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
            Students at Risk
          </CardTitle>
          <CardDescription>No students currently at risk</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const topAtRisk = atRiskStudents.slice(0, 5);

  const getRiskColor = (level: string) => {
    switch (level) {
      case "high": return "destructive";
      case "medium": return "secondary";
      case "low": return "outline";
      default: return "default";
    }
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: { xs: 2, sm: 1.5 } }}>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { md: '1.125rem' } }}>
              <WarningIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'error.main', flexShrink: 0 }} />
              <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Students At Risk</Box>
            </CardTitle>
            <CardDescription sx={{ fontSize: { sm: '0.875rem' } }}>
              Students requiring immediate intervention
            </CardDescription>
          </Box>
          <Badge
            variant="destructive"
            sx={{ fontSize: { md: '1.125rem' }, px: { sm: 1.5 }, py: { sm: 0.75 }, flexShrink: 0 }}
          >
            {atRiskStudents.length}
          </Badge>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 } }}>
        {topAtRisk.map((student) => (
          <Box
            key={student.id}
            sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: { xs: 3, sm: 2.5, md: 2 }, display: 'flex', flexDirection: 'column', gap: { xs: 2, sm: 1.5 } }}
          >
            <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: { xs: 2, sm: 1.5 } }}>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Box component="h4" sx={{ fontWeight: 600, fontSize: { xs: '1.25rem', sm: '1.125rem', md: '1rem' }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {student.name}
                </Box>
                <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary' }}>
                  {student.admissionNumber} - {student.class}
                </Box>
              </Box>
              <Badge variant={getRiskColor(student.riskLevel)} sx={{ fontSize: { sm: '0.75rem' }, flexShrink: 0 }}>
                {student.riskLevel} risk
              </Badge>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: { xs: '1rem', sm: '0.875rem' } }}>
                <Box component="span">Risk Score</Box>
                <Box component="span" sx={{ fontWeight: 700, color: 'error.main', fontSize: { xs: '1.125rem', sm: '1rem' } }}>
                  {student.riskScore}%
                </Box>
              </Box>
              <Progress value={student.riskScore} sx={{ height: { md: 8 } }} />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, fontWeight: 500 }}>Risk Factors:</Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                {student.reasons.map((reason, index) => (
                  <Box
                    key={`${student.id}-reason-${index}-${reason.slice(0, 20)}`}
                    sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary' }}
                  >
                    - {reason}
                  </Box>
                ))}
              </Box>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: { xs: 1.5, sm: 1 }, borderTop: 1, borderColor: 'divider' }}>
              <Button
                size="sm"
                variant="outline"
                onClick={() => { void navigate(`/students/${student.id}/details`); /* void: router navigation does not reject unhandled */ }}
                sx={{ minHeight: { sm: '40px' }, fontSize: { sm: '0.875rem' } }}
              >
                View Details
              </Button>
            </Box>
          </Box>
        ))}

        <Button
          variant="outline"
          onClick={() => { void navigate("/analytics/predictive"); /* void: router navigation does not reject unhandled */ }}
          sx={{ width: '100%', minHeight: { sm: '44px' }, fontSize: { sm: '0.875rem' } }}
        >
          View All At-Risk Students
        </Button>
      </CardContent>
    </Card>
  );
}
