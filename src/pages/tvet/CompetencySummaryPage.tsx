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
    <div className="space-y-6">
      <PageHeader title="Competency Summary" description="Track TVET competency completion" />

      <div className="space-y-2 max-w-md">
        <Label>Program ID</Label>
        <Input value={programId} onChange={(e) => setProgramId(e.target.value)} placeholder="Enter program ID to view competencies..." />
      </div>

      {programId && isLoading && (
        <div className="flex items-center justify-center min-h-[200px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>
      )}

      {programId && !isLoading && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Units</CardTitle>
                <AssessmentIcon className="h-4 w-4 text-blue-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold">{typedCompetencies.length}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Completed</CardTitle>
                <CheckCircleIcon className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-green-600">{completed.length}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Pending</CardTitle>
                <PendingIcon className="h-4 w-4 text-orange-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-orange-600">{pending.length}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Completion</CardTitle>
                <TrendingUpIcon className="h-4 w-4 text-purple-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-purple-600">{completionRate.toFixed(0)}%</div></CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Progress Overview</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <Progress value={completionRate} className="h-4" />
              <p className="text-sm text-muted-foreground">{completed.length} of {typedCompetencies.length} competencies completed</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Competency Units</CardTitle><CardDescription>{typedCompetencies.length} units</CardDescription></CardHeader>
            <CardContent>
              {typedCompetencies.length > 0 ? (
                <div className="space-y-3">
                  {typedCompetencies.map((unit) => (
                    <div key={unit.id} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{unit.unit_code}</Badge>
                          <span className="font-medium">{unit.unit_name}</span>
                        </div>
                        {unit.assessor_name && <p className="text-sm text-muted-foreground mt-1">Assessed by: {unit.assessor_name}</p>}
                      </div>
                      <Badge className={statusColors[unit.status] || ""}>{unit.status}</Badge>
                    </div>
                  ))}
                </div>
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
          className="py-12"
        />
      )}
    </div>
  );
}
