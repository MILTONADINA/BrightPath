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
import Box from "@mui/material/Box";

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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Mean Scores Dashboard" description="View and compute department mean scores" />

      <Card>
        <CardHeader><CardTitle>Select Parameters</CardTitle></CardHeader>
        <CardContent sx={{ display: 'flex', gap: 2, alignItems: 'flex-end' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Department ID</Label>
            <Input placeholder="Department ID" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} sx={{ width: 256 }} />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Term ID</Label>
            <Input placeholder="Term ID" value={termId} onChange={(e) => setTermId(e.target.value)} sx={{ width: 256 }} />
          </Box>
          <Button onClick={() => computeScores.mutate(termId)} disabled={computeScores.isPending || !termId}>
            <RefreshIcon sx={{ height: 16, width: 16, mr: 1 }} /> Recompute
          </Button>
        </CardContent>
      </Card>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Mean Scores</CardTitle>
            <CalculateIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedScores.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Mean</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{avgMean.toFixed(1)}%</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Assessments</CardTitle>
            <AssessmentIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedCoverage.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Coverage</CardTitle>
            <RefreshIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{avgCoverage.toFixed(1)}%</Box></CardContent>
        </Card>
      </Box>

      {departmentId && termId && (
        <>
          <Card>
            <CardHeader><CardTitle>Mean Scores</CardTitle><CardDescription>{typedScores.length} scores</CardDescription></CardHeader>
            <CardContent>
              {isLoading ? (<Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>) : typedScores.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Subject</TableHead><TableHead sx={{ textAlign: 'right' }}>Mean</TableHead><TableHead>Computed</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedScores.slice(0, 15).map((s) => (
                      <TableRow key={s.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{s.subject_code}</TableCell>
                        <TableCell sx={{ textAlign: 'right', fontWeight: 700 }}>{s.mean_value?.toFixed(1)}%</TableCell>
                        <TableCell>{s.computed_at ? format(new Date(s.computed_at), "MMM d, h:mm a") : "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No mean scores</Box>)}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Assessment Coverage</CardTitle><CardDescription>{typedCoverage.length} subjects</CardDescription></CardHeader>
            <CardContent>
              {coverageLoading ? (<Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>) : typedCoverage.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Subject</TableHead><TableHead sx={{ textAlign: 'center' }}>Planned</TableHead><TableHead sx={{ textAlign: 'center' }}>Completed</TableHead><TableHead sx={{ textAlign: 'right' }}>Coverage</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedCoverage.slice(0, 15).map((c) => (
                      <TableRow key={c.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{c.subject_code}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{c.planned_assessments || 0}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{c.completed_assessments || 0}</TableCell>
                        <TableCell sx={{ textAlign: 'right', fontWeight: 700 }}>{c.coverage_percentage?.toFixed(1)}%</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No coverage data</Box>)}
            </CardContent>
          </Card>
        </>
      )}
    </Box>
  );
}
