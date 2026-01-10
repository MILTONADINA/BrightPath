/**
 * Report Templates Manager
 * Manage reusable analytics report templates
 */

import DescriptionIcon from "@mui/icons-material/Description";
import { ErrorState } from "@/components/shared/ErrorState";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import PublicIcon from "@mui/icons-material/Public";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useReportTemplates } from "@/hooks/useReportTemplates";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface ReportTemplate { id: string; name: string; description?: string; report_type: string; is_public?: boolean; created_at: string }

export default function ReportTemplatesManager() {
  const { t } = useTranslation('pages');
  const { templates, isLoading, deleteTemplate, isDeleting, error } = useReportTemplates();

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
  const typedTemplates = (templates || []) as ReportTemplate[];
  const publicTemplates = typedTemplates.filter(t => t.is_public);
  const financeTemplates = typedTemplates.filter(t => t.report_type === "finance");
  const academicTemplates = typedTemplates.filter(t => t.report_type === "academic");

  const typeColors: Record<string, string> = { finance: "bg-green-100 text-green-800", academic: "bg-blue-100 text-blue-800", attendance: "bg-purple-100 text-purple-800", enrollment: "bg-orange-100 text-orange-800", custom: "bg-gray-100 text-gray-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Report Templates" description="Manage reusable report templates" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Templates</CardTitle>
            <DescriptionIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedTemplates.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Public</CardTitle>
            <PublicIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{publicTemplates.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Finance</CardTitle>
            <DescriptionIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{financeTemplates.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Academic</CardTitle>
            <DescriptionIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{academicTemplates.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Templates</CardTitle><CardDescription>{typedTemplates.length} templates</CardDescription></CardHeader>
        <CardContent>
          {typedTemplates.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead>Description</TableHead><TableHead className="text-center">Public</TableHead><TableHead>Created</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedTemplates.slice(0, 15).map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.name}</TableCell>
                    <TableCell><Badge className={typeColors[t.report_type] || ""}>{t.report_type}</Badge></TableCell>
                    <TableCell className="max-w-[200px] truncate">{t.description || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={t.is_public ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>{t.is_public ? "Yes" : "No"}</Badge></TableCell>
                    <TableCell>{format(new Date(t.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell className="text-center">
                      <Button size="sm" variant="outline" onClick={() => deleteTemplate(t.id)} disabled={isDeleting} className="text-red-600">
                        <DeleteIcon className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><DescriptionIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No templates</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
