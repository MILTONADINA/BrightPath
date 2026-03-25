/**
 * Competency Summary
 * View TVET competency completion status
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import AssessmentIcon from "@mui/icons-material/Assessment";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCompetencyUnits } from "@/hooks/queries/useTertiaryTVET";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface CompetencyUnit { id: string; unit_code: string; unit_name: string; status: string; assessed_date?: string; assessor_name?: string; }

export default function CompetencySummaryPage() {
  const { t } = useTranslation('pages');
  const [programId, setProgramId] = useState("");

  const { data: competencies, isLoading, error: competenciesError } = useCompetencyUnits(programId);

  const typedCompetencies = (competencies || []) as unknown as CompetencyUnit[];
  const completed = typedCompetencies.filter(c => c.status === "completed" || c.status === "competent");
  const pending = typedCompetencies.filter(c => c.status === "pending" || c.status !== "completed");
  const completionRate = typedCompetencies.length > 0 ? (completed.length / typedCompetencies.length) * 100 : 0;

  const statusColors: Record<string, string> = { completed: "bg-green-100 text-green-800", competent: "bg-green-100 text-green-800", pending: "bg-yellow-100 text-yellow-800", "not-yet-competent": "bg-red-100 text-red-800", "in-progress": "bg-blue-100 text-blue-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Competency Summary" description="Track TVET competency completion" />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxWidth: '28rem' }}>
        <Label>Program ID</Label>
        <Input value={programId} onChange={(e) => setProgramId(e.target.value)} placeholder="Enter program ID to view competencies..." />
      </Box>

      {programId && isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>
      )}

      {programId && !isLoading && (
        <>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Units</CardTitle>
                <AssessmentIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedCompetencies.length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completed</CardTitle>
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{completed.length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
                <PendingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{pending.length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completion</CardTitle>
                <TrendingUpIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{completionRate.toFixed(0)}%</Box></CardContent>
            </Card>
          </Box>

          <Card>
            <CardHeader><CardTitle>Progress Overview</CardTitle></CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Progress value={completionRate} sx={{ height: 16 }} />
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{completed.length} of {typedCompetencies.length} competencies completed</Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Competency Units</CardTitle><CardDescription>{typedCompetencies.length} units</CardDescription></CardHeader>
            <CardContent>
              {typedCompetencies.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {typedCompetencies.map((unit) => (
                    <Box key={unit.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, bgcolor: 'action.hover', borderRadius: '8px' }}>
                      <div>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Badge variant="outline">{unit.unit_code}</Badge>
                          <Box component="span" sx={{ fontWeight: 500 }}>{unit.unit_name}</Box>
                        </Box>
                        {unit.assessor_name && <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>Assessed by: {unit.assessor_name}</Box>}
                      </div>
                      <Badge className={statusColors[unit.status] || ""}>{unit.status}</Badge>
                    </Box>
                  ))}
                </Box>
              ) : (
                <EmptyState
                  icon={AssessmentIcon}
                  title="No competencies found"
                  description="No competency units found for this program."
                />
              )}
            </CardContent>
          </Card>
        </>
      )}

      {!programId && (
        <EmptyState
          icon={AssessmentIcon}
          title="Enter Program ID"
          description="Enter a program ID above to view competency progress."
          sx={{ py: 6 }}
        />
      )}
    </Box>
  );
}
