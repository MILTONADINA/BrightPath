/**
 * Mean Scores Dashboard
 * View and compute department mean scores
 */

import CalculateIcon from "@mui/icons-material/Calculate";
import { ErrorState } from "@/components/shared/ErrorState";
import AssessmentIcon from "@mui/icons-material/Assessment";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMeanScores, useComputeMeanScores, useAssessmentCoverage } from "@/hooks/useMeanScores";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface MeanScore { id: string; subject_code?: string; mean_value?: number; computed_at?: string; scope?: string }
interface Coverage { id: string; subject_code?: string; planned_assessments?: number; completed_assessments?: number; coverage_percentage?: number }

export default function MeanScoresDashboard() {
  const { t } = useTranslation('pages');
  const [departmentId, setDepartmentId] = useState("");
  const [termId, setTermId] = useState("");

  const { data: meanScores, isLoading: meanScoresLoading, error: meanScoresError } = useMeanScores(departmentId, termId);
  const { data: coverage, isLoading: coverageLoading, error: coverageError } = useAssessmentCoverage(departmentId, termId);
  const computeScores = useComputeMeanScores();

  const isLoading = scoresLoading || coverageLoading;
  const typedScores = (meanScores || []) as MeanScore[];
  const typedCoverage = (coverage || []) as Coverage[];

  const avgMean = typedScores.length > 0 ? typedScores.reduce((s, m) => s + (m.mean_value || 0), 0) / typedScores.length : 0;
  const avgCoverage = typedCoverage.length > 0 ? typedCoverage.reduce((s, c) => s + (c.coverage_percentage || 0), 0) / typedCoverage.length : 0;

  return (
    <div className="space-y-6">
      <PageHeader title="Mean Scores Dashboard" description="View and compute department mean scores" />

      <Card>
        <CardHeader><CardTitle>Select Parameters</CardTitle></CardHeader>
        <CardContent className="flex gap-4 items-end">
          <div className="space-y-2">
            <Label>Department ID</Label>
            <Input placeholder="Department ID" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="w-64" />
          </div>
          <div className="space-y-2">
            <Label>Term ID</Label>
            <Input placeholder="Term ID" value={termId} onChange={(e) => setTermId(e.target.value)} className="w-64" />
          </div>
          <Button onClick={() => computeScores.mutate(termId)} disabled={computeScores.isPending || !termId}>
            <RefreshIcon className="h-4 w-4 mr-2" /> Recompute
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Mean Scores</CardTitle>
            <CalculateIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedScores.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Mean</CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{avgMean.toFixed(1)}%</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Assessments</CardTitle>
            <AssessmentIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedCoverage.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Coverage</CardTitle>
            <RefreshIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{avgCoverage.toFixed(1)}%</div></CardContent>
        </Card>
      </div>

      {departmentId && termId && (
        <>
          <Card>
            <CardHeader><CardTitle>Mean Scores</CardTitle><CardDescription>{typedScores.length} scores</CardDescription></CardHeader>
            <CardContent>
              {isLoading ? (<div className="flex justify-center py-8"><CircularProgress /></div>) : typedScores.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Subject</TableHead><TableHead className="text-right">Mean</TableHead><TableHead>Computed</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedScores.slice(0, 15).map((s) => (
                      <TableRow key={s.id}>
                        <TableCell className="font-medium">{s.subject_code}</TableCell>
                        <TableCell className="text-right font-bold">{s.mean_value?.toFixed(1)}%</TableCell>
                        <TableCell>{s.computed_at ? format(new Date(s.computed_at), "MMM d, h:mm a") : "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-8 text-muted-foreground">No mean scores</div>)}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Assessment Coverage</CardTitle><CardDescription>{typedCoverage.length} subjects</CardDescription></CardHeader>
            <CardContent>
              {coverageLoading ? (<div className="flex justify-center py-8"><CircularProgress /></div>) : typedCoverage.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Subject</TableHead><TableHead className="text-center">Planned</TableHead><TableHead className="text-center">Completed</TableHead><TableHead className="text-right">Coverage</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedCoverage.slice(0, 15).map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="font-medium">{c.subject_code}</TableCell>
                        <TableCell className="text-center">{c.planned_assessments || 0}</TableCell>
                        <TableCell className="text-center">{c.completed_assessments || 0}</TableCell>
                        <TableCell className="text-right font-bold">{c.coverage_percentage?.toFixed(1)}%</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-8 text-muted-foreground">No coverage data</div>)}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
