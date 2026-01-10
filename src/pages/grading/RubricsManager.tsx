/**
 * Rubrics Manager
 * Manage grading rubrics for standardized scoring
 */

import GradingIcon from "@mui/icons-material/Grading";
import { ErrorState } from "@/components/shared/ErrorState";
import ChecklistIcon from "@mui/icons-material/Checklist";
import StarIcon from "@mui/icons-material/Star";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useRubrics, useDeleteRubric } from "@/hooks/useRubrics";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface GradingRubric { id: string; name: string; description?: string; max_points?: number; is_template?: boolean; is_active?: boolean; created_at: string }

export default function RubricsManager() {
  const { t } = useTranslation('pages');
  const { data: rubrics, isLoading, error: rubricsError } = useRubrics();
  const deleteRubric = useDeleteRubric();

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
  const typedRubrics = (rubrics || []) as GradingRubric[];
  const activeRubrics = typedRubrics.filter(r => r.is_active);
  const templateRubrics = typedRubrics.filter(r => r.is_template);
  const totalPoints = typedRubrics.reduce((s, r) => s + (r.max_points || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Rubrics" description="Manage grading rubrics" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Rubrics</CardTitle>
            <GradingIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedRubrics.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <ChecklistIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{activeRubrics.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Templates</CardTitle>
            <StarIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{templateRubrics.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Points</CardTitle>
            <GradingIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{totalPoints}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Rubrics</CardTitle><CardDescription>{typedRubrics.length} rubrics</CardDescription></CardHeader>
        <CardContent>
          {typedRubrics.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Description</TableHead><TableHead className="text-center">Points</TableHead><TableHead className="text-center">Template</TableHead><TableHead className="text-center">Active</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedRubrics.slice(0, 15).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{r.description || "-"}</TableCell>
                    <TableCell className="text-center">{r.max_points || 0}</TableCell>
                    <TableCell className="text-center"><Badge className={r.is_template ? "bg-purple-100 text-purple-800" : "bg-gray-100 text-gray-800"}>{r.is_template ? "Yes" : "No"}</Badge></TableCell>
                    <TableCell className="text-center"><Badge className={r.is_active ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>{r.is_active ? "Yes" : "No"}</Badge></TableCell>
                    <TableCell className="text-center">
                      <Button size="sm" variant="outline" onClick={() => deleteRubric.mutate(r.id)} className="text-red-600">
                        <DeleteIcon className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><GradingIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No rubrics</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
