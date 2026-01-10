/**
 * Rubrics Manager
 * Create and manage grading rubrics
 */

import GradeIcon from "@mui/icons-material/Grade";
import { ErrorState } from "@/components/shared/ErrorState";
import ChecklistIcon from "@mui/icons-material/Checklist";
import TemplateIcon from "@mui/icons-material/Description";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useRubrics, useUpdateRubric } from "@/hooks/useRubrics";
import { useTranslation } from "react-i18next";

interface Rubric { id: string; name: string; description?: string; max_points: number; is_active: boolean; is_template: boolean; created_at?: string; }

export default function RubricsManager() {
  const { t } = useTranslation('pages');
  const { data: rubrics, isLoading, error: rubricsError } = useRubrics();
  const updateRubric = useUpdateRubric();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedRubrics = (rubrics || []) as Rubric[];
  const active = typedRubrics.filter(r => r.is_active);
  const templates = typedRubrics.filter(r => r.is_template);

  return (
    <div className="space-y-6">
      <PageHeader title="Grading Rubrics" description="Create and manage scoring rubrics" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Rubrics</CardTitle>
            <GradeIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedRubrics.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <ChecklistIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{active.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Templates</CardTitle>
            <TemplateIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{templates.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Points</CardTitle>
            <GradeIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{typedRubrics.length > 0 ? Math.round(typedRubrics.reduce((s, r) => s + r.max_points, 0) / typedRubrics.length) : 0}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Rubrics</CardTitle><CardDescription>{typedRubrics.length} rubrics</CardDescription></CardHeader>
        <CardContent>
          {typedRubrics.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Description</TableHead><TableHead className="text-center">Max Points</TableHead><TableHead className="text-center">Template</TableHead><TableHead className="text-center">Active</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedRubrics.map((rubric) => (
                  <TableRow key={rubric.id}>
                    <TableCell className="font-medium">{rubric.name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-xs truncate">{rubric.description || "-"}</TableCell>
                    <TableCell className="text-center font-bold">{rubric.max_points}</TableCell>
                    <TableCell className="text-center">{rubric.is_template ? <Badge variant="outline">Template</Badge> : "-"}</TableCell>
                    <TableCell className="text-center"><Switch checked={rubric.is_active} onCheckedChange={(checked) => updateRubric.mutate({ id: rubric.id, is_active: checked })} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><GradeIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No rubrics</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
